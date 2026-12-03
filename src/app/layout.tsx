import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "FMP | Financial Management Platform",
  description: "Nền tảng quản lý tài chính doanh nghiệp",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body style={{ fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
