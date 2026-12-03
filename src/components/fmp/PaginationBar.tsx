"use client";

import type { PaginationInfo } from "./types";

export function PaginationBar({
  pagination,
  onPageChange,
  disabled,
}: {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  const { page, totalPages, total, pageSize } = pagination;
  if (total <= 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        marginTop: 16,
        paddingTop: 14,
        borderTop: "1px solid var(--border, #dce5ec)",
        fontSize: 13,
        color: "var(--ink-muted, #5a7184)",
      }}
    >
      <span>
        Hiển thị {start}–{end} / {total.toLocaleString("vi-VN")} bản ghi (Trang {page}/{Math.max(1, totalPages)})
      </span>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          ← Trang trước
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Trang sau →
        </button>
      </div>
    </div>
  );
}
