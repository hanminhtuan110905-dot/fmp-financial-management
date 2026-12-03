"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import styles from "../page.module.css";
import { AccountDonutChart, CashflowChart, type AccountSlice, type CashflowPoint } from "./Charts";
import { PaginationBar } from "@/components/fmp/PaginationBar";
import type { PaginationInfo } from "@/components/fmp/types";

type Foundation = {
  branches: { code: string; name: string; is_active: boolean }[];
  periods: { start_date: string; end_date: string; status: string }[];
};
type User = {
  managesUsers: boolean;
  username: string;
  displayName: string;
  role: string;
  branchId: string | null;
};
type Balance = {
  code: string;
  name: string;
  total_debit: string;
  total_credit: string;
  balance_debit: string;
  balance_credit: string;
};
type LedgerLine = {
  id: string;
  source_type: string;
  source_key: string;
  branch_code: string;
  entry_date: string;
  description: string;
  account_code: string;
  account_name: string;
  debit: string;
  credit: string;
};
type StatsResponse = {
  summary: {
    cash_balance: string;
    total_receipt: string;
    total_expense: string;
    net_cashflow: string;
    pending_count: number;
  };
  cashflow_series?: { period: string; receipt: string; expense: string; net: string }[];
};

const money = (amount: string | number | bigint) =>
  new Intl.NumberFormat("vi-VN").format(typeof amount === "string" ? BigInt(amount) : amount);

