import pg from "pg";
import {readFile} from "node:fs/promises";

const load = process.argv.includes("--load");
const database = load ? "fmp_test" : "fmp_demo";
if (!load && process.env.PGDATABASE !== database) throw Error("seed:demo requires PGDATABASE=fmp_demo");
const client = new pg.Client({database});
const count = load ? 100000 : 10000;
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(58731011)");
  await client.query(await readFile(new URL("../db/migrations/011_demo_volume.sql",import.meta.url),"utf8"));
  const complete = await client.query("SELECT count(*)::int AS n FROM demo_documents WHERE fixture_key LIKE 'volume-v1:%'");
  if (complete.rows[0].n === count) {
    console.log("Dataset already present. Preserved workflow progress.");
  } else {
    if (complete.rows[0].n) throw Error("Partial dataset detected. Review it before seeding.");
    const base=await client.query(`SELECT
      (SELECT count(*) FROM branches WHERE code IN ('HN','HCM') AND is_active)=2
      AND EXISTS(SELECT 1 FROM app_users u JOIN branches b ON b.id=u.branch_id WHERE username='maker_hn' AND role='maker' AND b.code='HN')
      AND EXISTS(SELECT 1 FROM app_users WHERE username='checker_all' AND role='checker' AND branch_id IS NULL)
      AND (SELECT count(*) FROM ledger_accounts WHERE code IN ('112','511','6427') AND is_active)=3
      AND (SELECT count(*) FROM accounting_periods WHERE start_date BETWEEN '2026-01-01' AND '2026-12-31' AND status='open')=12 AS ready`);
    if (!base.rows[0].ready) throw Error("Initialize the demo users, accounts and open 2026 period first.");
    await client.query(await readFile(new URL("./volume.sql",import.meta.url),"utf8").then(s=>s.replaceAll("{{COUNT}}",String(count))));
    console.log("Created",count,"documents in",database);
  }
  await client.query("COMMIT");
} catch(error) {
  await client.query("ROLLBACK");
  throw error;
} finally { await client.end(); }
