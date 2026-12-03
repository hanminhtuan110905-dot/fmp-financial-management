"use client";
import { useState } from "react";

export default function Logout() {
  const [error, setError] = useState(false);
  async function logout() {
    try {
      if (!(await fetch("/api/auth/logout", { method: "POST" })).ok) throw Error();
      window.location.replace("/login");
    } catch {
      setError(true);
    }
  }
  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={logout}>
        Đăng xuất
      </button>
      {error && <span role="alert"> Hãy thử đăng xuất lại.</span>}
    </>
  );
}
