import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { reportAccess,branchScope } from '@/lib/report-query';

export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  try {
    const access=await reportAccess(request);
    if(access.error) return access.error;
    const result = await getDbPool().query<{
      code: string; name: string; total_debit: string; total_credit: string; balance_debit: string; balance_credit: string;
    }>(
      `SELECT a.code, a.name,
       COALESCE(SUM(l.debit) FILTER(WHERE j.entry_date >= $3::date), 0)::text AS total_debit,
       COALESCE(SUM(l.credit) FILTER(WHERE j.entry_date >= $3::date), 0)::text AS total_credit,
       GREATEST(COALESCE(SUM(l.debit - l.credit), 0), 0)::text AS balance_debit,
       GREATEST(COALESCE(SUM(l.credit - l.debit), 0), 0)::text AS balance_credit
       FROM ledger_accounts a LEFT JOIN (
         journal_lines l JOIN journal_entries j ON j.id = l.journal_id
           JOIN branches b ON b.id=j.branch_id AND ${branchScope} AND j.entry_date<=$4::date
       ) ON l.account_id = a.id
       GROUP BY a.id, a.code, a.name ORDER BY a.code`,
      access.values,
    );
    return NextResponse.json({ accounts: result.rows }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ error: 'TRIAL_BALANCE_UNAVAILABLE' }, { status: 503 }); }
}
