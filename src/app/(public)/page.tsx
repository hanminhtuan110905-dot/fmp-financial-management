import Link from "next/link";

const steps = [
  ["01", "Lập và gửi phiếu", "Người lập ghi nội dung, số tiền và gửi chứng từ vào quy trình duyệt."],
  ["02", "Kiểm tra độc lập", "Người duyệt xem thông tin, số dư khả dụng và quyết định duyệt hoặc từ chối."],
  ["03", "Ghi sổ và tra cứu", "Phiếu được duyệt tạo bút toán; sổ cái và lịch sử xử lý luôn có thể tra cứu."],
];

export default function Home() {
  return (
    <>
      <section className="fmp-landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow">FMP · QUẢN LÝ TÀI CHÍNH DOANH NGHIỆP</p>
          <h1>Kiểm soát dòng tiền.<br />Rõ từng quyết định.</h1>
          <p className="landing-lead">Từ lập phiếu, duyệt độc lập đến ghi sổ — mọi khoản thu chi đều có thể tra cứu trong một quy trình rõ ràng.</p>
          <div className="hero-actions">
            <a className="action" href="#quy-trinh">Khám phá FMP</a>
            <Link className="action-secondary" href="/about">Tìm hiểu thêm</Link>
          </div>
          <span className="landing-note">Bản giới thiệu hệ thống quản lý tài chính nội bộ</span>
        </div>
        <div className="landing-product" aria-label="Minh họa giao diện FMP">
          <div className="product-window">
            <div className="product-sidebar"><strong>FMP</strong><span className="product-current">Tổng quan</span><span>Chứng từ</span><span>Sổ cái</span><span>Báo cáo</span></div>
            <div className="product-main">
              <div className="product-heading"><strong>Tổng quan tài chính</strong><small>Minh họa giao diện</small></div>
              <div className="product-stats">
                <div><small>Chứng từ</small><strong>Danh sách phiếu</strong></div>
                <div><small>Quy trình</small><strong>Lập → Duyệt</strong></div>
                <div><small>Sổ cái</small><strong>Tra cứu bút toán</strong></div>
              </div>
              <div className="product-table">
                <div className="product-table-head"><span>Mã phiếu</span><span>Chi nhánh</span><span>Trạng thái</span></div>
                <div><span>HN-PC-2026-010003</span><span>Hà Nội</span><span>Chờ duyệt</span></div>
                <div><span>HN-PT-2026-010002</span><span>Hà Nội</span><span>Đã ghi sổ</span></div>
                <div><span>HN-PC-2026-010001</span><span>Hà Nội</span><span>Đã ghi sổ</span></div>
              </div>
            </div>
          </div>
          <div className="product-slip"><small>CHỨNG TỪ CẦN DUYỆT</small><strong>Phiếu chi · Hà Nội</strong><span>Người lập gửi phiếu → Người duyệt kiểm tra → Ghi sổ</span></div>
        </div>
      </section>

      <section className="landing-benefits" aria-label="Điểm nổi bật">
        <div><strong>Phân quyền rõ ràng</strong><p>Vai trò lập phiếu và duyệt phiếu được tách biệt.</p></div>
        <div><strong>Kiểm soát trước khi chi</strong><p>Kiểm tra nguồn tiền trước khi ghi nhận khoản chi.</p></div>
        <div><strong>Sổ cái minh bạch</strong><p>Theo dõi bút toán và lịch sử xử lý theo chi nhánh.</p></div>
      </section>

      <section className="landing-process" id="quy-trinh">
        <div className="process-visual" aria-hidden="true">
          <div className="process-screen">
            <div className="process-screen-title"><strong>Chứng từ</strong><span>FMP</span></div>
            <div className="process-screen-tabs">Tất cả <span>Chờ duyệt</span> Đã ghi sổ</div>
            <div className="process-screen-row"><span>HN-PC-2026-010003</span><b>Chi dịch vụ</b><em>Chờ duyệt</em></div>
            <div className="process-screen-row"><span>HN-PT-2026-010002</span><b>Phiếu thu</b><em>Đã ghi sổ</em></div>
            <div className="process-screen-row"><span>HN-PC-2026-010001</span><b>Phiếu chi</b><em>Đã ghi sổ</em></div>
          </div>
        </div>
        <div className="process-copy">
          <p className="landing-eyebrow">TỪ ĐỀ NGHỊ ĐẾN GHI SỔ</p>
          <h2>Một quy trình.<br />Mọi khoản chi.</h2>
          <ol>{steps.map(([number, title, description]) => (
            <li key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></li>
          ))}</ol>
        </div>
      </section>

      <section className="landing-closing">
        <div>
          <p className="landing-eyebrow">BÁO CÁO &amp; SỔ CÁI</p>
          <h2>Số liệu nằm trong tầm mắt.</h2>
          <p>Tra cứu theo thời gian và chi nhánh, xem phát sinh trong kỳ và số dư lũy kế từ sổ cái.</p>
          <Link className="action" href="/login">Đăng nhập hệ thống</Link>
        </div>
        <div className="closing-sheet" aria-hidden="true">
          <strong>Bảng cân đối thử</strong>
          <div><span>Tài khoản</span><span>Phát sinh Nợ</span><span>Phát sinh Có</span></div>
          <div><span>111 · Tiền mặt</span><span>—</span><span>—</span></div>
          <div><span>112 · Tiền gửi</span><span>—</span><span>—</span></div>
          <div><span>511 · Doanh thu</span><span>—</span><span>—</span></div>
        </div>
      </section>
    </>
  );
}
