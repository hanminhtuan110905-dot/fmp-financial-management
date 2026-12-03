import { randomUUID } from 'node:crypto';
import pg from 'pg';

if (process.env.PGDATABASE !== 'fmp_demo') throw new Error('Ledger verification runs only on fmp_demo.');
const client = new pg.Client({ host: process.env.PGHOST, port: Number(process.env.PGPORT || 5432), user: process.env.PGUSER, password: process.env.PGPASSWORD, database: process.env.PGDATABASE });
await client.connect();
try {
  const branch = await client.query("SELECT id FROM branches WHERE code = 'HN'");
  const period = await client.query("SELECT id FROM accounting_periods WHERE start_date <= DATE '2026-01-01' AND end_date >= DATE '2026-01-01' AND status = 'open'");
  const accounts = await client.query("SELECT id, code FROM ledger_accounts WHERE code IN ('112', '4111') AND is_active");
  if (branch.rowCount !== 1 || period.rowCount !== 1 || accounts.rowCount !== 2) throw new Error('Test needs HN, open 2026 period, and accounts 112/4111.');
  const ids = Object.fromEntries(accounts.rows.map(row => [row.code, row.id]));

  async function insertTestEntry() {
    const entry = await client.query(
      `INSERT INTO journal_entries (source_type, source_key, branch_id, period_id, entry_date, description)
       VALUES ('self_test', $1, $2, $3, DATE '2026-01-01', 'Temporary ledger verification') RETURNING id`,
      [randomUUID(), branch.rows[0].id, period.rows[0].id],
    );
    return entry.rows[0].id;
  }

  await client.query('BEGIN');
  try {
    const id = await insertTestEntry();
    await client.query('INSERT INTO journal_lines (journal_id, account_id, debit, credit) VALUES ($1, $2, 1, 0), ($1, $3, 0, 1)', [id, ids['112'], ids['4111']]);
    await client.query('SET CONSTRAINTS ALL IMMEDIATE');
  } finally { await client.query('ROLLBACK'); }

  await client.query('BEGIN');
  let rejected = false;
  try {
    const id = await insertTestEntry();
    await client.query('INSERT INTO journal_lines (journal_id, account_id, debit, credit) VALUES ($1, $2, 1, 0)', [id, ids['112']]);
    await client.query('SET CONSTRAINTS ALL IMMEDIATE');
  } catch (error) {
    if (error.code === '23514' && error.message.startsWith('UNBALANCED_JOURNAL')) rejected = true;
    else throw error;
  } finally { await client.query('ROLLBACK'); }
  if (!rejected) throw new Error('Unbalanced journal was not rejected.');
  console.log('Ledger checks passed: balanced accepted; unbalanced rejected; both transactions rolled back.');
} finally { await client.end(); }
