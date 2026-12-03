import {NextRequest} from "next/server";
import {getDbPool} from "@/lib/db";
import {reportAccess,branchScope} from "@/lib/report-query";

export async function GET(req:NextRequest) {
  const a=await reportAccess(req);
  if(a.error) return a.error;
  const db=getDbPool();
  const flows=await db.query(`WITH daily AS (
    SELECT j.entry_date,
      sum(CASE WHEN acct.code='511' THEN l.credit-l.debit ELSE 0 END) AS receipt,
      sum(CASE WHEN acct.code='6427' THEN l.debit-l.credit ELSE 0 END) AS expense,
      sum(CASE WHEN acct.code IN ('111','112') THEN l.debit-l.credit ELSE 0 END) AS cash
    FROM journal_entries j JOIN branches b ON b.id=j.branch_id JOIN journal_lines l ON l.journal_id=j.id
    JOIN ledger_accounts acct ON acct.id=l.account_id WHERE ${branchScope} AND j.entry_date<=$4::date GROUP BY j.entry_date)
    SELECT to_char(date_trunc('month',entry_date),'YYYY-MM') AS period,
    sum(receipt) FILTER(WHERE entry_date >= $3::date) AS receipt,sum(expense) FILTER(WHERE entry_date >= $3::date) AS expense,
    sum(cash) AS balance_change FROM daily GROUP BY 1 ORDER BY 1`,a.values);
  const docs=await db.query(`SELECT d.state,count(*)::int AS n FROM demo_documents d JOIN branches b ON b.id=d.branch_id
    WHERE ${branchScope} AND d.entry_date BETWEEN $3::date AND $4::date AND ($5::bigint IS NULL OR d.maker_id=$5) GROUP BY d.state`,
    [...a.values,a.user.role==="maker"?a.user.id:null]);
  const counts=Object.fromEntries(docs.rows.map(r=>[r.state,r.n]));
  let cash=BigInt(0), income=BigInt(0), cost=BigInt(0);
  const series=[];
  for(const r of flows.rows){
    cash+=BigInt(r.balance_change);
    if(r.receipt===null) continue;
    income+=BigInt(r.receipt); cost+=BigInt(r.expense);
    series.push({period:r.period,receipt:r.receipt,expense:r.expense,net:String(BigInt(r.receipt)-BigInt(r.expense))});
  }
  return Response.json({summary:{cash_balance:String(cash),total_receipt:String(income),total_expense:String(cost),
    net_cashflow:String(income-cost),pending_count:counts.pending??0,draft_count:counts.draft??0,posted_count:counts.posted??0,rejected_count:counts.rejected??0},cashflow_series:series});
}
