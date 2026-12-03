"use client";
import { useActionState } from "react";
import { sendContact } from "./action";

export default function Contact() {
  const [result, submit, pending] = useActionState(sendContact, "");
  return (
    <div className="auth-card" style={{ maxWidth: "540px" }}>
      <span className="hero-badge">Hỗ trợ &amp; Tư vấn</span>
      <h1>Liên hệ FMP</h1>
      <p>Gửi câu hỏi về hệ thống hoặc các chi nhánh Hà Nội và TP. Hồ Chí Minh.</p>
      {result === "ok" ? (
        <p role="status" className="status-ok">
          FMP đã nhận được liên hệ của bạn. Chúng tôi sẽ phản hồi sớm nhất.
        </p>
      ) : (
        <form action={submit}>
          <label>
            Họ tên
            <input name="name" maxLength={120} autoComplete="name" placeholder="Nguyễn Văn A" required />
          </label>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" maxLength={254} placeholder="name@company.vn" required />
          </label>
          <label>
            Nội dung
            <textarea name="message" rows={5} maxLength={2000} placeholder="Nhập nội dung cần hỗ trợ..." required />
          </label>
          {result && <p role="alert">{result}</p>}
          <button disabled={pending}>{pending ? "Đang gửi…" : "Gửi liên hệ"}</button>
        </form>
      )}
    </div>
  );
}
