"use client";

import { useState } from "react";
import styles from "../page.module.css";

export type CashflowPoint = {
  label: string;
  income: number;
  expense: number;
  net: number;
};

export type AccountSlice = {
  code: string;
  name: string;
  value: number;
  color: string;
};

const formatVnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(Math.round(n))} ₫`;
const formatCompact = (n: number) => {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}K`;
  return `${sign}${Math.round(abs)}`;
};

export function CashflowChart({
  data,
  rangeLabel,
}: {
  data: CashflowPoint[];
  rangeLabel: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (data.length === 0) {
    return <p className={styles.empty}>Chưa có phát sinh thu chi trong khoảng thời gian đã chọn.</p>;
  }

  const width = 640;
  const height = 260;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxPos = Math.max(1, ...data.flatMap((d) => [d.income, d.expense, d.net > 0 ? d.net : 0]));
  const minNeg = Math.min(0, ...data.flatMap((d) => [d.net,d.income,d.expense]));
  const span = maxPos - minNeg || 1;
  const zeroY = padT + (maxPos / span) * innerH;

  const step = innerW / data.length;
  const barW = Math.min(18, Math.max(6, step * 0.22));
  const ticks = [maxPos, maxPos / 2, 0, ...(minNeg < 0 ? [minNeg] : [])];

  const active = hovered !== null ? data[hovered] : null;

  return (
    <div className={styles.chartWrap}>
      <div className={styles.chartLegendRow}>
        <div className={styles.legendGroup}>
          <span className={styles.legendItem}>
            <i style={{ background: "#0ea5a4" }} /> Doanh thu (511)
          </span>
          <span className={styles.legendItem}>
            <i style={{ background: "#f97316" }} /> Chi phí (6427)
          </span>
          <span className={styles.legendItem}>
            <i style={{ background: "#2563eb" }} /> Ròng (Thu − Chi)
          </span>
        </div>
        <span style={{ fontSize: 11, color: "#647b90" }}>Đơn vị: VND · {rangeLabel}</span>
      </div>

      <div className={styles.chartTooltipInline}>
        {active ? (
          <>
            <strong>{active.label}</strong> · Thu: {formatVnd(active.income)} · Chi:{" "}
            {formatVnd(active.expense)} · Ròng:{" "}
            <strong style={{ color: active.net < 0 ? "#b42318" : "#067647" }}>
              {formatVnd(active.net)}
            </strong>
          </>
        ) : (
          "Di chuột vào từng kỳ để xem chi tiết Thu / Chi / Ròng (VND)"
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={styles.chartSvg}
        role="img"
        aria-label={`Biểu đồ dòng tiền Thu, Chi và Dòng tiền ròng (VND) - ${rangeLabel}`}
      >
        {ticks.map((val, i) => {
          const y = padT + ((maxPos - val) / span) * innerH;
          const isZero = val === 0;
          return (
            <g key={`${val}-${i}`}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke={isZero ? "#94a3b8" : "#e6eef4"}
                strokeWidth={isZero ? 1.2 : 1}
                strokeDasharray={isZero ? undefined : "3 3"}
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#647b90">
                {formatCompact(val)}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const cx = padL + step * idx + step / 2;
          const incH = (d.income / span) * innerH;
          const expH = (d.expense / span) * innerH;
          const netH = (Math.abs(d.net) / span) * innerH;
          const netY = d.net >= 0 ? zeroY - netH : zeroY;
          const isHover = hovered === idx;

          return (
            <g
              key={d.label}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={cx - step / 2}
                y={padT}
                width={step}
                height={innerH}
                fill={isHover ? "rgba(8, 124, 131, 0.06)" : "transparent"}
                rx="6"
              />
              <rect
                x={cx - barW * 1.6}
                y={zeroY - Math.max(0,incH)}
                width={barW}
                height={Math.max(Math.abs(incH), d.income !== 0 ? 2 : 0)}
                rx="3"
                fill="#0ea5a4"
                opacity={hovered === null || isHover ? 1 : 0.45}
              />
              <rect
                x={cx - barW * 0.5}
                y={zeroY - Math.max(0,expH)}
                width={barW}
                height={Math.max(Math.abs(expH), d.expense !== 0 ? 2 : 0)}
                rx="3"
                fill="#f97316"
                opacity={hovered === null || isHover ? 1 : 0.45}
              />
              <rect
                x={cx + barW * 0.6}
                y={netY}
                width={barW}
                height={Math.max(netH, d.net !== 0 ? 2 : 0)}
                rx="3"
                fill={d.net < 0 ? "#dc2626" : "#2563eb"}
                opacity={hovered === null || isHover ? 1 : 0.45}
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isHover ? "700" : "500"}
                fill={isHover ? "#10263e" : "#647b90"}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function AccountDonutChart({ slices }: { slices: AccountSlice[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return <p className={styles.empty}>Chưa có số dư tài khoản để hiển thị.</p>;
  }

  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const r = 68;
  const strokeW = 24;
  const circ = 2 * Math.PI * r;

  const segments = slices.reduce<Array<AccountSlice & { dash: number; offset: number }>>((acc, s) => {
    const prevDash = acc.reduce((sum, item) => sum + item.dash, 0);
    const dash = (s.value / total) * circ;
    acc.push({ ...s, dash, offset: -prevDash });
    return acc;
  }, []);

  const active = hovered !== null ? slices[hovered] : null;

  return (
    <div className={styles.donutLayout}>
      <div className={styles.donutWrap}>
        <svg viewBox={`0 0 ${size} ${size}`} className={styles.donutSvg} role="img" aria-label="Cơ cấu số dư tài khoản (VND)">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#eef3f7" strokeWidth={strokeW} />
          {segments.map((seg, idx) => {
            const isHover = hovered === idx;
            return (
              <circle
                key={seg.code}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHover ? strokeW + 4 : strokeW}
                strokeDasharray={`${seg.dash} ${circ - seg.dash}`}
                strokeDashoffset={seg.offset}
                transform={`rotate(-90 ${cx} ${cy})`}
                opacity={hovered === null || isHover ? 1 : 0.4}
                style={{ cursor: "pointer", transition: "opacity 0.15s ease, stroke-width 0.15s ease" }}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>
        <div className={styles.donutCenter}>
          <span>{active ? `TK ${active.code}` : "Tổng số dư (VND)"}</span>
          <strong>{formatCompact(active ? active.value : total)}</strong>
        </div>
      </div>

      <ul className={styles.donutLegend}>
        {slices.map((s, idx) => {
          const pct = ((s.value / total) * 100).toFixed(1);
          return (
            <li
              key={s.code}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className={hovered === idx ? styles.donutLegendActive : undefined}
            >
              <span className={styles.donutDot} style={{ background: s.color }} />
              <span className={styles.donutName}>
                <b>TK {s.code}</b> · {s.name}
              </span>
              <span className={styles.donutVal}>
                {pct}% · {formatCompact(s.value)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
