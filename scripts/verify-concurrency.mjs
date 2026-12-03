import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import pg from 'pg';

if (process.env.PGDATABASE !== 'fmp_demo') {
  throw new Error('Concurrency verification runs only on fmp_demo.');
}

const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
  max: 4,
  statement_timeout: 3000,
});

try {
  const makerRes = await pool.query("SELECT id FROM app_users WHERE role = 'maker' AND is_active LIMIT 1");
  if (!makerRes.rowCount) {
    throw new Error('Test requires at least one active maker in app_users.');
  }
  const makerId = makerRes.rows[0].id;

  // Case 1: Tx1 holds lock briefly (< 3s) and commits; Tx2 waits and reads committed row.
  const key1 = randomUUID();
  const payload1 = JSON.stringify(['1', 'expense', '10000', 'Concurrency test 1', '2026-01-01']);

  const c1 = await pool.connect();
  const c2 = await pool.connect();
  try {
    await c1.query('BEGIN');
    const ins1 = await c1.query(
      'INSERT INTO document_create_requests(maker_id, request_key, payload) VALUES($1, $2, $3) ON CONFLICT DO NOTHING',
      [makerId, key1, payload1],
    );
    assert.equal(ins1.rowCount, 1, 'Tx1 should claim the idempotency key');

    const tx2Promise = (async () => {
      await c2.query('BEGIN');
      const ins2 = await c2.query(
        'INSERT INTO document_create_requests(maker_id, request_key, payload) VALUES($1, $2, $3) ON CONFLICT DO NOTHING',
        [makerId, key1, payload1],
      );
      assert.equal(ins2.rowCount, 0, 'Tx2 should see conflict after Tx1 commits');
      const prior = await c2.query(
        'SELECT payload = $3::jsonb AS matches FROM document_create_requests WHERE maker_id = $1 AND request_key = $2',
        [makerId, key1, payload1],
      );
      assert.equal(prior.rowCount, 1, 'Tx2 SELECT should read Tx1 committed row under READ COMMITTED');
      assert.equal(prior.rows[0].matches, true);
      await c2.query('COMMIT');
    })();

    await new Promise((r) => setTimeout(r, 150));
    await c1.query('COMMIT');
    await tx2Promise;
    console.log('Case 1 passed: Tx2 waited for Tx1 commit and read committed idempotency record.');
  } finally {
    await c1.query('ROLLBACK').catch(() => undefined);
    await c2.query('ROLLBACK').catch(() => undefined);
    c1.release();
    c2.release();
    await pool.query('DELETE FROM document_create_requests WHERE maker_id = $1 AND request_key = $2', [makerId, key1]);
  }

  // Case 2: Tx1 holds lock > 3000ms; Tx2 hits statement_timeout (SQLSTATE 57014).
  const key2 = randomUUID();
  const payload2 = JSON.stringify(['1', 'expense', '20000', 'Concurrency timeout test', '2026-01-01']);

  const t1 = await pool.connect();
  const t2 = await pool.connect();
  try {
    await t1.query('BEGIN');
    await t1.query(
      'INSERT INTO document_create_requests(maker_id, request_key, payload) VALUES($1, $2, $3) ON CONFLICT DO NOTHING',
      [makerId, key2, payload2],
    );

    await t2.query('BEGIN');
    let timedOutCode = null;
    const tx2TimedOut = t2
      .query(
        'INSERT INTO document_create_requests(maker_id, request_key, payload) VALUES($1, $2, $3) ON CONFLICT DO NOTHING',
        [makerId, key2, payload2],
      )
      .catch((err) => {
        timedOutCode = err?.code ?? null;
      });

    await new Promise((r) => setTimeout(r, 3200));
    await tx2TimedOut;
    assert.equal(timedOutCode, '57014', 'Tx2 waiting >3s should fail with PostgreSQL statement_timeout (57014)');
    await t1.query('ROLLBACK');
    console.log('Case 2 passed: Tx2 waiting >3s failed with SQLSTATE 57014 as expected.');
  } finally {
    await t1.query('ROLLBACK').catch(() => undefined);
    await t2.query('ROLLBACK').catch(() => undefined);
    t1.release();
    t2.release();
    await pool.query('DELETE FROM document_create_requests WHERE maker_id = $1 AND request_key = $2', [makerId, key2]);
  }
} finally {
  await pool.end();
}
