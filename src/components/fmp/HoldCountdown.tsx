"use client";

import { useEffect, useRef, useState } from "react";

export function HoldCountdown({
  holdUntil,
  onExpired,
}: {
  holdUntil: string | null;
  onExpired?: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const expiredNotified = useRef(false);

  useEffect(() => {
    expiredNotified.current = false;
    if (!holdUntil) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [holdUntil]);

  const targetMs = holdUntil ? new Date(holdUntil).getTime() : 0;
  const remainingSec = holdUntil ? Math.floor((targetMs - now) / 1000) : 0;

  useEffect(() => {
    if (holdUntil && remainingSec <= 0 && !expiredNotified.current) {
      expiredNotified.current = true;
      onExpired?.();
    }
  }, [holdUntil, remainingSec, onExpired]);

  if (!holdUntil) return null;

  if (remainingSec <= 0) {
    return (
      <span className="pill pill-danger" role="status">
        Khoản giữ đã hết hạn — đang đồng bộ lại…
      </span>
    );
  }

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return (
    <span className="pill pill-brand" title={`Hết hạn lúc ${new Date(holdUntil).toLocaleTimeString("vi-VN")}`}>
      Giữ tiền còn {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
    </span>
  );
}
