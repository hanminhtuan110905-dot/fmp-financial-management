"use client";
import { useEffect, useState } from "react";
import Logout from "../Logout";
import Link from "next/link";
import "../internal.css";

type Account = {
  id: string;
  username: string;
  display_name: string;
  role: string;
  branch_id: string | null;
  is_active: boolean;
  manages_users: boolean;
};
type Branch = { id: string; name: string };

const roleLabels: Record<string, string> = {
  maker: "Người lập",
  checker: "Người duyệt",
  viewer: "Chỉ xem",
};

export default function Admin() {
  const [data, setData] = useState<{ users: Account[]; branches: Branch[] } | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/admin/users", { cache: "no-store" });
    if (!r.ok) {
      setData(null);
      setMsg("Đăng nhập bằng tài khoản quản trị để mở trang này.");
      return;
    }
    setData(await r.json());
  }

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/users", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error("Cần đăng nhập bằng tài khoản quản trị.");
        return r.json();
      })
      .then((value) => {
        if (alive) setData(value);
      })
      .catch((e) => {
        if (alive) setMsg(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      const r = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          action: edit ? "update" : "create",
          id: edit?.id,
          branchId: fields.branchId || null,
          active: fields.active === "on",
        }),
      });
      if (!r.ok) {
        setMsg((await r.json()).error);
        return;
      }
      form.reset();
      setEdit(null);
      await load();
      setMsg("Đã lưu quyền truy cập.");
    } catch {
      setMsg("Không kết nối được máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  const filteredUsers = data
    ? data.users.filter(
        (u) =>
          (u.username + " " + u.display_name)
            .toLocaleLowerCase("vi")
            .includes(search.trim().toLocaleLowerCase("vi")) &&
          (!roleFilter || (u.manages_users ? "admin" : u.role) === roleFilter) &&
          (!branchFilter || (u.branch_id ?? "all") === branchFilter) &&
          (!statusFilter || (u.is_active ? "active" : "locked") === statusFilter),
      )
    : [];

  return (
    <div className="internal-shell">
      <div className="internal-container">
        <div className="internal-topbar">
          <nav className="internal-nav" aria-label="Điều hướng quản trị">
            <Link href="/">← Trang chủ</Link>
            <Link href="/admin" className="active">
              Tài khoản
            </Link>
            {data && (
              <>
                <Link href="/admin/contacts">Hộp thư liên hệ</Link>
                <Link href="/admin/policy">Hạn mức duyệt</Link>
            <Link href="/admin/audit">Nhật ký tài khoản</Link>
              </>
            )}
          </nav>
          {data && <><Link href="/profile">Hồ sơ cá nhân</Link> <Logout /></>}
        </div>

        <header className="internal-header">
          <div>
            <h1>Quản trị tài khoản</h1>
            <p>Cấp quyền truy cập theo vai trò và phạm vi chi nhánh.</p>
          </div>
        </header>

        <p role="status" className="status-banner">
          {msg}
        </p>

        {data && (
          <>
            <section className="kpi-strip" aria-label="Tổng quan tài khoản">
              <div className="kpi-box">
                <span>Tổng tài khoản</span>
                <strong>{data.users.length}</strong>
              </div>
              <div className="kpi-box">
                <span>Đang hoạt động</span>
                <strong>{data.users.filter((u) => u.is_active).length}</strong>
              </div>
              <div className="kpi-box">
                <span>Đã khóa</span>
                <strong>{data.users.filter((u) => !u.is_active).length}</strong>
              </div>
              <div className="kpi-box">
                <span>Chi nhánh hoạt động</span>
                <strong>{data.branches.length}</strong>
              </div>
            </section>

            <section className="card">
              <h2>{edit ? `Chỉnh quyền · ${edit.username}` : "Tạo tài khoản mới"}</h2>
              <form key={edit?.id || "new"} onSubmit={save} className="form-grid">
                {!edit && (
                  <>
                    <label>
                      Tên đăng nhập
                      <input name="username" pattern="[a-z0-9_]+" placeholder="vd: maker_hn_2" required />
                    </label>
                    <label>
                      Họ tên
                      <input name="name" placeholder="Nguyễn Văn B" required />
                    </label>
                    <label>
                      Mật khẩu ban đầu
                      <input
                        name="password"
                        type="password"
                        minLength={12}
                        autoComplete="new-password"
                        placeholder="Ít nhất 12 ký tự"
                        required
                      />
                    </label>
                  </>
                )}
                <label>
                  Vai trò
                  <select name="role" defaultValue={edit?.role || "viewer"}>
                    <option value="viewer">Chỉ xem</option>
                    <option value="maker">Người lập phiếu</option>
                    <option value="checker">Người duyệt</option>
                  </select>
                </label>
                <label>
                  Phạm vi
                  <select name="branchId" defaultValue={edit?.branch_id || ""}>
                    <option value="">Toàn công ty</option>
                    {data.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-check">
                  <input name="active" type="checkbox" defaultChecked={edit?.is_active ?? true} />
                  Cho phép đăng nhập
                </label>
                <div className="full btn-row">
                  <button className="btn" disabled={busy}>
                    Lưu tài khoản
                  </button>
                  {edit && (
                    <button type="button" className="btn btn-secondary" onClick={() => setEdit(null)}>
                      Hủy sửa
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="card">
              <h2>Danh sách người dùng ({filteredUsers.length})</h2>
              <div className="filter-bar">
                <label>
                  Tìm người dùng
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tên hoặc tên đăng nhập"
                  />
                </label>
                <label>
                  Vai trò
                  <select aria-label="Lọc vai trò" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                    <option value="">Mọi vai trò</option>
                    <option value="admin">Quản trị</option>
                    <option value="maker">Người lập</option>
                    <option value="checker">Người duyệt</option>
                    <option value="viewer">Chỉ xem</option>
                  </select>
                </label>
                <label>
                  Chi nhánh
                  <select
                    aria-label="Lọc chi nhánh"
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                  >
                    <option value="">Mọi phạm vi</option>
                    <option value="all">Toàn công ty</option>
                    {data.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Trạng thái
                  <select
                    aria-label="Lọc trạng thái"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">Mọi trạng thái</option>
                    <option value="active">Hoạt động</option>
                    <option value="locked">Đã khóa</option>
                  </select>
                </label>
              </div>

              {filteredUsers.length === 0 ? (
                <p className="empty-state">Không tìm thấy tài khoản phù hợp.</p>
              ) : (
                filteredUsers.map((u) => (
                  <article key={u.id} className="list-row">
                    <div>
                      <strong>{u.display_name}</strong>
                      <div className="doc-meta">
                        @{u.username} · {data.branches.find((b) => b.id === u.branch_id)?.name || "Toàn công ty"}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className="pill pill-brand">
                        {u.manages_users ? "Quản trị" : (roleLabels[u.role] ?? u.role)}
                      </span>
                      <span className={u.is_active ? "pill pill-ok" : "pill pill-danger"}>
                        {u.is_active ? "Hoạt động" : "Đã khóa"}
                      </span>
                      {!u.manages_users && (
                        <button type="button" className="btn btn-secondary" onClick={() => setEdit(u)}>
                          Chỉnh quyền
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
