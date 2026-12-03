import type { PoolClient } from "pg";
import type { SessionUser } from "./auth";
import {
  DocumentError,
  validDate as isValidDateString,
  validateDocumentInput,
} from "./controls";
import { fundPosition } from "./funds";

type Input = {
  action: string;
  id: string;
  amount: string;
  memo: string;
  date: string;
  version: number;
};

export async function correct(
  client: PoolClient,
  user: SessionUser,
  input: Input,
) {
  if (input.action === "reopen-period") {
    if (user.role !== "checker" || user.branchId) {
      throw new DocumentError(403, "Cần người duyệt toàn công ty.");
    }
    if (!input.memo?.trim() || input.memo.trim().length > 300) {
      throw new DocumentError(400, "Nhập lý do mở kỳ, tối đa 300 ký tự.");
    }
    const opened = await client.query(
      "UPDATE accounting_periods SET status='open' WHERE id=$1 AND status='locked' RETURNING id",
      [input.id],
    );
    if (!opened.rowCount) {
      throw new DocumentError(409, "Kỳ chưa khóa hoặc không tồn tại.");
    }
    await client.query(
      "INSERT INTO demo_history(actor,action,details) VALUES($1,'reopen-period',jsonb_build_object('period',$2::bigint,'reason',$3::text))",
      [user.id, input.id, input.memo.trim()],
    );
    return;
  }

  if (input.action === "close-period") {
    if (user.role !== "checker" || user.branchId) {
      throw new DocumentError(403, "Cần người duyệt toàn công ty.");
    }
    const period = await client.query(
      "SELECT id FROM accounting_periods WHERE id=$1 AND status='open' FOR UPDATE",
      [input.id],
    );
    if (!period.rowCount) {
      throw new DocumentError(409, "Kỳ đã khóa hoặc không tồn tại.");
    }
    const pending = await client.query(
      "SELECT 1 FROM demo_documents d JOIN accounting_periods p ON d.entry_date BETWEEN p.start_date AND p.end_date WHERE p.id=$1 AND d.state='pending' LIMIT 1",
      [input.id],
    );
    if (pending.rowCount) {
      throw new DocumentError(409, "Cần xử lý các phiếu chờ duyệt trong kỳ.");
    }
    await client.query(
      "UPDATE accounting_periods SET status='locked' WHERE id=$1",
      [input.id],
    );
    await client.query(
      "INSERT INTO demo_history(actor,action,details) VALUES($1,'close-period',jsonb_build_object('period',$2::bigint))",
      [user.id, input.id],
    );
    return;
  }

  const {
    rows: [doc],
  } = await client.query(
    "SELECT * FROM demo_documents WHERE id=$1 AND ($2::bigint IS NULL OR branch_id=$2) FOR UPDATE",
    [input.id, user.branchId],
  );
  if (!doc) {
    throw new DocumentError(404, "Không tìm thấy phiếu.");
  }
  if (doc.version !== input.version) {
    throw new DocumentError(409, "Phiếu đã thay đổi. Tải lại danh sách.");
  }

  if (input.action === "revise") {
    if (
      doc.maker_id !== user.id ||
      user.role !== "maker" ||
      doc.state === "posted"
    ) {
      throw new DocumentError(403, "Chỉ người lập được sửa phiếu chưa ghi sổ.");
    }
    const { amountStr, memo, date } = await validateDocumentInput(
      client,
      input,
    );
    await client.query(
      "UPDATE demo_documents SET amount=$1,memo=$2,entry_date=$3,state='draft',first_checker_id=NULL,checker_id=NULL,rejection_reason=NULL,version=version+1 WHERE id=$4",
      [amountStr, memo, date, input.id],
    );
    await client.query("DELETE FROM demo_holds WHERE document_id=$1", [
      input.id,
    ]);
  } else {
    if (doc.state !== "posted") {
      throw new DocumentError(409, "Phiếu chưa ghi sổ.");
    }
    if (input.action === "request-reversal") {
      if (user.role !== "maker" || doc.maker_id !== user.id) {
        throw new DocumentError(403, "Cần người lập phiếu gốc.");
      }
      if (
        typeof input.memo !== "string" ||
        !input.memo.trim() ||
        input.memo.trim().length > 300 ||
        !isValidDateString(input.date)
      ) {
        throw new DocumentError(
          400,
          "Nhập lý do đảo (tối đa 300 ký tự) và ngày ghi đảo hợp lệ.",
        );
      }
      await client.query(
        "INSERT INTO demo_reversals(document_id,maker_id,reason,entry_date) VALUES($1,$2,$3,$4)",
        [input.id, user.id, input.memo.trim(), input.date],
      );
    } else {
      const {
        rows: [rev],
      } = await client.query(
        "SELECT *, entry_date::text AS entry_date_text FROM demo_reversals WHERE document_id=$1 AND journal_id IS NULL FOR UPDATE",
        [doc.id],
      );
      if (!rev) {
        throw new DocumentError(
          409,
          "Không có đề nghị đảo đang chờ hoặc phiếu đã được đảo.",
        );
      }
      if (user.role !== "checker" || user.id === rev.maker_id) {
        throw new DocumentError(403, "Cần người duyệt độc lập.");
      }
      await client.query("SELECT id FROM branches WHERE id=$1 FOR UPDATE", [
        doc.branch_id,
      ]);
      const {
        rows: [original],
      } = await client.query(
        "SELECT id FROM journal_entries WHERE source_type='document' AND source_key=$1",
        [doc.id],
      );
      if (!original) {
        throw new DocumentError(404, "Không tìm thấy bút toán gốc.");
      }

      const cashLines = await client.query<{ code: string; net_debit: string }>(
        `SELECT a.code, (orig.debit - orig.credit)::text AS net_debit
         FROM ledger_accounts a
         JOIN journal_lines orig ON orig.account_id = a.id AND orig.journal_id = $1
         WHERE a.code IN ('111', '112') AND orig.debit > orig.credit`,
        [original.id],
      );
      for (const line of cashLines.rows) {
        const position = await fundPosition(
          client,
          doc.branch_id,
          line.code,
          rev.entry_date_text,
        );
        const heldRes = await client.query<{ total: string }>(
          `SELECT coalesce(sum(d.amount), 0)::text AS total
           FROM demo_holds h
           JOIN demo_documents d ON d.id = h.document_id
           WHERE d.branch_id = $1 AND d.source_account = $2 AND d.state = 'pending'
             AND h.consumed_at IS NULL AND h.expires_at > clock_timestamp()`,
          [doc.branch_id, line.code],
        );
        if (
          BigInt(position.minBooked) -
            BigInt(heldRes.rows[0].total) -
            BigInt(line.net_debit) <
          BigInt(0)
        ) {
          throw new DocumentError(
            409,
            "Đảo phiếu sẽ làm âm số dư khả dụng của nguồn tiền.",
          );
        }
      }

      const {
        rows: [entry],
      } = await client.query(
        "INSERT INTO journal_entries(source_type,source_key,branch_id,period_id,entry_date,description,created_by,reversed_entry_id) SELECT 'reversal',$1,$2,p.id,$3,$4,$5,$6 FROM accounting_periods p WHERE $3::date BETWEEN p.start_date AND p.end_date AND p.status='open' AND $3::date >= $7::date RETURNING id",
        [
          doc.id,
          doc.branch_id,
          rev.entry_date,
          rev.reason,
          user.id,
          original.id,
          doc.entry_date,
        ],
      );
      if (!entry) {
        throw new DocumentError(
          409,
          "Ngày đảo cần thuộc kỳ mở và từ ngày phiếu gốc trở đi.",
        );
      }
      await client.query(
        "INSERT INTO journal_lines(journal_id,account_id,debit,credit) SELECT $1,account_id,credit,debit FROM journal_lines WHERE journal_id=$2",
        [entry.id, original.id],
      );
      await client.query(
        "UPDATE demo_reversals SET checker_id=$1,journal_id=$2 WHERE document_id=$3",
        [user.id, entry.id, doc.id],
      );
    }
  }
  await client.query(
    "INSERT INTO demo_history(document_id,actor,action,details) VALUES($1,$2,$3,$4)",
    [doc.id, user.id, input.action, JSON.stringify(doc)],
  );
}
