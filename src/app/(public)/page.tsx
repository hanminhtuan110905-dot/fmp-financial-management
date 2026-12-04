import Link from "next/link";
import DecisionSimulator from "./DecisionSimulator";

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
          <p className="landing-eyebrow">FMP / QUYẾT ĐỊNH CHI TIỀN</p>
          <h1>Hôm nay duyệt<br /><span>Ngày mai ra sao?</span></h1>
          <p className="landing-lead">Một khoản chi có thể hợp lệ hôm nay, nhưng khiến dòng tiền thiếu hụt tuần sau. Thử đổi số tiền và ngày chi để nhìn thấy tác động trước khi quyết định.</p>
          <div className="hero-actions">
            <a className="action" href="#thu-duyet">Thử duyệt một khoản chi <span aria-hidden="true">↗</span></a>
            <a className="action-secondary" href="#quy-trinh">Xem quy trình</a>
          </div>
          <span className="landing-note">Một tình huống giả lập · Không cần đăng nhập</span>
        </div>
        <DecisionSimulator />
      </section>

      <section className="landing-benefits" aria-label="Điểm nổi bật">
        <div><span>01 / QUY TRÌNH</span><strong>Người lập ≠ người duyệt</strong><p>Vai trò lập phiếu và duyệt phiếu được tách biệt.</p></div>
        <div><span>02 / KIỂM SOÁT</span><strong>Nhìn vào số dư</strong><p>Kiểm tra nguồn tiền trước khi ghi nhận khoản chi.</p></div>
        <div><span>03 / TRUY VẾT</span><strong>Lần theo quyết định</strong><p>Tra cứu bút toán và lịch sử xử lý theo chi nhánh.</p></div>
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
          <h2>Một quy trình<br />Mọi khoản chi</h2>
          <ol>{steps.map(([number, title, description]) => (
            <li key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></li>
          ))}</ol>
        </div>
      </section>

      <section className="landing-closing">
        <div>
          <p className="landing-eyebrow">BÁO CÁO &amp; SỔ CÁI</p>
          <h2>Số liệu nằm trong tầm mắt</h2>
          <p>Tra cứu theo thời gian và chi nhánh, xem phát sinh trong kỳ và số dư lũy kế từ sổ cái.</p>
          <Link className="action" href="/contact">Trao đổi về FMP</Link>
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
