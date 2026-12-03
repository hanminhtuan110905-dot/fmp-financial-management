import pg from 'pg';

if (process.env.PGDATABASE !== (process.argv.includes('--test-db') ? 'fmp_test' : 'fmp_demo')) throw new Error('Opening seed runs only on fmp_demo.');
const client = new pg.Client({ host: process.env.PGHOST, port: Number(process.env.PGPORT || 5432), user: process.env.PGUSER, password: process.env.PGPASSWORD, database: process.env.PGDATABASE });
await client.connect();
try {
  await client.query('BEGIN');
  const exists = await client.query("SELECT id FROM journal_entries WHERE source_type = 'opening' AND source_key = 'HN-2026-demo' FOR UPDATE");
  if (exists.rowCount) {
    await client.query('COMMIT');
    console.log('Opening journal already present; nothing added.');
  } else {
    const branch = await client.query("SELECT id FROM branches WHERE code = 'HN'");
    const period = await client.query("SELECT id FROM accounting_periods WHERE start_date <= DATE '2026-01-01' AND end_date >= DATE '2026-01-01' AND status = 'open' FOR SHARE");
    const accounts = await client.query("SELECT id, code FROM ledger_accounts WHERE code IN ('112', '4111') AND is_active");
    if (branch.rowCount !== 1 || period.rowCount !== 1 || accounts.rowCount !== 2) throw new Error('Missing HN branch, open 2026 period, or accounts 112/4111.');
    const byCode = Object.fromEntries(accounts.rows.map(row => [row.code, row.id]));
    const entry = await client.query(
      `INSERT INTO journal_entries (source_type, source_key, branch_id, period_id, entry_date, description)
       VALUES ('opening', 'HN-2026-demo', $1, $2, DATE '2026-01-01', 'Số dư mở đầu minh họa') RETURNING id`,
      [branch.rows[0].id, period.rows[0].id],
    );
    await client.query(
      `INSERT INTO journal_lines (journal_id, account_id, debit, credit) VALUES
       ($1, $2, 1000000, 0), ($1, $3, 0, 1000000)`,
      [entry.rows[0].id, byCode['112'], byCode['4111']],
    );
    await client.query('COMMIT');
    console.log('Added demo opening journal: debit 112 / credit 4111, VND 1,000,000.');
  }
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally { await client.end(); }
