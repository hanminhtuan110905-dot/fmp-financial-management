import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await getDbPool().query<{ ready: number }>(
      "SELECT 1 AS ready",
    );
    if (result.rows[0]?.ready !== 1) throw new Error("UNEXPECTED_RESULT");
    return Response.json(
      { status: "ready", database: "connected" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const database =
      error instanceof Error && error.message === "DATABASE_NOT_CONFIGURED"
        ? "not_configured"
        : "unavailable";
    return Response.json(
      { status: "not_ready", database },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
