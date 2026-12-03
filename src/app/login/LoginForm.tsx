"use client";
import { useState } from "react";
export default function LoginForm() {
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth/login", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if (r.ok) { window.location.replace("/login"); return; }
      setError(r.status === 401 ? "Sai thông tin đăng nhập hoặc tài khoản bị khóa." : "Chưa đăng nhập được. Hãy thử lại.");
    } catch { setError("Không kết nối được máy chủ."); }
    setBusy(false);
  }
  return <form onSubmit={submit}><label>Tên đăng nhập<input name="username" autoComplete="username" required /></label>
    <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
    {error && <p role="alert">{error}</p>}<button disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button></form>;
}
