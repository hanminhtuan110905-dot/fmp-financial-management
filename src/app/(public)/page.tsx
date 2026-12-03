import Link from "next/link";

export default function Home() {
  return (
    <>
      <section className="hero-split">
        <div className="hero-copy">
          <span className="hero-badge">Financial Management Platform</span>
          <h1>Quản lý tài chính doanh nghiệp tập trung</h1>
          <p>
            FMP giúp các chi nhánh lập phiếu thu chi, kiểm soát từng lần duyệt độc lập và tra cứu
            sổ cái kế toán minh bạch trong cùng một hệ thống.
          </p>
          <div className="hero-actions">
            <Link href="/login" className="action">
              Đăng nhập hệ thống →
            </Link>
            <Link href="/contact" className="action-secondary">
              Liên hệ tư vấn
            </Link>
          </div>
        </div>

        <div className="hero-preview" aria-hidden="true">
          <div className="preview-head">
            <span className="preview-dot" />
            <span className="preview-dot" />
            <span className="preview-dot" />
            <small>FMP Executive Overview</small>
          </div>
          <div className="preview-kpis">
            <div>
              <span>NGÂN QUỸ &amp; TIỀN GỬI</span>
              <strong>TK 111 · TK 112</strong>
            </div>
            <div>
              <span>DOANH THU &amp; CHI PHÍ</span>
              <strong>TK 511 · TK 6427</strong>
            </div>
          </div>
          <div className="preview-bars">
            <div style={{ height: "54%" }} />
            <div style={{ height: "78%" }} />
            <div style={{ height: "62%" }} />
            <div style={{ height: "92%" }} />
            <div style={{ height: "74%" }} />
            <div style={{ height: "88%" }} />
          </div>
          <div className="preview-foot">
            <span>✓ Sổ cái cân đối Nợ / Có</span>
            <span>● Maker → Checker</span>
          </div>
        </div>
      </section>

      <section className="feature-grid" aria-label="Tính năng nổi bật">
        <div className="feature-card">
          <h3>Thu chi theo chi nhánh</h3>
          <p>
            Ghi nhận chứng từ nhanh chóng, phân quyền rõ ràng giữa nhân viên lập phiếu và quản lý
            duyệt độc lập.
          </p>
        </div>
        <div className="feature-card">
          <h3>Sổ kế toán &amp; Đối soát</h3>
          <p>
            Theo dõi bảng cân đối thử, nhật ký ghi sổ theo thời gian thực và xuất báo cáo CSV chỉ
            với một chạm.
          </p>
        </div>
        <div className="feature-card">
          <h3>Kiểm toán &amp; Bảo mật</h3>
          <p>
            Lưu vết toàn bộ thao tác quan trọng, giữ tiền ngân quỹ khi duyệt chi và quản lý tài
            khoản tập trung.
          </p>
        </div>
      </section>
    </>
  );
}
