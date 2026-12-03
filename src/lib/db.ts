import { Pool } from "pg";

const globalForDb = globalThis as unknown as { fmpPool?: Pool };

export function getDbPool(): Pool {
  const { PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE } = process.env;
  if (!PGHOST || !PGUSER || !PGPASSWORD || !PGDATABASE) {
    throw new Error("DATABASE_NOT_CONFIGURED");
  }

  if (!globalForDb.fmpPool) {
    globalForDb.fmpPool = new Pool({
      host: PGHOST,
      port: Number(PGPORT ?? "5432"),
      user: PGUSER,
      password: PGPASSWORD,
      database: PGDATABASE,
      max: 5,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 10000,
      statement_timeout: 3000,
    });
  }
  return globalForDb.fmpPool;
}
