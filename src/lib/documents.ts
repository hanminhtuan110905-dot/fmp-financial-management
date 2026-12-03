import type { SessionUser } from "./auth";
import { getDbPool } from "./db";
import { correct } from "./corrections";
import { DocumentError, validateDocumentInput } from "./controls";
import { fundPosition } from "./funds";

export async function executeDocument(
  user: SessionUser,
  body: Record<string, unknown>,
  key: string | null,
) {
  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");
    if (
      typeof body.action === "string" &&
      [
        "revise",
        "request-reversal",
        "approve-reversal",
        "close-period",
        "reopen-period",
      ].includes(body.action)
    ) {
      await correct(
        client,
        user,
        body as {
          action: string;
          id: string;
          amount: string;
          memo: string;
          date: string;
          version: number;
        },
      );
    } else if (body.action === "create") {
      if (user.role !== "maker" || !user.branchId) {
        throw new DocumentError(403, "Cần quyền lập phiếu.");
      }
      if (
        typeof body.kind !== "string" ||
        !["receipt", "expense", "transfer"].includes(body.kind)
      ) {
        throw new DocumentError(400, "Loại chứng từ không hợp lệ.");
      }
      const { amountStr, memo, date } = await validateDocumentInput(client, {
        amount: body.amount,
        memo: body.memo,
        date: body.date,
      });

      const source =
        body.sourceAccount === undefined ? "112" : body.sourceAccount;
      if (source !== "112" && !(body.kind === "expense" && source === "111")) {
        throw new DocumentError(400, "Nguồn tiền không hợp lệ.");
      }

      if (key !== null) {
        if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(key)) {
          throw new DocumentError(400, "Mã yêu cầu không hợp lệ.");
        }
        const payload = JSON.stringify([
          user.branchId,
          body.kind,
          amountStr,
          memo,
          date,
          ...(source === "111" ? [source] : []),
        ]);
        const claim = await client.query(
          "INSERT INTO document_create_requests(maker_id,request_key,payload) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
          [user.id, key, payload],
        );
        if (!claim.rowCount) {
          const prior = await client.query<{
            document_id: string | null;
            matches: boolean;
          }>(
            "SELECT document_id, payload=$3::jsonb AS matches FROM document_create_requests WHERE maker_id=$1 AND request_key=$2",
            [user.id, key, payload],
          );
          if (!prior.rows[0]?.matches) {
            throw new DocumentError(
              409,
              "Mã yêu cầu đã dùng cho nội dung khác.",
            );
          }
          await client.query("COMMIT");
          return Response.json({ ok: true, id: prior.rows[0].document_id });
        }
      }

      const created = await client.query<{ id: string }>(
        "INSERT INTO demo_documents(branch_id,maker_id,kind,amount,memo,entry_date,source_account) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
        [user.branchId, user.id, body.kind, amountStr, memo, date, source],
      );
      if (key) {
        await client.query(
          "UPDATE document_create_requests SET document_id=$1 WHERE maker_id=$2 AND request_key=$3",
          [created.rows[0].id, user.id, key],
        );
      }
      await client.query(
        "INSERT INTO demo_history(document_id,actor,action,details) VALUES ($1,$2,'create','{}')",
        [created.rows[0].id, user.id],
      );
      await client.query("COMMIT");
      return Response.json({ ok: true, id: created.rows[0].id });
    } else {
      const {
        rows: [d],
      } = await client.query(
        "SELECT *, entry_date::text AS entry_date_text FROM demo_documents WHERE id=$1 AND ($2::bigint IS NULL OR branch_id=$2) FOR UPDATE",
        [body.id, user.branchId],
      );
      if (!d) {
        throw new DocumentError(404, "Không tìm thấy phiếu.");
      }
      if (body.version !== d.version) {
        throw new DocumentError(409, "Phiên bản phiếu đã thay đổi.");
      }

      if (
        body.action === "submit" ||
        body.action === "reserve" ||
        body.action === "post" ||
        body.action === "first-approval"
      ) {
        const {
          rows: [clock],
        } = await client.query<{ today: string }>(
          "SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS today",
        );
        if (d.entry_date_text > clock.today) {
          throw new DocumentError(
            409,
            "Không thể duyệt hoặc ghi sổ chứng từ có ngày trong tương lai.",
          );
        }
      }

      if (
        body.action === "submit" &&
        user.role === "maker" &&
        d.maker_id === user.id &&
        d.state === "draft"
      ) {
        const period = await client.query(
          "SELECT id FROM accounting_periods WHERE $1 BETWEEN start_date AND end_date AND status='open' FOR SHARE",
          [d.entry_date],
        );
        if (!period.rowCount) {
          throw new DocumentError(409, "Kỳ đã khóa.");
        }
        await client.query(
          "UPDATE demo_documents SET state='pending' WHERE id=$1",
          [d.id],
        );
      } else if (
        user.role === "checker" &&
        d.maker_id !== user.id &&
        d.state === "pending" &&
        typeof body.action === "string" &&
        ["reject", "post", "reserve", "first-approval"].includes(body.action)
      ) {
        if (body.action !== "reject") {
          await client.query("SELECT id FROM branches WHERE id=$1 FOR UPDATE", [
            d.branch_id,
          ]);
          const period = await client.query(
            "SELECT id FROM accounting_periods WHERE $1 BETWEEN start_date AND end_date AND status='open' FOR SHARE",
            [d.entry_date],
          );
          if (period.rowCount !== 1) {
            throw new DocumentError(409, "Ngày ghi sổ phải thuộc kỳ đang mở.");
          }
          const policyRes = await client.query<{
            maximum: string;
            second_from: string | null;
          }>("SELECT maximum, second_from FROM approval_policy FOR SHARE");
          const policy = policyRes.rows[0];
          if (!policy) {
            throw new DocumentError(409, "Chưa cấu hình hạn mức duyệt.");
          }
          if (BigInt(d.amount) > BigInt(policy.maximum)) {
            throw new DocumentError(409, "Vượt hạn mức duyệt hiện hành.");
          }
          const dual =
            policy.second_from !== null &&
            BigInt(d.amount) >= BigInt(policy.second_from);
          if (body.action === "first-approval") {
            if (!dual || d.first_checker_id) {
              throw new DocumentError(
                409,
                "Phiếu không cần hoặc đã có duyệt cấp một.",
              );
            }
            await client.query(
              "UPDATE demo_documents SET first_checker_id=$1 WHERE id=$2",
              [user.id, d.id],
            );
            await client.query(
              "INSERT INTO demo_history(document_id,actor,action,details) VALUES($1,$2,'first-approval','{}')",
              [d.id, user.id],
            );
            await client.query("COMMIT");
            return Response.json({ ok: true });
          }
          if (
            body.action === "post" &&
            dual &&
            (!d.first_checker_id || d.first_checker_id === user.id)
          ) {
            throw new DocumentError(409, "Cần hai người duyệt độc lập.");
          }
          if (d.kind !== "receipt") {
            const balance = await fundPosition(
              client,
              d.branch_id,
              d.source_account,
              d.entry_date,
            );
            const held = await client.query<{ total: string }>(
              "SELECT COALESCE(SUM(d.amount),0) AS total FROM demo_holds h JOIN demo_documents d ON d.id=h.document_id WHERE d.branch_id=$1 AND d.id<>$2 AND d.source_account=$3 AND d.state='pending' AND h.consumed_at IS NULL AND h.expires_at>clock_timestamp()",
              [d.branch_id, d.id, d.source_account],
            );
            if (
              BigInt(balance.minBooked) - BigInt(held.rows[0].total) <
              BigInt(d.amount)
            ) {
              throw new DocumentError(
                409,
                "Nguồn tiền đã chọn không đủ số dư khả dụng.",
              );
            }
          }
          if (body.action === "reserve") {
            if (d.kind === "receipt") {
              throw new DocumentError(400, "Phiếu thu không cần giữ tiền.");
            }
            const reservation = await client.query(
              "INSERT INTO demo_holds(document_id,approved_by,expires_at) VALUES($1,$2,clock_timestamp()+interval '30 minutes') ON CONFLICT(document_id) DO UPDATE SET approved_by=EXCLUDED.approved_by, expires_at=EXCLUDED.expires_at WHERE demo_holds.expires_at<=clock_timestamp()",
              [d.id, user.id],
            );
            if (reservation.rowCount) {
              await client.query(
                "INSERT INTO demo_history(document_id,actor,action,details) VALUES($1,$2,'reserve','{}')",
                [d.id, user.id],
              );
            }
            await client.query("COMMIT");
            return Response.json({ ok: true });
          }
          if (d.kind !== "receipt") {
            const hold = await client.query(
              "UPDATE demo_holds SET consumed_at=clock_timestamp() WHERE document_id=$1 AND consumed_at IS NULL AND expires_at>clock_timestamp() RETURNING document_id",
              [d.id],
            );
            if (!hold.rowCount) {
              throw new DocumentError(
                409,
                "Hãy giữ tiền trước khi ghi sổ. Khoản giữ có hiệu lực 30 phút.",
              );
            }
          }
          const entry = await client.query<{ id: string }>(
            "INSERT INTO journal_entries(source_type,source_key,branch_id,period_id,entry_date,description,created_by) VALUES ('document',$1,$2,$3,$4,$5,$6) RETURNING id",
            [
              d.id,
              d.branch_id,
              period.rows[0].id,
              d.entry_date,
              d.memo,
              user.id,
            ],
          );
          const debit =
            d.kind === "receipt"
              ? "112"
              : d.kind === "expense"
                ? "6427"
                : "111";
          const credit = d.kind === "receipt" ? "511" : d.source_account;
          await client.query(
            "INSERT INTO journal_lines(journal_id,account_id,debit,credit) SELECT $1,id,CASE WHEN code=$2 THEN $4::bigint ELSE 0 END,CASE WHEN code=$3 THEN $4::bigint ELSE 0 END FROM ledger_accounts WHERE code IN ($2,$3) AND is_active",
            [entry.rows[0].id, debit, credit, d.amount],
          );
        }
        if (body.action === "reject") {
          if (
            typeof body.reason !== "string" ||
            !body.reason.trim() ||
            body.reason.trim().length > 500
          ) {
            throw new DocumentError(
              400,
              "Nhập lý do từ chối (tối đa 500 ký tự).",
            );
          }
          await client.query(
            "UPDATE demo_documents SET rejection_reason=$1 WHERE id=$2",
            [body.reason.trim(), d.id],
          );
          await client.query(
            "DELETE FROM demo_holds WHERE document_id=$1 AND consumed_at IS NULL",
            [d.id],
          );
        }
        await client.query(
          "UPDATE demo_documents SET state=$1,checker_id=$2 WHERE id=$3",
          [body.action === "post" ? "posted" : "rejected", user.id, d.id],
        );
      } else {
        const checkerAction =
          typeof body.action === "string" &&
          ["reject", "post", "reserve", "first-approval"].includes(body.action);

        if (
          checkerAction &&
          user.role === "checker" &&
          d.maker_id !== user.id &&
          d.state !== "pending"
        ) {
          throw new DocumentError(
            409,
            "Phiếu không còn ở trạng thái chờ duyệt.",
          );
        }

        throw new DocumentError(
          403,
          "Vai trò hoặc trạng thái phiếu không cho phép.",
        );
      }
      await client.query(
        "INSERT INTO demo_history(document_id,actor,action,details) VALUES ($1,$2,$3,$4)",
        [d.id, user.id, body.action, JSON.stringify({ reason: body.reason })],
      );
    }
    await client.query("COMMIT");
    return Response.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    const pgCode =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : null;
    if (pgCode) {
      console.error("document.transaction", pgCode);
    }
    if (pgCode === "57014" || pgCode === "55P03") {
      return Response.json(
        {
          error: "Hệ thống đang bận xử lý yêu cầu đồng thời, vui lòng thử lại.",
        },
        { status: 503 },
      );
    }
    return Response.json(
      {
        error:
          error instanceof Error && !("code" in error)
            ? error.message
            : "Không thể lưu phiếu. Kiểm tra ngày và dữ liệu nền.",
      },
      { status: error instanceof DocumentError ? error.status : 409 },
    );
  } finally {
    client.release();
  }
}
