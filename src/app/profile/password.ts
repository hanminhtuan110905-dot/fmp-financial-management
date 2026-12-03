"use server";
import { randomBytes,scrypt } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/page-user";
import { SESSION_COOKIE, verifyPassword } from "@/lib/auth";
import { withinLimit } from "@/lib/controls";
import { getDbPool } from "@/lib/db";

export async function changePassword(_: string, form: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!(await withinLimit("password-change", user.id, 10))) {
    return "Thử lại sau ít phút.";
  }
  const old = form.get("old"),
    next = form.get("next");
  if(typeof old!=="string" || old.length>1024 || typeof next!=="string" || next.length<12 || next.length>1024 ||
    next!==form.get("confirm") || next===old) return "Kiểm tra mật khẩu mới và phần xác nhận.";
  const db=await getDbPool().connect();
  try {
    await db.query("BEGIN");
    const {rows:[row]}=await db.query("SELECT password_hash FROM app_users WHERE id=$1 AND is_active FOR UPDATE",[user.id]);
    if(!row || !(await verifyPassword(old,row.password_hash))){
      await db.query("ROLLBACK");return "Mật khẩu hiện tại chưa đúng.";
    }
    const salt=randomBytes(16);
    const hash=await promisify(scrypt)(next,salt,64) as Buffer;
    await db.query("UPDATE app_users SET password_hash=$1 WHERE id=$2",[`scrypt:${salt.toString("hex")}:${hash.toString("hex")}`,user.id]);
    await db.query("DELETE FROM user_sessions WHERE user_id=$1",[user.id]);
    await db.query("COMMIT");
  } catch {await db.query("ROLLBACK");return "Chưa đổi được mật khẩu. Vui lòng thử lại.";}
  finally {db.release();}
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
