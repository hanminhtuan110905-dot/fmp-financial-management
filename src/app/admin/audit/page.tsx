import Link from "next/link";
import { currentUser } from "@/lib/page-user";
import { redirect } from "next/navigation";
import { getDbPool } from "@/lib/db";
import "../../internal.css";

export default async function Audit() {
  const user = await currentUser();
  if (!user?.managesUsers) redirect("/login");
  const { rows } = await getDbPool().query(
    `SELECT actor.username AS actor, target.username AS target, e.action, e.occurred_at
     FROM access_events e JOIN app_users actor ON actor.id=e.actor
     JOIN app_users target ON target.id=e.target ORDER BY e.id DESC LIMIT 100`,
  );
  const governance=await getDbPool().query("SELECT u.username,h.action,h.details,h.created_at FROM demo_history h JOIN app_users u ON u.id=h.actor WHERE action IN ('close-period','reopen-period','policy') ORDER BY h.id DESC LIMIT 100");
  const auth=await getDbPool().query("SELECT username,success,occurred_at FROM auth_events ORDER BY id DESC LIMIT 100");
  return (
    <div className="internal-shell">
      <div className="internal-container">
        <div className="internal-topbar">
          <nav className="internal-nav" aria-label="Điều hướng quản trị">
            <Link href="/admin">← Quản trị tài khoản</Link>
            <Link href="/admin/contacts">Hộp thư liên hệ</Link>
            <Link href="/admin/audit" className="active">
              Nhật ký tài khoản
            </Link>
          </nav>
        </div>

        <header className="internal-header">
          <div>
            <h1>Nhật ký quản lý tài khoản</h1>
            <p>Theo dõi 100 sự kiện tạo mới và cập nhật phân quyền gần nhất.</p>
          </div>
        </header>

        <section className="card"><h2>Kỳ kế toán và hạn mức</h2>{governance.rows.map((r,i)=><p key={i}>{r.username} · {r.action} · {r.created_at.toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})} · {r.details.reason || r.details.maximum || r.details.period}</p>)}</section>
        <section className="card"><h2>Đăng nhập gần đây</h2>{auth.rows.map((r,i)=><p key={i}>{r.username} · {r.success?"Thành công":"Thất bại"} · {r.occurred_at.toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</p>)}</section>
        <section className="card">
          {rows.length === 0 ? (
            <p className="empty-state">Chưa có thay đổi tài khoản.</p>
          ) : (
            rows.map((row, i) => (
              <div key={i} className="list-row">
                <div>
                  <strong>
                    {row.actor} · {row.action === "create" ? "Tạo tài khoản" : "Cập nhật tài khoản"} {row.target}
                  </strong>
                </div>
                <span className="pill">
                  {row.occurred_at.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                </span>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
