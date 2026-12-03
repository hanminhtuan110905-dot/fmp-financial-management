"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import "../internal.css";
import {
  formatVnd,
  KIND_LABELS,
  type DocumentRow,
  type PaginationInfo,
  type PeriodRow,
  type UserRole,
} from "@/components/fmp/types";
import { StatusBadge } from "@/components/fmp/StatusBadge";
import { HoldCountdown } from "@/components/fmp/HoldCountdown";
import { PaginationBar } from "@/components/fmp/PaginationBar";
import { ConfirmDialog } from "@/components/fmp/ConfirmDialog";

function DocumentsContent() {
  const intent = useRef<{ payload: string; key: string } | null>(null);
  const [selectedKind, setSelectedKind] = useState("expense");
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialState = searchParams.get("state") ?? "";

  const [periods, setPeriods] = useState<PeriodRow[]>([]);
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [role, setRole] = useState<UserRole | "">("");
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [page, setPage] = useState(1);
  const [stateFilter, setStateFilter] = useState(initialState);
  const [filters,setFilters]=useState<Record<string,string>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formErrors, setFormErrors] = useState<{ date?: string; amount?: string; memo?: string }>({});
  const [defaultTabApplied, setDefaultTabApplied] = useState(Boolean(initialState));
  const [now, setNow] = useState(() => Date.now());
  const [pendingPeriod, setPendingPeriod] = useState<{action:"close-period"|"reopen-period";id:string;dates:string}|null>(null);

  const load = useCallback(async (targetPage = page, targetState = stateFilter) => {
    try {
      const qs = new URLSearchParams(searchParams.toString());
      qs.delete("state");
      qs.set("page", String(targetPage));
      qs.set("pageSize", "20");
      for(const [key,val] of Object.entries(filters)){if(val) qs.set(key,val);else qs.delete(key);}
      if (search.trim()) qs.set("q",search.trim());
      if (targetState) qs.set("state", targetState);
      const r = await fetch(`/api/documents?${qs.toString()}`, { cache: "no-store" });
      if (!r.ok) {
        setMsg(r.status === 401 ? "Vui lòng đăng nhập để xem chứng từ." : "Chưa đọc được danh sách phiếu.");
        return;
      }
      const data = await r.json();
      setPeriods(data.periods ?? []);
      setDocs(data.documents ?? []);
      setRole(data.role ?? "");
      setPagination(data.pagination ?? null);
      setCounts(data.counts ?? null);
      setNow(Date.now());
      setConflict(false);
      if (!defaultTabApplied && !initialState) {
        if (data.role === "checker") setStateFilter("pending");
        setDefaultTabApplied(true);
      }
    } catch {
      setMsg("Không kết nối được máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [page, stateFilter, defaultTabApplied, initialState, search, searchParams, filters]);

  useEffect(() => {
    const t = setTimeout(() => void load(page, stateFilter), 0);
    return () => clearTimeout(t);
  }, [page, stateFilter, load]);

  function selectState(nextState: string) {
    setStateFilter(nextState);
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    if (nextState) params.set("state", nextState);
    else params.delete("state");
    router.replace(`/documents${params.toString() ? `?${params.toString()}` : ""}`);
  }

  async function createExpenseDoc(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const kind = String(fd.get("kind") ?? "expense");
    const date = String(fd.get("date") ?? "");
    const amount = String(fd.get("amount") ?? "").trim();
    const memo = String(fd.get("memo") ?? "").trim();

    const errs: { date?: string; amount?: string; memo?: string } = {};
    if (!date) errs.date = "Chọn ngày chứng từ.";
    if (!/^[1-9][0-9]{0,11}$/.test(amount) || Number(amount) > 999999999999) {
      errs.amount = "Số tiền từ 1 đến 999.999.999.999 VND, trong hạn mức duyệt.";
    }
    if (!memo || memo.length > 300) errs.memo = "Nhập diễn giải (1–300 ký tự).";
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    setMsg("");
    try {
      const payload = JSON.stringify({ action: "create", kind, date, amount, memo, sourceAccount: fd.get("sourceAccount") ?? "112" });
      if (intent.current?.payload !== payload) intent.current = { payload, key: crypto.randomUUID() };
      const r = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": intent.current.key },
        body: payload,
      });
      const resJson = await r.json().catch(() => ({}));
      if (r.ok) {
        intent.current = null;
        form.reset();
        setSelectedKind("expense");
        setFormErrors({});
        router.push("/documents/" + resJson.id);
      } else {
        setMsg(resJson.error || "Không tạo được phiếu.");
      }
    } catch {
      setMsg("Mất kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function quickAction(body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const resJson = await r.json().catch(() => ({}));
      if (r.ok) {
        setMsg("Đã cập nhật trạng thái phiếu.");
        await load();
      } else {
        if (r.status === 409 && String(resJson.error ?? "").includes("thay đổi")) {
          setConflict(true);
        }
        setMsg(resJson.error || "Không thực hiện được thao tác.");
      }
    } catch {
      setMsg("Kiểm tra kết nối và tải lại danh sách.");
    } finally {
      setBusy(false);
    }
  }

  const filteredDocs = docs;
  const tabs =
    role === "maker"
      ? [
          { key: "draft", label: "Nháp của tôi" },
          { key: "pending", label: "Đã gửi duyệt" },
          { key: "rejected", label: "Bị từ chối" },
          { key: "posted", label: "Đã ghi sổ" },
          { key: "", label: "Tất cả" },
        ]
      : role === "checker"
        ? [
            { key: "pending", label: "Phiếu chờ tôi duyệt" },
            { key: "posted", label: "Đã ghi sổ" },
            { key: "rejected", label: "Đã từ chối" },
            { key: "", label: "Tất cả" },
          ]
        : [
            { key: "", label: "Tất cả" },
            { key: "pending", label: "Chờ duyệt" },
            { key: "posted", label: "Đã ghi sổ" },
            { key: "rejected", label: "Bị từ chối" },
          ];

  const isHoldActive = (d: DocumentRow) =>
    Boolean(d.hold_until && new Date(d.hold_until).getTime() > now);

  return (
    <div className="internal-shell">
      <ConfirmDialog
        open={Boolean(pendingPeriod)}
        title={pendingPeriod?.action === "reopen-period" ? "Mở lại kỳ kế toán?" : "Khóa kỳ kế toán?"}
        description={pendingPeriod?.action === "reopen-period"
          ? "Nhập lý do để mở lại kỳ. Thao tác này được ghi vào lịch sử kiểm toán."
          : "Sau khi khóa, chứng từ mới không thể ghi sổ vào kỳ này. Kiểm tra số liệu trước khi tiếp tục."}
        details={pendingPeriod ? [{label:"Kỳ kế toán",value:pendingPeriod.dates}] : []}
        confirmLabel={pendingPeriod?.action === "reopen-period" ? "Mở lại kỳ" : "Khóa kỳ"}
        reasonLabel={pendingPeriod?.action === "reopen-period" ? "Lý do mở lại kỳ" : undefined}
        busy={busy}
        onCancel={() => setPendingPeriod(null)}
        onConfirm={(reason) => {
          const action = pendingPeriod;
          setPendingPeriod(null);
          if (action) void quickAction({action:action.action,id:action.id,...(action.action === "reopen-period" ? {memo:reason} : {})});
        }}
      />
      <div className="internal-container">
        <div className="internal-topbar">
          <nav className="internal-nav" aria-label="Điều hướng chứng từ">
            <Link href="/workspace">← Tổng quan</Link>
            <Link href="/documents" className="active">
              Chứng từ
            </Link>
          </nav>
          {role && (
            <span className="pill pill-brand">
              {role === "maker" ? "Người lập phiếu" : role === "checker" ? "Người kiểm soát" : "Chỉ xem"}
            </span>
          )}
        </div>

        <header className="internal-header">
          <div>
            <h1>{role === "checker" ? "Duyệt chứng từ" : "Quản lý chứng từ"}</h1>
            <p>
              {role === "maker"
                ? "Lập phiếu chi/thu, theo dõi bản nháp, phiếu chờ duyệt và xử lý phiếu bị từ chối."
                : role === "checker"
                  ? "Kiểm tra các phiếu chờ duyệt, giữ tiền ngân quỹ và duyệt ghi sổ."
                  : "Tra cứu danh sách chứng từ trong phạm vi chi nhánh."}
            </p>
          </div>
          <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => void load()}>
            {loading ? "Đang tải…" : "↻ Làm mới"}
          </button>
        </header>

        {msg && (
          <p role="status" className="status-banner">
            {msg}
            {conflict && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ marginLeft: 12, padding: "4px 10px", fontSize: 12 }}
                onClick={() => void load()}
              >
                Tải lại ngay
              </button>
            )}
          </p>
        )}

        <section className="kpi-strip" aria-label="Số lượng theo trạng thái">
          <div className="kpi-box">
            <span>{counts ? "Tổng hệ thống" : "Trong danh sách (tối đa 100)"}</span>
            <strong>{(counts?.all ?? docs.length).toLocaleString("vi-VN")}</strong>
          </div>
          <div className="kpi-box">
            <span>Nháp</span>
            <strong>{(counts?.draft ?? docs.filter((d) => d.state === "draft").length).toLocaleString("vi-VN")}</strong>
          </div>
          <div className="kpi-box">
            <span>Chờ duyệt</span>
            <strong>{(counts?.pending ?? docs.filter((d) => d.state === "pending").length).toLocaleString("vi-VN")}</strong>
          </div>
          <div className="kpi-box">
            <span>Đã ghi sổ</span>
            <strong>{(counts?.posted ?? docs.filter((d) => d.state === "posted").length).toLocaleString("vi-VN")}</strong>
          </div>
        </section>

        {role === "maker" && (
          <section className="card">
            <h2>Lập phiếu chi / chứng từ mới</h2>
            <form className="form-grid" onSubmit={(e) => void createExpenseDoc(e)} noValidate>
              <label>
                Loại phiếu
                <select name="kind" value={selectedKind} onChange={e => setSelectedKind(e.target.value)}>
                  {Object.entries(KIND_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {selectedKind === "expense" && <label>Nguồn tiền chi
                <select name="sourceAccount" defaultValue="112">
                  <option value="112">112 · Tiền ngân hàng</option>
                  <option value="111">111 · Tiền mặt</option>
                </select>
              </label>}
              <label>
                Ngày chứng từ
                <input type="date" name="date" required />
                {formErrors.date && <span className="field-error">{formErrors.date}</span>}
              </label>
              <label>
                Số tiền (VND)
                <input
                  type="number"
                  name="amount"
                  min="1"
                  max="999999999999"
                  placeholder="Số tiền VND"
                  required
                />
                {formErrors.amount && <span className="field-error">{formErrors.amount}</span>}
              </label>
              <label className="full">
                Diễn giải
                <input name="memo" maxLength={300} placeholder="Nội dung chi / thu..." required />
                {formErrors.memo && <span className="field-error">{formErrors.memo}</span>}
              </label>
              <div className="full">
                <button className="btn" disabled={busy}>
                  {busy ? "Đang lưu…" : "Lưu nháp"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="card">
          <div className="doc-head" style={{ marginBottom: 14 }}>
            <div className="btn-row" style={{ marginTop: 0 }}>
              {tabs.map((t) => (
                <button
                  key={t.key || "all"}
                  type="button"
                  className={stateFilter === t.key ? "btn" : "btn btn-secondary"}
                  onClick={() => selectState(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <form className="form-grid" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setFilters(Object.fromEntries(["maker","from","to","kind"].map(k=>[k,String(f.get(k)||"")])));setPage(1);}}>
              <label>Người lập<input name="maker"/></label><label>Từ ngày<input type="date" name="from" defaultValue={searchParams.get("from")||""}/></label><label>Đến ngày<input type="date" name="to" defaultValue={searchParams.get("to")||""}/></label>
              <label>Loại phiếu<select name="kind"><option value="">Tất cả</option>{Object.entries(KIND_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button className="btn">Áp dụng</button>
            </form>
            <button className="btn" onClick={()=>{
              const rows=[["Số phiếu","Diễn giải","VND","Trạng thái"],...docs.map(d=>[d.number,d.memo,d.amount,d.state])];
              const csv=rows.map(row=>row.map(value=>{const v=String(value);return '"'+(/^[=+@\-\t\r]/.test(v)?"'":"")+v.replaceAll('"','""')+'"';}).join(",")).join("\r\n");
              const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="chung-tu.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
            }}>Xuất CSV trang này</button>
            <input aria-label="Tìm chứng từ"
              type="search"
              placeholder="Tìm mã phiếu, diễn giải…"
              value={search}
              onChange={(e) => {setPage(1);setSearch(e.target.value);}}
              style={{ maxWidth: 260 }}
            />
          </div>

          {loading ? (
            <p className="empty-state">Đang tải danh sách chứng từ…</p>
          ) : filteredDocs.length === 0 ? (
            <p className="empty-state">Không có chứng từ nào trong mục này.</p>
          ) : (
            <>
              <div className="doc-table-wrap">
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th>Mã phiếu</th>
                      <th>Loại / Diễn giải</th>
                      <th>Người lập</th>
                      <th>Chi nhánh</th>
                      <th>Ngày / Gửi</th>
                      <th className="num">Số tiền (VND)</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDocs.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <Link href={`/documents/${d.id}`} style={{ fontWeight: 700, color: "var(--brand)" }}>
                            {d.number}
                          </Link>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{KIND_LABELS[d.kind] ?? d.kind}</div>
                          <div className="doc-meta" style={{ maxWidth: 260 }}>
                            {d.memo}
                          </div>
                          {d.state === "rejected" && d.rejection_reason && (
                            <div className="field-error">Lý do: {d.rejection_reason}</div>
                          )}
                        </td>
                        <td>{d.maker_name ?? `NV #${d.maker_id}`}</td>
                        <td>{d.branch_name ?? d.branch_code ?? `CN #${d.branch_id}`}</td>
                        <td>
                          {d.submitted_at
                            ? new Date(d.submitted_at).toLocaleString("vi-VN")
                            : d.entry_date.slice(0, 10)}
                        </td>
                        <td className="num">{formatVnd(d.amount)}</td>
                        <td>
                          <div style={{ display: "grid", gap: 4 }}>
                            <StatusBadge state={d.state} holdActive={isHoldActive(d)} />
                            {d.state === "pending" && d.hold_until && (
                              <HoldCountdown holdUntil={d.hold_until} onExpired={() => void load()} />
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <Link href={`/documents/${d.id}`} className="btn btn-secondary">
                              Mở phiếu
                            </Link>
                            {role === "maker" && d.state === "draft" && (
                              <button
                                type="button"
                                className="btn"
                                disabled={busy}
                                onClick={() => void quickAction({ action: "submit", id: d.id, version: d.version })}
                              >
                                Gửi duyệt
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="doc-mobile-list">
                {filteredDocs.map((d) => (
                  <article key={d.id} className="doc-item" style={{ marginBottom: 0 }}>
                    <div className="doc-head">
                      <strong>
                        {d.number} · {KIND_LABELS[d.kind] ?? d.kind}
                      </strong>
                      <span className="doc-amount">{formatVnd(d.amount)}</span>
                    </div>
                    <p className="doc-meta">{d.memo}</p>
                    <p className="doc-meta">
                      {d.maker_name ?? `NV #${d.maker_id}`} · {d.branch_name ?? `CN #${d.branch_id}`} ·{" "}
                      {d.entry_date.slice(0, 10)}
                    </p>
                    <div className="btn-row" style={{ justifyContent: "space-between" }}>
                      <StatusBadge state={d.state} holdActive={isHoldActive(d)} />
                      <Link href={`/documents/${d.id}`} className="btn">
                        Mở phiếu →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {pagination && (
            <PaginationBar pagination={pagination} onPageChange={(next) => setPage(next)} disabled={loading} />
          )}
        </section>

        {role === "checker" && periods.length > 0 && (
          <section className="card">
            <h2>Kỳ kế toán</h2>
            {periods.map((p) => (
              <div key={p.id} className="list-row">
                <strong>
                  {p.start_date} – {p.end_date}
                </strong>
                {p.status === "open" ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => setPendingPeriod({action:"close-period",id:p.id,dates:`${p.start_date} – ${p.end_date}`})}
                  >
                    Khóa kỳ
                  </button>
                ) : (
                  <button className="btn" disabled={busy} onClick={() => setPendingPeriod({action:"reopen-period",id:p.id,dates:`${p.start_date} – ${p.end_date}`})}>Mở lại kỳ đã khóa</button>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<div className="internal-shell"><div className="internal-container"><p>Đang tải…</p></div></div>}>
      <DocumentsContent />
    </Suspense>
  );
}
