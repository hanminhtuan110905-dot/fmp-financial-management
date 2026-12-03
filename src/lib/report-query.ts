import { NextRequest } from "next/server";
import { getSessionUser } from "./auth";
import { validDate } from "./controls";

export async function reportAccess(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user || user.managesUsers) return { error: Response.json({}, {status:user ? 403 : 401}) };
  const q = req.nextUrl.searchParams;
  const from = q.get("from") || "0001-01-01";
  const to = q.get("to") || "9999-12-31";
  const page = Number(q.get("page") || 1);
  const size = Number(q.get("pageSize") || 100);
  if (!validDate(from) || !validDate(to) || from>to || !Number.isInteger(page) || page<1 || page>10000000 || !Number.isInteger(size) || size<1 || size>100) return {error:Response.json({error:"Bộ lọc không hợp lệ"},{status:400})};
  const values = [user.branchId, q.get("branchId") || null, from, to];
  return {user,q,values,page,size};
}

export const branchScope = "($1::bigint IS NULL OR b.id=$1) AND ($2::text IS NULL OR b.code=$2 OR b.id::text=$2)";
export const documentColumns = `d.*, d.entry_date::text AS entry_date, b.code AS branch_code,b.name AS branch_name,
 m.display_name AS maker_name,c.display_name AS checker_name,j.id AS journal_id,
 r.reason AS reversal_reason,r.journal_id AS reversal_journal,h.expires_at AS hold_until,
 (SELECT max(created_at) FROM demo_history t WHERE t.document_id=d.id AND action='submit') AS submitted_at`;
export const documentTables = `demo_documents d JOIN branches b ON b.id=d.branch_id
 JOIN app_users m ON m.id=d.maker_id LEFT JOIN app_users c ON c.id=d.checker_id
 LEFT JOIN journal_entries j ON j.source_type='document' AND j.source_key=d.id::text
 LEFT JOIN demo_reversals r ON r.document_id=d.id LEFT JOIN demo_holds h ON h.document_id=d.id
 AND h.consumed_at IS NULL AND h.expires_at>now()`;
