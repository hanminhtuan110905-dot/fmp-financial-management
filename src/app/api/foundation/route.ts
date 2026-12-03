import { getDbPool } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BranchRow = { code: string; name: string; is_active: boolean };
type PeriodRow = { start_date: string; end_date: string; status: string };

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser(request);
    if (!user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    if (user.managesUsers) return Response.json({ error: "FORBIDDEN" }, { status: 403 });
    const pool = getDbPool();
    const branches = await pool.query<BranchRow>(user.branchId
      ? "SELECT code, name, is_active FROM branches WHERE id = $1 ORDER BY code"
      : "SELECT code, name, is_active FROM branches ORDER BY code", user.branchId ? [user.branchId] : []);
    const periods = await pool.query<PeriodRow>(
      "SELECT to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date, status FROM accounting_periods ORDER BY start_date",
    );
    return Response.json(
      { branches: branches.rows, periods: periods.rows },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "FOUNDATION_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
