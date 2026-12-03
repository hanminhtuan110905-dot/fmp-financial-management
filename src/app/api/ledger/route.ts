import {NextRequest} from "next/server";
import {getDbPool} from "@/lib/db";
import {reportAccess,branchScope} from "@/lib/report-query";
export async function GET(req:NextRequest){
  const a=await reportAccess(req);
  if(a.error)return a.error;
  const base=`FROM journal_entries j JOIN branches b ON j.branch_id=b.id WHERE ${branchScope}
    AND j.entry_date BETWEEN $3::date AND $4::date AND ($5='' OR (j.source_type IN ('document','reversal') AND j.source_key=$5))
    AND ($6='' OR strpos(lower(concat_ws(' ',j.entry_date::text,b.code,j.source_type,j.source_key,j.description)),lower($6))>0
      OR EXISTS (SELECT 1 FROM demo_documents d WHERE j.source_type IN ('document','reversal') AND j.source_key=d.id::text AND lower(d.number)=lower($6))
      OR EXISTS (SELECT 1 FROM journal_lines x JOIN ledger_accounts ac ON ac.id=x.account_id
        WHERE x.journal_id=j.id AND strpos(lower(ac.code || ' ' || ac.name),lower($6))>0))`;
  const args=[...a.values,a.q.get("sourceKey")||"",(a.q.get("q")||"").trim()];
  const db=getDbPool();
  const total=(await db.query(`SELECT count(*)::int AS n ${base}`,args)).rows[0].n;
  const lines=await db.query(`WITH page AS (SELECT j.*,b.code AS branch_code ${base} ORDER BY j.id DESC LIMIT $7 OFFSET $8)
    SELECT j.id,j.source_type,j.source_key,j.branch_code,j.entry_date::text,j.description,
    acct.code AS account_code,acct.name AS account_name,l.debit::text,l.credit::text
    FROM page j JOIN journal_lines l ON l.journal_id=j.id JOIN ledger_accounts acct ON acct.id=l.account_id ORDER BY j.id DESC,l.id`,
    [...args,a.size,(a.page-1)*a.size]);
  return Response.json({lines:lines.rows,pagination:{page:a.page,pageSize:a.size,total,totalPages:Math.ceil(total/a.size)}});
}