const SLICE_COLORS = ["#0ea5a4", "#2563eb", "#f97316", "#8b5cf6", "#ec4899", "#14b8a6"];

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function DashboardContent() {
  const searchParams = useSearchParams();
  const initialView = searchParams.get("view") === "ledger" ? "ledger" : "overview";
  const initialSource = searchParams.get("source") ?? "";

  const [api, setApi] = useState("Đang kiểm tra");
  const [database, setDatabase] = useState("Đang kiểm tra");
  const [data, setData] = useState<Foundation | null>(null);
  const [balances, setBalances] = useState<Balance[] | null>(null);
  const [lines, setLines] = useState<LedgerLine[] | null>(null);
  const [ledgerPagination, setLedgerPagination] = useState<PaginationInfo | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [reportError, setReportError] = useState("");
  const [view, setView] = useState<"overview" | "ledger">(initialView);
  const [ledgerQuery, setLedgerQuery] = useState(initialSource);
  const [appliedQuery, setAppliedQuery] = useState(initialSource);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);

  const loadPrivate = useCallback(async (signal?: AbortSignal) => {
    const me = await fetch("/api/auth/me", { signal, cache: "no-store" });
    if (!me.ok) {
      setUser(null);
      setData(null);
      setBalances(null);
      setLines(null);
      setStats(null);
      return;
    }
    const identity: { user: User } = await me.json();
    setUser(identity.user);

    const foundation = await fetch("/api/foundation", { signal, cache: "no-store" });
    if (!foundation.ok) {
      setDatabase("Thiếu bảng hoặc quyền đọc");
      return;
    }
    setData((await foundation.json()) as Foundation);

    const qs = new URLSearchParams();
    if (fromDate) qs.set("from", fromDate);
    if (toDate) qs.set("to", toDate);
    if (branchFilter) qs.set("branchId", branchFilter);
    if (initialSource && appliedQuery === initialSource) qs.set("sourceKey", initialSource);
    else if (appliedQuery) qs.set("q", appliedQuery);
    qs.set("page", String(ledgerPage));
    qs.set("pageSize", "25");

    const [trial, journal, statsRes] = await Promise.all([
      fetch(`/api/trial-balance?${qs.toString()}`, { signal, cache: "no-store" }),
      fetch(`/api/ledger?${qs.toString()}`, { signal, cache: "no-store" }),
      fetch(`/api/stats?${qs.toString()}`, { signal, cache: "no-store" }).catch(() => null),
    ]);

    if (trial.ok && journal.ok) {
      setBalances(((await trial.json()) as { accounts: Balance[] }).accounts);
      const journalJson = (await journal.json()) as { lines: LedgerLine[]; pagination?: PaginationInfo };
      setLines(journalJson.lines);
      setLedgerPagination(journalJson.pagination ?? null);
      setReportError("");
    } else {
      setReportError("Sổ cái chưa sẵn sàng. Chạy migration 004 và seed mở đầu.");
    }

    if (statsRes?.ok) {
      setStats((await statsRes.json()) as StatsResponse);
    } else {
      setStats(null);
    }
  }, [fromDate, toDate, branchFilter, ledgerPage, initialSource, appliedQuery]);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    try {
      const result = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      setPassword("");
      if (!result.ok) {
        setLoginError(
          result.status === 401
            ? "Sai thông tin đăng nhập hoặc tài khoản bị khóa tạm thời."
            : "Chưa đăng nhập được. Kiểm tra migration và kết nối DB.",
        );
        return;
      }
      await loadPrivate();
    } catch {
      setLoginError("Không kết nối được máy chủ.");
    }
  }

  async function logout() {
    const result = await fetch("/api/auth/logout", { method: "POST" });
    if (result.ok) {
      window.location.replace("/login");
      setUser(null);
      setData(null);
      setBalances(null);
      setLines(null);
      setStats(null);
      setUsername("");
      setView("overview");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const health = await fetch("/api/health", { signal: controller.signal });
        if (!health.ok) throw new Error("HEALTH");
        setApi("Hoạt động");
        const ready = await fetch("/api/ready", { signal: controller.signal });
        if (!ready.ok) {
          setDatabase("Chưa kết nối");
          return;
        }
        setDatabase("Đã kết nối");
        await loadPrivate(controller.signal);
      } catch {
        if (!controller.signal.aborted) {
          setApi("Không phản hồi");
          setDatabase("Chưa kiểm tra được");
        }
      } finally {
        if (!controller.signal.aborted) setAuthLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [loadPrivate]);

  const kpis = useMemo(() => {
    if (stats?.summary) {
      return {
        cashTotal: BigInt(stats.summary.cash_balance),
        revenue: BigInt(stats.summary.total_receipt),
        expense: BigInt(stats.summary.total_expense),
        pendingCount: stats.summary.pending_count,
      };
    }
    const byCode = new Map((balances ?? []).map((b) => [b.code, b]));
    const cash111 =
      BigInt(byCode.get("111")?.balance_debit ?? "0") - BigInt(byCode.get("111")?.balance_credit ?? "0");
    const cash112 =
      BigInt(byCode.get("112")?.balance_debit ?? "0") - BigInt(byCode.get("112")?.balance_credit ?? "0");
    const rev511 =
      BigInt(byCode.get("511")?.total_credit ?? "0") - BigInt(byCode.get("511")?.total_debit ?? "0");
    const exp6427 =
      BigInt(byCode.get("6427")?.total_debit ?? "0") - BigInt(byCode.get("6427")?.total_credit ?? "0");
    return {
      cashTotal: cash111 + cash112,
      revenue: rev511 > BigInt(0) ? rev511 : BigInt(0),
      expense: exp6427 > BigInt(0) ? exp6427 : BigInt(0),
      pendingCount: null as number | null,
    };
  }, [balances, stats]);

  const filteredLines = lines;

  const cashflowData = useMemo<CashflowPoint[]>(() => {
    if (stats?.cashflow_series?.length) {
      return stats.cashflow_series.map((p) => ({
        label: p.period,
        income: Number(p.receipt),
        expense: Number(p.expense),
        net: Number(p.net),
      }));
    }
    return [];
  }, [stats]);

  const accountSlices = useMemo<AccountSlice[]>(() => {
    if (!balances?.length) return [];
    return balances
      .map((b, idx) => {
        const val = Math.max(Number(b.balance_debit), Number(b.balance_credit));
        return {
          code: b.code,
          name: b.name,
          value: val,
          color: SLICE_COLORS[idx % SLICE_COLORS.length],
        };
      })
      .filter((s) => s.value > 0);
  }, [balances]);

  const rangeLabel =
    fromDate || toDate
      ? `${fromDate || "Đầu kỳ"} → ${toDate || "Hiện tại"}`
      : "10 ngày phát sinh gần nhất";

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>F</span>
          <div>
            <b>FMP</b>
            <small>Financial Management</small>
          </div>
        </div>
        <nav aria-label="Điều hướng chính">
          <span className={styles.navLabel}>KHÔNG GIAN LÀM VIỆC</span>
          <button
            type="button"
            className={view === "overview" ? styles.navActive : styles.navPending}
            onClick={() => setView("overview")}
          >
            ◈ &nbsp; Tổng quan &amp; Biểu đồ
          </button>
          <Link className={styles.navPending} href="/documents">
            ▤ &nbsp; Chứng từ
            {kpis.pendingCount !== null && kpis.pendingCount > 0 && <em>{kpis.pendingCount} chờ</em>}
          </Link>
          <button
            type="button"
            className={view === "ledger" ? styles.navActive : styles.navPending}
            onClick={() => setView("ledger")}
          >
            ▦ &nbsp; Sổ cái &amp; Báo cáo
          </button>
        <Link className={styles.navPending} href="/profile">Hồ sơ cá nhân</Link></nav>

        <div className={styles.sidebarMeta}>
          <div>
            <span>API</span>
            <strong>{api}</strong>
          </div>
          <div>
            <span>DB</span>
            <strong>{database}</strong>
          </div>
        </div>

        <p className={styles.sidebarFoot}>
          Nền tảng quản trị tài chính nội bộ
          <br />
          Dữ liệu đồng bộ PostgreSQL
        </p>
      </aside>

      <main className={styles.main}>
        <div className={styles.topbar}>
          <span>{view === "overview" ? "Tổng quan / Phân tích tài chính" : "Sổ cái / Bảng cân đối thử"}</span>
          <div className={styles.topbarRight}>
            <span className={styles.badge}>{user ? user.displayName : "Chưa đăng nhập"}</span>
          </div>
        </div>

        <div className={styles.mobileNav}>
          <button
            type="button"
            className={view === "overview" ? styles.mobileNavActive : undefined}
            onClick={() => setView("overview")}
          >
            Tổng quan
          </button>
          <Link href="/documents">Chứng từ</Link>
          <button
            type="button"
            className={view === "ledger" ? styles.mobileNavActive : undefined}
            onClick={() => setView("ledger")}
          >
            Sổ cái
          </button>
        </div>

        <header className={styles.hero}>
          <div>
            <span className={styles.kicker}>FINANCIAL MANAGEMENT PLATFORM</span>
            <h1>{view === "overview" ? "Bảng điều hành tài chính" : "Sổ cái & Bảng cân đối"}</h1>
            <p>
              {view === "overview"
                ? user?.role === "maker"
                  ? "Không gian nhân viên lập phiếu · Lập phiếu chi, theo dõi nháp và xử lý phiếu bị từ chối."
                  : user?.role === "checker"
                    ? "Không gian người kiểm soát tài chính · Giám sát ngân quỹ, duyệt chứng từ và khóa kỳ."
                    : "Theo dõi số dư tài khoản và dòng tiền theo thời gian thực."
                : "Tra cứu bút toán chi tiết, lọc theo tài khoản và xuất dữ liệu báo cáo CSV."}
            </p>
          </div>
          <span className={styles.heroIcon} aria-hidden="true">
            ▣
          </span>
        </header>

        {user && (
          <section className={styles.filterCard} aria-label="Bộ lọc thời gian và chi nhánh">
            <label>
              Từ ngày
              <input type="date" value={fromDate} onChange={(e) => {setLedgerPage(1);setFromDate(e.target.value)}} />
            </label>
            <label>
              Đến ngày
              <input type="date" value={toDate} onChange={(e) => {setLedgerPage(1);setToDate(e.target.value)}} />
            </label>
            <label>
              Chi nhánh
              <select
                value={branchFilter}
                disabled={Boolean(user.branchId)}
                onChange={(e) => {setLedgerPage(1);setBranchFilter(e.target.value)}}
              >
                <option value="">
                  {user.branchId ? "Chi nhánh được phân công" : "Tất cả chi nhánh"}
                </option>
                {(data?.branches ?? []).map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </label>
            {(fromDate || toDate || branchFilter) && (
              <button
                type="button"
                className={styles.exportBtn}
                onClick={() => {
                  setLedgerPage(1);
                  setLedgerQuery("");
                  setAppliedQuery("");
                  setFromDate("");
                  setToDate("");
                  setBranchFilter("");
                }}
              >
                Xóa bộ lọc
              </button>
            )}
          </section>
        )}

        {view === "overview" && (
          <section className={styles.statusGrid} aria-label="Chỉ số tài chính chính">
            <article className={`${styles.statusCard} ${styles.kpiTeal}`}>
              <span>QUỸ TIỀN MẶT &amp; NGÂN HÀNG</span>
              <strong>{balances ? `${money(kpis.cashTotal)} ₫` : "—"}</strong>
              <small>Số dư TK 111 + TK 112 (PostgreSQL)</small>
            </article>
            <article className={`${styles.statusCard} ${styles.kpiBlue}`}>
              <span>DOANH THU DỊCH VỤ</span>
              <strong>{balances ? `${money(kpis.revenue)} ₫` : "—"}</strong>
              <small>Tổng phát sinh Có TK 511</small>
            </article>
            <article className={`${styles.statusCard} ${styles.kpiAmber}`}>
              <span>CHI PHÍ VẬN HÀNH</span>
              <strong>{balances ? `${money(kpis.expense)} ₫` : "—"}</strong>
              <small>Tổng phát sinh Nợ TK 6427</small>
            </article>
            <Link href={`/documents?${new URLSearchParams({state:"pending",from:fromDate,to:toDate,branchId:branchFilter})}`} className={`${styles.statusCard} ${styles.clickableCard}`}>
              <span>CHỜ DUYỆT</span>
              <strong>{kpis.pendingCount !== null ? kpis.pendingCount.toLocaleString("vi-VN") : "Mở danh sách →"}</strong>
              <small>Bấm để mở danh sách phiếu chờ duyệt</small>
            </Link>
          </section>
        )}

        <section className={styles.authPanel} aria-label="Phiên đăng nhập">
          {user ? (
            <div className={styles.authRow}>
              <div>
                <b>Đã đăng nhập: {user.displayName}</b>
                <p>
                  Vai trò: {user.role} · Phạm vi: {user.branchId ? "Chi nhánh được phân công" : "Toàn công ty"}
                </p>
              </div>
              <button type="button" onClick={() => void logout()}>
                Đăng xuất
              </button>
            </div>
          ) : authLoading ? (
            <p>Đang kiểm tra phiên đăng nhập…</p>
          ) : (
            <form onSubmit={(event) => void login(event)} className={styles.loginForm}>
              <div>
                <h2>Đăng nhập nội bộ</h2>
                <p>Nhập tài khoản được cấp để xem dữ liệu tài chính và biểu đồ.</p>
              </div>
              <label>
                Tên đăng nhập
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Mật khẩu
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
              <button type="submit">Đăng nhập</button>
              {loginError && (
                <p role="alert" className={styles.error}>
                  {loginError}
                </p>
              )}
            </form>
          )}
        </section>

        {view === "overview" ? (
          <>
            {user && (
              <div className={styles.chartsGrid}>
                <section className={styles.panel}>
                  <div className={styles.panelHead}>
                    <h2>Doanh thu và chi phí theo tháng</h2>
                    <span>{stats ? "Tổng hợp từ sổ cái" : "Chưa tải được số liệu"}</span>
                  </div>
                  <details><summary>Số liệu biểu đồ theo tháng (VND)</summary><table><thead><tr><th>Tháng</th><th>Doanh thu</th><th>Chi phí</th></tr></thead><tbody>{cashflowData.map(r=><tr key={r.label}><td>{r.label}</td><td>{r.income.toLocaleString("vi-VN")}</td><td>{r.expense.toLocaleString("vi-VN")}</td></tr>)}</tbody></table></details><CashflowChart data={cashflowData} rangeLabel={rangeLabel} />
                </section>

                <section className={styles.panel}>
                  <div className={styles.panelHead}>
                    <h2>Cơ cấu số dư tài khoản</h2>
                    <span>Tỷ trọng theo số dư cuối kỳ (VND)</span>
                  </div>
                  <details><summary>Số liệu theo tài khoản (VND)</summary>{accountSlices.map(r=><p key={r.code}>{r.code} · {r.name} · {r.value.toLocaleString("vi-VN")}</p>)}</details><AccountDonutChart slices={accountSlices} />
                </section>
              </div>
            )}

            <div className={styles.contentGrid}>
              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <h2>Chi nhánh</h2>
                  <span>Dữ liệu từ PostgreSQL</span>
                </div>
                {data?.branches.length ? (
                  <ul className={styles.rows}>
                    {data.branches.map((b) => (
                      <li key={b.code}>
                        <span className={styles.initial}>{b.code.slice(0, 1)}</span>
                        <span>
                          <b>{b.name}</b>
                          <small>Mã {b.code}</small>
                        </span>
                        <span className={styles.pill}>{b.is_active ? "Hoạt động" : "Ngừng"}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.empty}>Chưa có dữ liệu chi nhánh.</p>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHead}>
                  <h2>Kỳ kế toán</h2>
                  <span>Dữ liệu từ PostgreSQL</span>
                </div>
                {data?.periods.length ? (
                  <ul className={styles.rows}>
                    {data.periods.map((p) => (
                      <li key={`${p.start_date}-${p.end_date}`}>
                        <span className={styles.initial}>◷</span>
                        <span>
                          <b>
                            {p.start_date} → {p.end_date}
                          </b>
                          <small>Trạng thái kỳ</small>
                        </span>
                        <span className={styles.pill}>{p.status === "open" ? "Đang mở" : "Đã khóa"}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.empty}>Chưa có dữ liệu kỳ kế toán.</p>
                )}
              </section>
            </div>
          </>
        ) : (
          <div className={styles.reports}>
            {reportError && (
              <p role="status" className={styles.error}>
                {reportError}
              </p>
            )}
            {!user && <p>Đăng nhập để đọc sổ cái.</p>}
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <div>
                  <h2>Bảng cân đối thử</h2>
                  <p>
                    Phát sinh: {fromDate || "đầu dữ liệu"} đến {toDate || "hết dữ liệu"}. Số dư lũy kế đến {toDate || "hết dữ liệu"}.
                  </p>
                </div>
                <div className={styles.panelActions}>
                  <span>VND · số dư tính từ journal</span>
                  {balances && balances.length > 0 && (
                    <button
                      type="button"
                      className={styles.exportBtn}
                      onClick={() =>
                        downloadCsv(
                          "bang-can-doi-thu.csv",
                          ["Tài khoản", "Tên tài khoản", "Phát sinh Nợ trong kỳ", "Phát sinh Có trong kỳ", "Dư Nợ lũy kế", "Dư Có lũy kế"],
                          balances.map((a) => [a.code, a.name, a.total_debit, a.total_credit, a.balance_debit, a.balance_credit]),
                        )
                      }
                    >
                      Xuất CSV trang này
                    </button>
                  )}
                </div>
              </div>
              {balances && (
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Tài khoản</th>
                        <th>Tên</th>
                        <th>Phát sinh Nợ trong kỳ</th>
                        <th>Phát sinh Có trong kỳ</th>
                        <th>Dư Nợ lũy kế</th>
                        <th>Dư Có lũy kế</th>
                      </tr>
                    </thead>
                    <tbody>
                      {balances.map((a) => (
                        <tr key={a.code}>
                          <td>{a.code}</td>
                          <td>{a.name}</td>
                          <td>{money(a.total_debit)}</td>
                          <td>{money(a.total_credit)}</td>
                          <td>{money(a.balance_debit)}</td>
                          <td>{money(a.balance_credit)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th colSpan={2}>Tổng</th>
                        <th>
                          {money(balances.reduce((sum, a) => sum + BigInt(a.total_debit), BigInt(0)).toString())}
                        </th>
                        <th>
                          {money(balances.reduce((sum, a) => sum + BigInt(a.total_credit), BigInt(0)).toString())}
                        </th>
                        <th>
                          {money(
                            balances.reduce((sum, a) => sum + BigInt(a.balance_debit), BigInt(0)).toString(),
                          )}
                        </th>
                        <th>
                          {money(
                            balances.reduce((sum, a) => sum + BigInt(a.balance_credit), BigInt(0)).toString(),
                          )}
                        </th>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              {balances?.length === 0 && <p className={styles.empty}>Chưa có tài khoản hoặc bút toán.</p>}
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h2>Nhật ký ghi sổ</h2>
                <div className={styles.panelActions}>
                  <form onSubmit={(event) => { event.preventDefault(); setLedgerPage(1); setAppliedQuery(ledgerQuery.trim()); }}>
                  <input
                    aria-label="Tìm trong toàn bộ sổ cái"
                    type="search"
                    className={styles.tableSearch}
                    placeholder="Tìm ngày, mã phiếu, TK, diễn giải..."
                    value={ledgerQuery}
                    onChange={(e) => setLedgerQuery(e.target.value)}
                  />
                  <button className={styles.exportBtn} type="submit">Tìm</button>
                  </form>
                  {filteredLines && filteredLines.length > 0 && (
                    <button
                      type="button"
                      className={styles.exportBtn}
                      onClick={() =>
                        downloadCsv(
                          "nhat-ky-ghi-so.csv",
                          ["Ngày", "Nguồn", "Mã nguồn", "Chi nhánh", "TK", "Diễn giải", "Nợ", "Có"],
                          filteredLines.map((l) => [
                            l.entry_date,
                            l.source_type,
                            l.source_key,
                            l.branch_code,
                            l.account_code,
                            l.description,
                            l.debit,
                            l.credit,
                          ]),
                        )
                      }
                    >
                      Xuất CSV trang này
                    </button>
                  )}
                </div>
              </div>
              {filteredLines && (
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Ngày</th>
                        <th>Nguồn</th>
                        <th>Chi nhánh</th>
                        <th>TK</th>
                        <th>Diễn giải</th>
                        <th>Nợ (VND)</th>
                        <th>Có (VND)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLines.map((line, index) => (
                        <tr key={`${line.id}-${line.account_code}-${index}`}>
                          <td>{line.entry_date}</td>
                          <td>
                            {line.source_type === "document" ? (
                              <Link href={`/documents/${line.source_key}`} className={styles.inlineLink}>
                                Phiếu #{line.source_key}
                              </Link>
                            ) : (
                              `${line.source_type}: ${line.source_key}`
                            )}
                          </td>
                          <td>{line.branch_code}</td>
                          <td>{line.account_code}</td>
                          <td>{line.description}</td>
                          <td>{money(line.debit)}</td>
                          <td>{money(line.credit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {filteredLines?.length === 0 && <p className={styles.empty}>Không có bút toán phù hợp.</p>}
              {ledgerPagination && (
                <PaginationBar
                  pagination={ledgerPagination}
                  onPageChange={(next) => setLedgerPage(next)}
                />
              )}
            </section>
          </div>
        )}
        <p className={styles.disclaimer}>
          FMP · Hệ thống quản lý tài chính doanh nghiệp. Số liệu đồng bộ trực tiếp từ sổ cái PostgreSQL.
        </p>
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div style={{ padding: 32 }}>Đang tải bảng điều hành…</div>}>
      <DashboardContent />
    </Suspense>
  );
}
