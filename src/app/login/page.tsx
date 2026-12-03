import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/page-user";
import LoginForm from "./LoginForm";
import "../(public)/public.css";

export default async function Login() {
  const user = await currentUser();
  if (user) redirect(user.managesUsers ? "/admin" : "/workspace");
  return (
    <div className="public-site">
      <main>
        <div className="auth-card">
          <Link href="/" className="back-link">
            ← Trang chủ
          </Link>
          <h1>Đăng nhập nội bộ</h1>
          <p>Sử dụng tài khoản được cấp để truy cập không gian làm việc.</p>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
