import Link from "next/link";

export default function About() {
  return (
    <>
      <span className="hero-badge">Về chúng tôi</span>
      <h1>Giới thiệu FMP</h1>
      <p>
        FMP là nền tảng quản lý tài chính doanh nghiệp theo mô hình chi nhánh. Nhân viên lập chứng từ
        theo chi nhánh phụ trách, người kiểm soát duyệt độc lập và kế toán tra cứu sổ cái minh bạch.
      </p>

      <h2>Chi nhánh hoạt động</h2>
      <div className="offices">
        <div className="office-card">
          <h3>Chi nhánh Hà Nội</h3>
          <p>Trụ sở điều hành miền Bắc · Tiếp nhận và đối soát chứng từ khu vực phía Bắc.</p>
        </div>
        <div className="office-card">
          <h3>Chi nhánh TP. Hồ Chí Minh</h3>
          <p>Trung tâm vận hành miền Nam · Quản lý thu chi và ngân quỹ khu vực phía Nam.</p>
        </div>
      </div>

      <div className="hero-actions">
        <Link href="/contact" className="action">
          Gửi liên hệ →
        </Link>
      </div>
    </>
  );
}
