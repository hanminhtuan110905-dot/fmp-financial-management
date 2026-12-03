import Link from "next/link";
import { revalidatePath } from "next/cache";
import { forbidden, redirect } from "next/navigation";
import { getDbPool } from "@/lib/db";
import { currentUser } from "@/lib/page-user";
import "../../internal.css";

export default async function Policy() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.managesUsers) forbidden();

  const policyRow = (await getDbPool().query("SELECT maximum,second_from FROM approval_policy")).rows[0];
  const maximum = policyRow?.maximum ?? "100000000";
  const second_from = policyRow?.second_from ?? null;

  async function save(form: FormData) {
    "use server";
    const actor = await currentUser();
    const raw = String(form.get("maximum") || "");
    if (!actor?.managesUsers || !/^[1-9]\d{0,11}$/.test(raw)) {
      throw Error("Giá trị hoặc quyền không hợp lệ");
    }
    const second = String(form.get("second") || "");
    if (second && (!/^[1-9]\d{0,11}$/.test(second) || BigInt(second) > BigInt(raw))) {
      throw Error("Ngưỡng cấp hai phải nằm trong hạn mức.");
    }
    await getDbPool().query(
      `WITH changed AS (UPDATE approval_policy SET maximum=$1, second_from=$3 RETURNING maximum,second_from)
       INSERT INTO demo_history(actor,action,details)
       SELECT $2,'policy',jsonb_build_object('maximum',maximum,'second_from',second_from) FROM changed`,
      [raw, actor.id, second || null],
    );
    revalidatePath("/admin/policy");
  }

  return (
    <main className="internal-shell">
      <div className="internal-container">
        <Link href="/admin">← Quản trị</Link>
        <h1>Hạn mức duyệt mỗi phiếu</h1>
        <form action={save} className="card">
          <label>
            Hạn mức VND
            <input name="maximum" type="number" min="1" max="999999999999" defaultValue={maximum} required />
          </label>
          <label>
            Duyệt hai người từ số tiền (để trống để dùng một cấp)
            <input type="number" name="second" min="1" max="999999999999" defaultValue={second_from || ""} />
          </label>
          <button className="btn">Lưu hạn mức</button>
        </form>
      </div>
    </main>
  );
}
