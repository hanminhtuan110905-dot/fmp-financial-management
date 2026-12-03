import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { getDbPool } from "./db";

export class DocumentError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export async function validateDocumentInput(
  client: PoolClient,
  input: { amount: unknown; memo: unknown; date: unknown },
): Promise<{ amountStr: string; memo: string; date: string }> {
  const amountStr = String(input.amount ?? "").trim();
  const policyRes = await client.query<{ maximum: string }>("SELECT maximum FROM approval_policy FOR SHARE");
  const policy = policyRes.rows[0];
  if (!policy) {
    throw new DocumentError(409, "Chưa cấu hình hạn mức duyệt.");
  }
  if (
    !/^[1-9][0-9]{0,11}$/.test(amountStr) ||
    BigInt(amountStr) > BigInt(policy.maximum) ||
    typeof input.memo !== "string" ||
    !input.memo.trim() ||
    input.memo.trim().length > 300 ||
    !validDate(input.date)
  ) {
    throw new DocumentError(400, "Kiểm tra ngày, số tiền và diễn giải. Kiểm tra hạn mức hiện hành.");
  }
  return { amountStr, memo: input.memo.trim(), date: input.date };
}

export async function withinLimit(scope: string, identity: string, limit: number) {
  const bucket = scope + ":" + createHash("sha256").update(identity.toLowerCase()).digest("hex");
  const pool = getDbPool();
  if (Math.random() < 0.02) {
    await pool.query("DELETE FROM request_limits WHERE started_at <= now() - interval '1 day'").catch(() => undefined);
  }
  const result = await pool.query(
    `INSERT INTO request_limits VALUES($1,now(),1)
     ON CONFLICT(bucket) DO UPDATE SET
       hits = CASE WHEN request_limits.started_at <= now() - interval '15 minutes' THEN 1 ELSE least(request_limits.hits + 1, 10000) END,
       started_at = CASE WHEN request_limits.started_at <= now() - interval '15 minutes' THEN now() ELSE request_limits.started_at END
     RETURNING hits`,
    [bucket],
  );
  return result.rows[0].hits <= limit;
}
