"use client";

import { STATE_META } from "./types";

const TONE_CLASS: Record<string, string> = {
  neutral: "pill",
  warn: "pill pill-warn",
  ok: "pill pill-ok",
  danger: "pill pill-danger",
};

export function StatusBadge({ state, holdActive }: { state: string; holdActive?: boolean }) {
  const meta = STATE_META[state] ?? { label: state, tone: "neutral" };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      <span className={TONE_CLASS[meta.tone] ?? "pill"}>{meta.label}</span>
      {state === "pending" && holdActive && (
        <span className="pill pill-brand">Đang giữ tiền</span>
      )}
    </span>
  );
}
