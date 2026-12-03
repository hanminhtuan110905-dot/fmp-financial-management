import type { Pool, PoolClient } from "pg";

/** The lowest booked balance from the document date onward protects cash already
 * committed by future-dated demo journals, without counting future receipts as
 * available on the document date. Branch locks serialize reservations/postings. */
export async function fundPosition(
  db: Pool | PoolClient,
  branchId: string,
  accountCode: string,
  entryDate: string,
): Promise<{ booked: string; minBooked: string; futureDelta: string }> {
  const { rows: [row] } = await db.query<{
    booked: string; min_booked: string; future_delta: string;
  }>(`WITH daily AS (
      SELECT j.entry_date, SUM(l.debit - l.credit)::numeric AS delta
      FROM journal_entries j JOIN journal_lines l ON l.journal_id=j.id
      JOIN ledger_accounts a ON a.id=l.account_id
      WHERE j.branch_id=$1 AND a.code=$2 GROUP BY j.entry_date
    ), as_of AS (
      SELECT COALESCE(SUM(delta),0) AS booked FROM daily WHERE entry_date<=$3::date
    ), future AS (
      SELECT SUM(delta) OVER (ORDER BY entry_date) AS running
      FROM daily WHERE entry_date>$3::date
    )
    SELECT as_of.booked::text AS booked,
      LEAST(as_of.booked,COALESCE((SELECT MIN(as_of.booked+running) FROM future),as_of.booked))::text AS min_booked,
      COALESCE((SELECT SUM(delta) FROM daily WHERE entry_date>$3::date),0)::text AS future_delta
    FROM as_of`, [branchId, accountCode, entryDate]);
  return { booked: row.booked, minBooked: row.min_booked, futureDelta: row.future_delta };
}
