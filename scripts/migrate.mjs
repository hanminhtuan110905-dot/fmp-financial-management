import pg from "pg";
import { readdir, readFile } from "node:fs/promises";

if (!["fmp_demo", "fmp_test"].includes(process.env.PGDATABASE)) throw Error("Select fmp_demo or fmp_test.");
const db = new pg.Client();
const legacyTables = {
  "001": ["branches", "accounting_periods"],
  "003": ["app_users", "user_sessions"],
  "004": ["ledger_accounts", "journal_entries", "journal_lines"],
};
await db.connect();
try {
  await db.query("SELECT pg_advisory_lock(58731012)");
  await db.query("CREATE TABLE IF NOT EXISTS fmp_migrations (filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  for (const folder of ["db/migrations", "db/seeds"]) {
    for (const name of (await readdir(folder)).filter(n => n.endsWith(".sql")).sort()) {
      const file = folder + "/" + name;
      if ((await db.query("SELECT 1 FROM fmp_migrations WHERE filename=$1", [file])).rowCount) continue;
      const sql = await readFile(file, "utf8");
      await db.query("BEGIN");
      const legacy = folder === "db/migrations" && legacyTables[name.slice(0,3)];
      let adopted = false;
      if (legacy) {
        const found = await db.query("SELECT count(*)::int AS n FROM unnest($1::text[]) t WHERE to_regclass('public.' || t) IS NOT NULL", [legacy]);
        if (found.rows[0].n && found.rows[0].n !== legacy.length) throw Error("Incomplete legacy schema: " + file);
        adopted = found.rows[0].n === legacy.length;
      }
      if (name.startsWith("002") && (await db.query("SELECT 1 FROM accounting_periods WHERE start_date=DATE '2026-01-01' AND end_date=DATE '2026-01-31'")).rowCount) adopted=true;
      if (!adopted) await db.query(sql.replace(/^BEGIN;\s*$/im, "").replace(/^COMMIT;\s*$/im, ""));
      await db.query("INSERT INTO fmp_migrations(filename) VALUES($1)", [file]);
      await db.query("COMMIT");
      console.log(adopted ? "Adopted" : "Applied", name);
    }
  }
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally { await db.end(); }
