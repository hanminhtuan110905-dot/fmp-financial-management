import Link from "next/link";
import "./public.css";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site">
      <header>
        <Link className="wordmark" href="/">
          <span className="wordmark-mark">F</span>
          <span>FMP</span>
        </Link>
        <nav aria-label="Điều hướng công khai">
          <Link href="/about">Giới thiệu</Link>
          <Link href="/contact">Liên hệ</Link>
          <Link className="action" href="/login">
            Đăng nhập
          </Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer>
        <span>FMP · Financial Management Platform</span>
        <span>Quản lý tài chính &amp; Kế toán doanh nghiệp</span>
      </footer>
    </div>
  );
}
