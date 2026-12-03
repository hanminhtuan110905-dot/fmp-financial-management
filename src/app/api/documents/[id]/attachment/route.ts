import { NextRequest } from "next/server";
import { getSessionUser, sameOrigin } from "@/lib/auth";
import { getDbPool } from "@/lib/db";

type Context = RouteContext<"/api/documents/[id]/attachment">;

export async function GET(req: NextRequest, ctx: Context) {
  const user = await getSessionUser(req);
  if (!user || user.managesUsers) return new Response(null, { status: user ? 403 : 401 });
  const { id } = await ctx.params;
  if (!/^\d{1,18}$/.test(id)) return new Response(null, { status: 404 });
  const {
    rows: [file],
  } = await getDbPool().query(
    "SELECT f.mime,f.bytes FROM document_files f JOIN demo_documents d ON d.id=f.document_id WHERE d.id=$1 AND ($2::bigint IS NULL OR d.branch_id=$2)",
    [id, user.branchId],
  );
  return file
    ? new Response(new Uint8Array(file.bytes), {
        headers: {
          "Content-Type": file.mime,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}

export async function POST(req: NextRequest, ctx: Context) {
  const user = await getSessionUser(req);
  if (!user) return new Response(null, { status: 401 });
  if (!sameOrigin(req) || user.managesUsers || user.role !== "maker" || !user.branchId) {
    return new Response(null, { status: 403 });
  }
  const { id } = await ctx.params;
  if (!/^\d{1,18}$/.test(id)) return new Response(null, { status: 404 });

  const max = 2097152;
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > max) {
    return new Response(null, { status: 413 });
  }

  const reader = req.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > max) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(part.value);
  }
  const bytes = Buffer.concat(chunks);
  const mime =
    bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      ? "image/png"
      : bytes.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : null;
  if (!mime) return new Response(null, { status: 415 });

  const db = await getDbPool().connect();
  try {
    await db.query("BEGIN");
    const doc = await db.query(
      "SELECT state FROM demo_documents WHERE id=$1 AND maker_id=$2 AND branch_id=$3 FOR UPDATE",
      [id, user.id, user.branchId],
    );
    if (!doc.rowCount || doc.rows[0].state !== "draft") {
      await db.query("ROLLBACK");
      return new Response(null, { status: doc.rowCount ? 409 : 404 });
    }
    await db.query(
      "INSERT INTO document_files VALUES($1,$2,$3) ON CONFLICT(document_id) DO UPDATE SET mime=EXCLUDED.mime,bytes=EXCLUDED.bytes",
      [id, mime, bytes],
    );
    await db.query(
      "INSERT INTO demo_history(document_id,actor,action,details) VALUES($1,$2,'attachment',jsonb_build_object('bytes',$3::integer))",
      [id, user.id, size],
    );
    await db.query("COMMIT");
    return new Response(null, { status: 204 });
  } catch (error) {
    await db.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    db.release();
  }
}
