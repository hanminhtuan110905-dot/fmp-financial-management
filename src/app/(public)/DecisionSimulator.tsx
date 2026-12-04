"use client";

import { useState } from "react";
import styles from "./DecisionSimulator.module.css";

// Figures below describe one fictional branch. No live account data is read or changed.
const baseline = [120, 65, 110]; // Millions of VND at today, +7 days, +14 days.
const dates = ["Hôm nay", "+7 ngày", "+14 ngày"];
const money = (millions: number) => `${new Intl.NumberFormat("vi-VN").format(millions)} triệu ₫`;
const chartY = (value: number) => Math.max(24, Math.min(172, 154 - value * 1.05));

export default function DecisionSimulator() {
  const [amount, setAmount] = useState(80);
  const [day, setDay] = useState(0);
  const [simulated, setSimulated] = useState(false);

  const projected = baseline.map((balance, index) => balance - (index >= day ? amount : 0));
  const low = Math.min(...projected);
  const budgetLeft = 100 - amount;
  const similarVoucher = amount === 80 && day === 0;
  const problems = [low < 0, budgetLeft < 0, similarVoucher].filter(Boolean).length;
  const color = problems ? "warning" : "clear";
  const line = (values: number[]) => values.map((value, index) => `${48 + index * 186},${chartY(value)}`).join(" ");

  function editAmount(value: number) {
    setAmount(value);
    setSimulated(true);
  }

  function editDay(value: number) {
    setDay(value);
    setSimulated(true);
  }

  return (
    <section className={styles.shell} id="thu-duyet" aria-label="Thử tác động của khoản chi giả lập">
      <div className={styles.topline}>
        <span className={styles.live}><i aria-hidden="true" /> PHÒNG ĐIỀU HÀNH / BẢN THỬ</span>
        <span>CHI NHÁNH HÀ NỘI</span>
      </div>

      <div className={styles.intro}>
        <div>
          <span className={styles.kicker}>01 / QUYẾT ĐỊNH</span>
          <h2>Chi dịch vụ vận hành</h2>
          <p>Chỉnh khoản chi, xem dòng tiền thay đổi</p>
        </div>
        <div className={styles.ticket} aria-hidden="true">HN–PC<br /><strong>0082</strong></div>
      </div>

      <div className={styles.controls}>
        <label className={styles.amountLabel} htmlFor="trial-amount">
          <span>Số tiền đề nghị</span><strong>{money(amount)}</strong>
        </label>
        <input
          id="trial-amount"
          type="range"
          min="10"
          max="120"
          step="5"
          value={amount}
          onChange={(event) => editAmount(Number(event.target.value))}
          className={styles.range}
          style={{ "--progress": `${((amount - 10) / 110) * 100}%` } as React.CSSProperties}
        />
        <div className={styles.rangeEnds}><span>10 triệu</span><span>120 triệu</span></div>
        <div className={styles.dateLabel}>Ngày dự kiến chi</div>
        <div className={styles.dates} role="group" aria-label="Ngày dự kiến chi">
          {dates.map((date, index) => (
            <button key={date} type="button" className={day === index ? styles.selectedDate : styles.date} onClick={() => editDay(index)} aria-pressed={day === index}>
              {date}
            </button>
          ))}
        </div>
        <button type="button" className={styles.simulate} onClick={() => setSimulated(true)}>
          {simulated ? "Xem lại tác động" : "Duyệt thử · xem tác động"}<span aria-hidden="true">↗</span>
        </button>
      </div>

      <div className={styles.output} aria-live="polite">
        <div className={styles.outputTitle}>
          <span>{simulated ? "SAU KHI DUYỆT" : "DÒNG TIỀN DỰ KIẾN"}</span>
          <span className={styles.tag} data-tone={simulated ? color : "neutral"}>
            {simulated ? problems ? `${problems} điểm cần kiểm tra` : "Không thấy cảnh báo trong mẫu" : "Thử một quyết định"}
          </span>
        </div>
        <div className={styles.chart}>
          <svg viewBox="0 0 468 190" preserveAspectRatio="none" role="img" aria-label={simulated ? `Số dư dự kiến: hôm nay ${money(projected[0])}, sau 7 ngày ${money(projected[1])}, sau 14 ngày ${money(projected[2])}` : "Số dư dự kiến trước khi duyệt khoản chi"}>
            <defs>
              <linearGradient id="simulator-line" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#ffa95c" /><stop offset="1" stopColor="#ff668a" /></linearGradient>
              <linearGradient id="simulator-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ff8192" stopOpacity=".28" /><stop offset="1" stopColor="#ff8192" stopOpacity="0" /></linearGradient>
            </defs>
            <line x1="0" x2="468" y1={chartY(0)} y2={chartY(0)} stroke="#928ba5" strokeDasharray="4 5" opacity=".8" />
            <polyline points={line(baseline)} fill="none" stroke="#8c8eaa" strokeWidth="2" strokeDasharray="5 7" />
            {simulated && <>
              <polygon points={`48,185 ${line(projected)} 420,185`} fill="url(#simulator-fill)" />
              <polyline points={line(projected)} fill="none" stroke="url(#simulator-line)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              {projected.map((value, index) => <circle key={index} cx={48 + index * 186} cy={chartY(value)} r="6" fill={value < 0 ? "#ff668a" : "#ffbf79"} stroke="#231a37" strokeWidth="3" />)}
            </>}
          </svg>
          <span className={styles.zero}>0 ₫</span>
          <div className={styles.axis}>{dates.map((date) => <span key={date}>{date}</span>)}</div>
        </div>
        <div className={styles.readout}>
          <div><span>Ngân sách còn lại</span><strong data-negative={simulated && budgetLeft < 0}>{simulated ? money(budgetLeft) : money(100)}</strong></div>
          <div><span>Số dư thấp nhất</span><strong data-negative={simulated && low < 0}>{money(simulated ? low : Math.min(...baseline))}</strong></div>
        </div>
        {simulated && <p className={styles.explanation}>{low < 0 ? `Dòng tiền thiếu ${money(-low)} ở ${dates[projected.indexOf(low)].toLowerCase()}. ` : "Dòng tiền không xuống dưới 0 trong mẫu. "}{budgetLeft < 0 ? `Vượt ngân sách ${money(-budgetLeft)}. ` : ""}{similarVoucher ? "Có 2 phiếu tương tự cần đối chiếu." : ""}</p>}
      </div>
      <p className={styles.disclaimer}>Số liệu giả lập để trải nghiệm giao diện. Chưa kết nối ngân sách và dòng tiền thực; thao tác này không ghi sổ.</p>
    </section>
  );
}
