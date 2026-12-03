import { NextRequest } from "next/server";
import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { getSessionUser, sameOrigin } from "@/lib/auth";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";

const derive = promisify(scrypt);
const deny = (status: number) => Response.json({ error: "Không có quyền truy cập." }, { status });

export async function GET(req: NextRequest) {
  const actor = await getSessionUser(req);
  if (!actor) return deny(401);
  if (!actor.managesUsers) return deny(403);
  const pool = getDbPool();
  const users = await pool.query(
    "SELECT id,username,display_name,role,branch_id,is_active,manages_users FROM app_users ORDER BY username",
  );
  const branches = await pool.query("SELECT id,name FROM branches WHERE is_active ORDER BY code");
  return Response.json(
    { users: users.rows, branches: branches.rows },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return deny(403);
  const actor = await getSessionUser(req);
  if (!actor) return deny(401);
  if (!actor.managesUsers) return deny(403);
  const b = await req.json().catch(() => null);
  const validBranch =
    b &&
    (b.branchId === null || (typeof b.branchId === "string" && /^[1-9][0-9]*$/.test(b.branchId)));
  if (
    !b ||
    typeof b !== "object" ||
    !["create", "update"].includes(b.action) ||
    !["maker", "viewer", "checker"].includes(b.role) ||
    !validBranch ||
    (!b.branchId && b.role === "maker") ||
    typeof b.active !== "boolean"
  ) {
    return Response.json({ error: "Kiểm tra vai trò và chi nhánh." }, { status: 400 });
  }
  const client = await getDbPool().connect();
  try {
    await client.query("BEGIN");
    let target;
    if (b.action === "create") {
      if (
        typeof b.username !== "string" ||
        !/^[a-z0-9_]{1,80}$/.test(b.username) ||
        typeof b.name !== "string" ||
        !b.name.trim() ||
        b.name.trim().length > 120 ||
        typeof b.password !== "string" ||
        b.password.length < 12 ||
        b.password.length > 1024
      ) {
        throw Error("Tên đăng nhập dùng chữ thường, số hoặc gạch dưới. Mật khẩu cần ít nhất 12 ký tự.");
      }
      const salt = randomBytes(16);
      const hash = (await derive(b.password, salt, 64)) as Buffer;
      const result = await client.query(
        "INSERT INTO app_users(username,display_name,password_hash,role,branch_id,is_active) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [
          b.username,
          b.name.trim(),
          ["scrypt", salt.toString("hex"), hash.toString("hex")].join(":"),
          b.role,
          b.branchId,
          b.active,
        ],
      );
      target = result.rows[0].id;
    } else {
      if (typeof b.id !== "string" || !/^[1-9][0-9]*$/.test(b.id)) {
        throw Error("Tài khoản không hợp lệ.");
      }
      const result = await client.query(
        "UPDATE app_users SET role=$1,branch_id=$2,is_active=$3 WHERE id=$4 AND NOT manages_users AND id<>$5 RETURNING id",
        [b.role, b.branchId, b.active, b.id, actor.id],
      );
      if (!result.rowCount) {
        throw Error("Không thể sửa tài khoản quản trị hoặc tài khoản không tồn tại.");
      }
      target = result.rows[0].id;
      await client.query("DELETE FROM user_sessions WHERE user_id=$1", [target]);
    }
    await client.query("INSERT INTO access_events(actor,target,action) VALUES($1,$2,$3)", [
      actor.id,
      target,
      b.action,
    ]);
    await client.query("COMMIT");
    return Response.json({ ok: true });
  } catch (e) {
    await client.query("ROLLBACK").catch(() => undefined);
    return Response.json(
      {
        error:
          e instanceof Error && !("code" in e)
            ? e.message
            : "Không lưu được. Kiểm tra tên trùng và chi nhánh.",
      },
      { status: 409 },
    );
  } finally {
    client.release();
  }
}
