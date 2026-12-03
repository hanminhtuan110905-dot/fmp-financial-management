import {revalidatePath} from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/page-user";
import { getDbPool } from "@/lib/db";
import "../../internal.css";

export default async function Contacts() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.managesUsers) redirect("/workspace");
  async function markHandled(form:FormData) {
    "use server";
    const actor=await currentUser();
    if(!actor?.managesUsers) redirect("/login");
    const id=form.get("id");
    if(typeof id!=="string" || !/^[0-9]{1,18}$/.test(id)) return;
    await getDbPool().query("UPDATE contact_messages SET handled_at=now(),handled_by=$1 WHERE id=$2 AND handled_at IS NULL",[actor.id,id]);
    revalidatePath("/admin/contacts");
  }
  const { rows } = await getDbPool().query<{
    id: string;
    name: string;
    email: string;
    message: string;
    handled_at: Date|null; handled_name:string|null; created_at: Date;
  }>("SELECT c.*,u.display_name AS handled_name FROM contact_messages c LEFT JOIN app_users u ON u.id=c.handled_by ORDER BY (c.handled_at IS NULL) DESC,c.id DESC LIMIT 100");
  return (
    <div className="internal-shell">
      <div className="internal-container">
        <div className="internal-topbar">
          <nav className="internal-nav" aria-label="Điều hướng quản trị">
            <Link href="/admin">← Quản trị tài khoản</Link>
            <Link href="/admin/contacts" className="active">
              Hộp thư liên hệ
            </Link>
            <Link href="/admin/audit">Nhật ký tài khoản</Link>
          </nav>
        </div>

        <header className="internal-header">
          <div>
            <h1>Hộp thư liên hệ</h1>
            <p>Các yêu cầu tư vấn và hỗ trợ gửi từ trang công khai.</p>
          </div>
        </header>

        {rows.length === 0 ? (
          <section className="card">
            <p className="empty-state">Chưa có liên hệ nào.</p>
          </section>
        ) : (
          rows.map((row) => (
            <article key={row.id} className="doc-item" style={{ overflowWrap: "anywhere" }}>
              <div className="doc-head">
                <strong>{row.name}</strong>
                <span className="pill">
                  {row.created_at.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                </span>
              </div>
              <p className="doc-meta" style={{ marginBottom: 8 }}>
                {row.email}
              </p>
              <p style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.6 }}>{row.message}</p>
              {row.handled_at ? <p>Đã xử lý · {row.handled_name}</p> : <form action={markHandled}><input type="hidden" name="id" value={row.id}/><button className="btn">Đánh dấu đã xử lý</button></form>}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
