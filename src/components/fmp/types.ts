export type DocKind = "receipt" | "expense" | "transfer";
export type DocState = "draft" | "pending" | "posted" | "rejected";
export type UserRole = "maker" | "checker" | "viewer";

export type DocumentRow = {
  dual?: boolean;
  first_checker_id?:string|null;
  has_attachment?: boolean;
  number: string;
  source_account: string;
  funds?: {booked:string;future_delta:string;min_booked:string;held:string;available:string};
  id: string;
  branch_id: string;
  branch_code?: string;
  branch_name?: string;
  maker_id: string;
  maker_name?: string;
  checker_id: string | null;
  checker_name?: string | null;
  kind: DocKind | string;
  amount: string;
  memo: string;
  entry_date: string;
  submitted_at?: string | null;
  state: DocState | string;
  rejection_reason: string | null;
  version: number;
  hold_until: string | null;
  journal_id?: string | null;
  reversal_reason: string | null;
  reversal_journal: string | null;
};

export type PeriodRow = {
  id: string;
  start_date: string;
  end_date: string;
  status: "open" | "locked" | string;
};

export type PaginationInfo = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export const KIND_LABELS: Record<string, string> = {
  receipt: "Thu dịch vụ",
  expense: "Chi dịch vụ",
  transfer: "Chuyển ngân hàng sang quỹ",
};

export const STATE_META: Record<string, { label: string; tone: "neutral" | "warn" | "ok" | "danger" }> = {
  draft: { label: "Nháp", tone: "neutral" },
  pending: { label: "Chờ duyệt", tone: "warn" },
  posted: { label: "Đã ghi sổ", tone: "ok" },
  rejected: { label: "Bị từ chối", tone: "danger" },
};

export function formatVnd(amount: string | number | bigint): string {
  const num = typeof amount === "string" ? BigInt(amount) : amount;
  return `${new Intl.NumberFormat("vi-VN").format(num)} ₫`;
}
