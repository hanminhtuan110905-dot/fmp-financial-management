"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import "../../internal.css";
import { formatVnd, KIND_LABELS, type DocumentRow, type UserRole } from "@/components/fmp/types";
import { StatusBadge } from "@/components/fmp/StatusBadge";
import { HoldCountdown } from "@/components/fmp/HoldCountdown";
import { ConfirmDialog } from "@/components/fmp/ConfirmDialog";

type HistoryItem = {
  id: string;
  action: string;
  actor_name: string;
  created_at: string;
  note?: string;
};

export default function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [doc, setDoc] = useState<DocumentRow | null>(null);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [role, setRole] = useState<UserRole | "">("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [conflict, setConflict] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectErr, setRejectErr] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [pendingAction, setPendingAction] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    try {
      let found: DocumentRow | null = null;
      let nextRole: UserRole | "" = "";

      const single = await fetch(`/api/documents/${id}`, { cache: "no-store" });
      if (single.ok) {
        const data = await single.json();
        found = data.document ?? null;
        nextRole = data.role ?? "";
        setHistory(data.history ?? null);
      } else {
        setDoc(null);
        setMsg(single.status===404 ? "Không tìm thấy phiếu trong phạm vi truy cập." : "Không tải được chi tiết phiếu.");
        return;

      }

      setRole(nextRole);
      setDoc(found);
      setNow(Date.now());
      setConflict(false);
      if (!found) {
        setMsg(`Không tìm thấy chứng từ #${id} trong phạm vi truy cập.`);
      }
    } catch {
      setMsg("Không kết nối được máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function runAction(body: Record<string, unknown>, confirmed = false) {
    if (busy) return;
    if (["post","approve-reversal"].includes(String(body.action)) && !confirmed) {
      setPendingAction(body);
      return;
    }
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
        setMsg("Đã cập nhật chứng từ thành công.");
        setRejectReason("");
        await load();
      } else {
        if (r.status === 409 && String(resJson.error ?? "").includes("thay đổi")) {
          setConflict(true);
        }
        setMsg(resJson.error || "Không thực hiện được thao tác.");
      }
    } catch {
      setMsg("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const holdActive = Boolean(doc?.hold_until && new Date(doc.hold_until).getTime() > now);

  function getNextStepText(): string {
    if (!doc) return "";
    if (doc.state === "draft") {
      return role === "maker"
        ? "Kiểm tra lại số tiền, ngày chứng từ rồi bấm “Gửi duyệt” để chuyển sang Người kiểm soát."
        : "Phiếu đang ở trạng thái Nháp, chờ người lập gửi duyệt.";
    }
    if (doc.state === "pending") {
      if (holdActive) {
        return role === "checker"
          ? "Khoản giữ tiền đang còn hiệu lực. Bạn có thể bấm “Duyệt và ghi sổ” hoặc “Từ chối”."
          : "Người kiểm soát đã giữ tiền cho phiếu này và đang xem xét ghi sổ.";
      }
      return role === "checker"
        ? doc.kind === "receipt"
          ? "Phiếu thu không cần giữ tiền. Bấm “Duyệt và ghi sổ” hoặc “Từ chối”."
          : "Bấm “Giữ tiền 30 phút” trước khi “Duyệt và ghi sổ”, hoặc nhập lý do để từ chối."
        : "Đang chờ người kiểm soát xem xét duyệt.";
    }
    if (doc.state === "rejected") {
      return role === "maker"
        ? "Đọc kỹ lý do từ chối bên dưới, chỉnh sửa lại phiếu và lưu phiên bản mới để gửi lại."
        : "Phiếu đã bị từ chối và chờ người lập chỉnh sửa.";
    }
    if (doc.state === "posted") {
      return doc.reversal_journal
        ? "Phiếu đã được đảo bút toán."
        : doc.reversal_reason
          ? "Đang chờ người kiểm soát duyệt đề nghị đảo bút toán."
          : "Chứng từ đã ghi sổ cái hoàn tất.";
    }
    return "";
  }

  return (
    <div className="internal-shell">
      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.action === "approve-reversal" ? "Xác nhận đảo bút toán" : "Xác nhận duyệt và ghi sổ"}
        description={pendingAction?.action === "approve-reversal"
          ? "Hệ thống sẽ tạo bút toán đảo và giữ nguyên bút toán gốc. Hãy kiểm tra phiếu trước khi tiếp tục."
          : "Hệ thống sẽ ghi bút toán vào sổ cái. Bút toán đã ghi không thể sửa trực tiếp."}
        details={doc ? [
          { label: "Số phiếu", value: doc.number },
          { label: "Số tiền", value: formatVnd(doc.amount) },
          { label: "Chi nhánh", value: doc.branch_name ?? doc.branch_code ?? "—" },
        ] : []}
        confirmLabel={pendingAction?.action === "approve-reversal" ? "Đảo bút toán" : "Duyệt và ghi sổ"}
        busy={busy}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (action) void runAction(action, true);
        }}
      />
      <div className="internal-container">
        <div className="internal-topbar">
          <nav className="internal-nav" aria-label="Điều hướng chi tiết phiếu">
            <Link href="/documents">← Danh sách chứng từ</Link>
            <Link href="/workspace">Tổng quan</Link>
          </nav>
          {role && (
            <span className="pill pill-brand">
              {role === "maker" ? "Người lập phiếu" : role === "checker" ? "Người kiểm soát" : "Chỉ xem"}
            </span>
          )}
        </div>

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
                Tải lại từ máy chủ
              </button>
            )}
          </p>
        )}

        {loading ? (
          <section className="card">
            <p className="empty-state">Đang tải chi tiết chứng từ #{id}…</p>
          </section>
        ) : !doc ? (
          <section className="card">
            <p className="empty-state">Không tìm thấy chứng từ #{id}.</p>
          </section>
        ) : (
          <>
            <section className="card">
              <div className="detail-hero">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <h1 style={{ fontSize: 24, fontWeight: 800 }}>
                      Phiếu {doc.number} · {KIND_LABELS[doc.kind] ?? doc.kind}
                    </h1>
                    <StatusBadge state={doc.state} holdActive={holdActive} />
                  </div>
                  <p style={{ marginTop: 8, fontSize: 15, color: "var(--ink)" }}>{doc.memo}</p>
                  {doc.state === "pending" && doc.hold_until && (
                    <div style={{ marginTop: 10 }}>
                      <HoldCountdown holdUntil={doc.hold_until} onExpired={() => void load()} />
                    </div>
                  )}
                </div>
                <div style={{ textAlign: "right" }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "var(--ink-muted)" }}>SỐ TIỀN CHỨNG TỪ</span>
                  <div className="detail-amount">{formatVnd(doc.amount)}</div>
                  <button className="btn" onClick={()=>window.print()}>In phiếu</button>
                  {doc.has_attachment && <a href={`/api/documents/${doc.id}/attachment`} target="_blank" rel="noreferrer">Xem ảnh hóa đơn</a>}
                  {role==="maker" && doc.state==="draft" && <label>Ảnh hóa đơn PNG/JPEG (tối đa 2 MB)<input type="file" accept="image/png,image/jpeg" onChange={async e=>{
                    const file=e.target.files?.[0];if(!file)return;
                    if(file.size>2097152){setMsg("Ảnh vượt quá 2 MB.");return;}
                    try{const r=await fetch(`/api/documents/${doc.id}/attachment`,{method:"POST",body:file});
                    if(!r.ok){setMsg("Không thể lưu ảnh. Kiểm tra định dạng và trạng thái phiếu.");return;}await load();setMsg("Đã lưu ảnh hóa đơn.");}catch{setMsg("Không thể kết nối.");}
                  }}/></label>}
                  {doc.funds && <dl aria-label="Số dư nguồn tiền của chi nhánh"><dt>Số dư {doc.source_account === "111" ? "tiền mặt" : "ngân hàng"} ({doc.source_account}) đến ngày phiếu {doc.entry_date}</dt><dd>{formatVnd(doc.funds.booked)}</dd><dt>Phát sinh đã ghi sổ sau ngày phiếu</dt><dd>{formatVnd(doc.funds.future_delta)}</dd><dt>Mức thấp nhất từ ngày phiếu trở đi</dt><dd>{formatVnd(doc.funds.min_booked)}</dd><dt>Đang giữ</dt><dd>{formatVnd(doc.funds.held)}</dd><dt>Khả dụng để duyệt</dt><dd>{formatVnd(doc.funds.available)}</dd></dl>}
                </div>
              </div>

              <div className="detail-grid">
                <div className="detail-field">
                  <span>Người lập phiếu</span>
                  <strong>{doc.maker_name ?? `Nhân viên #${doc.maker_id}`}</strong>
                </div>
                <div className="detail-field">
                  <span>Người kiểm soát</span>
                  <strong>
                    {doc.checker_name ?? (doc.checker_id ? `Kiểm soát #${doc.checker_id}` : "Chưa phân công")}
                  </strong>
                </div>
                <div className="detail-field">
                  <span>Chi nhánh</span>
                  <strong>{doc.branch_name ?? doc.branch_code ?? `Chi nhánh #${doc.branch_id}`}</strong>
                </div>
                <div className="detail-field">
                  <span>Ngày chứng từ / Phiên bản</span>
                  <strong>
                    {doc.entry_date.slice(0, 10)} · v{doc.version}
                  </strong>
                </div>
              </div>

              <div className="next-action-box">
                <strong>Hành động tiếp theo</strong>
                <p>{getNextStepText()}</p>
              </div>

              {doc.state === "rejected" && (
                <div className="doc-alert" role="alert" style={{ marginBottom: 16 }}>
                  <strong>Lý do từ chối:</strong> {doc.rejection_reason || "Chưa ghi nhận"}
                </div>
              )}

              {doc.state === "posted" && (
                <div
                  className="status-banner"
                  style={{ background: "var(--ok-bg)", color: "var(--ok)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}
                >
                  <span>
                    ✓ Chứng từ đã ghi sổ cái{doc.journal_id ? ` (Bút toán #${doc.journal_id})` : ""}.
                  </span>
                  <Link href={`/workspace?view=ledger&source=${doc.id}`} className="btn btn-secondary">
                    Xem bút toán trong Sổ cái →
                  </Link>
                </div>
              )}

              {doc.reversal_reason && (
                <div className="doc-alert" style={{ background: "var(--warn-bg)", color: "var(--warn)", marginBottom: 16 }}>
                  {doc.reversal_journal ? "Đã đảo bút toán" : "Đang chờ duyệt đảo"} · {doc.reversal_reason}
                </div>
              )}

              <div className="btn-row">
                {role === "maker" && doc.state === "draft" && (
                  <button
                    type="button"
                    className="btn"
                    disabled={busy}
                    onClick={() => void runAction({ action: "submit", id: doc.id, version: doc.version })}
                  >
                    {busy ? "Đang gửi…" : "Gửi duyệt"}
                  </button>
                )}

                {role === "checker" && doc.state === "pending" && (
                  <>
                    {doc.dual && (doc.first_checker_id ? <p>Đã duyệt cấp một. Người duyệt khác thực hiện ghi sổ.</p> : <button className="btn" disabled={busy} onClick={()=>void runAction({action:"first-approval",id:doc.id,version:doc.version})}>Duyệt cấp một</button>)}
                    {doc.kind !== "receipt" && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => void runAction({ action: "reserve", id: doc.id, version: doc.version })}
                      >
                        {holdActive ? "Đã giữ tiền" : "Giữ tiền 30 phút"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn"
                      disabled={busy}
                      onClick={() => void runAction({ action: "post", id: doc.id, version: doc.version })}
                    >
                      Duyệt và ghi sổ
                    </button>
                  </>
                )}

                {role === "checker" && doc.reversal_reason && !doc.reversal_journal && (
                  <button
                    type="button"
                    className="btn"
                    disabled={busy}
                    onClick={() => void runAction({ action: "approve-reversal", id: doc.id, version: doc.version })}
                  >
                    Duyệt đảo bút toán
                  </button>
                )}
              </div>

              {role === "checker" && doc.state === "pending" && (
                <details className="doc-details">
                  <summary>Từ chối chứng từ</summary>
                  <form
                    className="form-grid"
                    style={{ marginTop: 12 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = rejectReason.trim();
                      if (!trimmed || trimmed.length > 500) {
                        setRejectErr("Vui lòng nhập lý do từ chối (1–500 ký tự).");
                        return;
                      }
                      setRejectErr("");
                      void runAction({
                        action: "reject",
                        id: doc.id,
                        version: doc.version,
                        reason: trimmed,
                      });
                    }}
                  >
                    <label className="full">
                      Lý do từ chối (bắt buộc)
                      <input
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        maxLength={500}
                        placeholder="Nêu rõ lý do để người lập chỉnh sửa..."
                      />
                      {rejectErr && <span className="field-error">{rejectErr}</span>}
                    </label>
                    <div>
                      <button className="btn btn-danger" disabled={busy}>
                        Xác nhận từ chối
                      </button>
                    </div>
                  </form>
                </details>
              )}

              {role === "maker" && doc.state !== "posted" && (
                <details className="doc-details" open={doc.state === "rejected"}>
                  <summary>Sửa phiếu &amp; lưu phiên bản mới</summary>
                  <form
                    className="form-grid"
                    style={{ marginTop: 12 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction({
                        ...Object.fromEntries(new FormData(e.currentTarget)),
                        action: "revise",
                        id: doc.id,
                        version: doc.version,
                      });
                    }}
                  >
                    <label>
                      Số tiền (VND)
                      <input name="amount" type="number" min="1" max="999999999999" defaultValue={doc.amount} required />
                    </label>
                    <label>
                      Ngày chứng từ
                      <input name="date" type="date" defaultValue={doc.entry_date.slice(0, 10)} required />
                    </label>
                    <label className="full">
                      Diễn giải
                      <input name="memo" defaultValue={doc.memo} maxLength={300} required />
                    </label>
                    <div>
                      <button className="btn" disabled={busy}>
                        Lưu phiên bản mới
                      </button>
                    </div>
                  </form>
                </details>
              )}

              {role === "maker" && doc.state === "posted" && !doc.reversal_reason && (
                <details className="doc-details">
                  <summary>Đề nghị đảo bút toán</summary>
                  <form
                    className="form-grid"
                    style={{ marginTop: 12 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction({
                        ...Object.fromEntries(new FormData(e.currentTarget)),
                        action: "request-reversal",
                        id: doc.id,
                        version: doc.version,
                      });
                    }}
                  >
                    <label>
                      Ngày ghi đảo
                      <input type="date" name="date" required />
                    </label>
                    <label className="full">
                      Lý do đảo
                      <input name="memo" required maxLength={300} placeholder="Nêu rõ lý do đề nghị đảo..." />
                    </label>
                    <div>
                      <button className="btn" disabled={busy}>
                        Gửi đề nghị
                      </button>
                    </div>
                  </form>
                </details>
              )}
            </section>

            <section className="card">
              <h2>Lịch sử xử lý</h2>
              {history && history.length > 0 ? (
                history.map((h) => (
                  <div key={h.id} className="list-row">
                    <div>
                      <strong>
                        {h.actor_name} · {h.action}
                      </strong>
                      {h.note && <div className="doc-meta">{h.note}</div>}
                    </div>
                    <span className="pill">
                      {new Date(h.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                    </span>
                  </div>
                ))
              ) : (
                <div>
                  <div className="list-row">
                    <div>
                      <strong>Ngày chứng từ: {doc.entry_date.slice(0, 10)}</strong>
                      <div className="doc-meta">Người lập: {doc.maker_name ?? `NV #${doc.maker_id}`}</div>
                    </div>
                    <StatusBadge state={doc.state} holdActive={holdActive} />
                  </div>
                  <p className="doc-meta" style={{ marginTop: 10 }}>
                    Đang chờ backend bổ sung chi tiết nhật ký thao tác (`GET /api/documents/[id]`).
                  </p>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
