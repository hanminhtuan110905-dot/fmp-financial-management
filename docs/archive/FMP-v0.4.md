# FMP v0.4 – Thực hành quản lý tài chính đa chi nhánh

## Cài bản cập nhật trên Windows
Mở thư mục bản mới bằng VS Code. Sao chép riêng .env.local từ bản đang chạy sang thư mục này nếu sử dụng bản giải nén riêng. Giữ cấu hình kết nối fmp_demo hiện tại. Dự án cần PostgreSQL 17, Node.js và npm. Với máy của Tuấn, fmp_demo đã có bảng nền 001 và dữ liệu 002. Máy mới cần tạo database, tài khoản và chạy hai file SQL đó trước.
- npm.cmd ci
- powershell -ExecutionPolicy Bypass -File scripts/setup-demo.ps1
- npm.cmd run seed:demo
- npm.cmd run dev
- Mở http://localhost:3000. Tài khoản admin_fmp cần FMP_DEMO_ADMIN_PASSWORD khi tạo lần đầu. Đổi giá trị cấu hình không đặt lại mật khẩu của tài khoản đã có.

## Vai trò và dữ liệu
- Khách: vào /contact và gửi liên hệ. Admin: vào /admin/contacts, đọc và đánh dấu đã xử lý.
- maker_hn: lập và tìm các phiếu của mình ở Hà Nội. checker_all: duyệt độc lập và xem sổ toàn công ty. /profile cho phép đổi mật khẩu rồi đăng nhập lại.
- Dataset năm 2026 gồm 10.000 chứng từ có định danh ổn định ở hai chi nhánh. Có 21 người lập lịch sử chỉ dùng để hiển thị, không được phép đăng nhập. Thu, chi được ghép theo số tiền để lịch sử Hà Nội không làm thay đổi số dư đầu bài. HCM có một giao dịch đảo. Tài khoản và dữ liệu cũ của bạn có thể làm tổng số trên màn hình cao hơn.
- Seed ghi dữ liệu lịch sử theo lô trong một transaction, có khóa chống chạy đồng thời, dùng các ràng buộc sổ cái thật. Seed không mô phỏng hàng nghìn phiên HTTP. Lần chạy lại bỏ qua dataset hoàn chỉnh và giữ nguyên kết quả người dùng đã xử lý.

## Bài học 10 phút
1. Đăng nhập checker_all. Mở Chứng từ → Chờ duyệt. Tìm “Chi phí văn phòng phẩm – Hà Nội”.
2. Mở chi tiết phiếu 200.000 đồng. Đọc người lập, chi nhánh, lịch sử, số dư sổ TK 112 và khả dụng.
3. Trên database demo sạch có số dư đầu kỳ 1.000.000 đồng, bấm giữ tiền. Sổ 1.000.000, giữ 200.000, khả dụng 800.000.
4. Ghi sổ. Sổ còn 800.000, giữ bằng 0, khả dụng 800.000. Trên database đã có giao dịch, đối chiếu mức giảm 200.000 so với số dư trước thao tác.
5. Mở liên kết sang sổ cái và quay lại từ mã phiếu. Kiểm tra phát sinh Nợ và Có cùng 200.000. Chạy seed lần hai, phiếu vẫn giữ trạng thái đã xử lý.
6. Mở dashboard và đổi chi nhánh hoặc kỳ. Số dư tiền là số cuối kỳ; doanh thu và chi phí là phát sinh trong khoảng chọn. Biểu đồ tính từ tài khoản 511 và 6427 theo tháng.

## Tìm code theo thao tác
- Danh sách và lọc → src/app/documents/page.tsx → GET /api/documents → demo_documents, branches, app_users.
- Chi tiết → src/app/documents/[id]/page.tsx → GET /api/documents/[id] → thông tin phiếu, demo_history, demo_holds, journal_entries.
- Giữ và ghi sổ → POST /api/documents trong src/app/api/documents/route.ts → khóa hàng, kiểm tra quyền, kỳ mở và số dư → cập nhật khoản giữ, bút toán, dòng sổ và lịch sử trong transaction.
- Chỉ số và biểu đồ → src/app/workspace/Dashboard.tsx → GET /api/stats → PostgreSQL tổng hợp theo quyền, chi nhánh và ngày.
- Thử dữ liệu → scripts/check-volume.mjs kiểm tra phân trang, phiếu cũ, tìm phiếu thực hành và đối chiếu số dư.

## 100.000 chứng từ trên database test
Tài khoản PostgreSQL dùng để khởi tạo cần có quyền tạo database. Chạy từ thư mục dự án với cấu hình môi trường demo. Script tạo database mới fmp_test và từ chối ghi đè database đã tồn tại.
- node --env-file=.env.local scripts/init-load.mjs
- npm.cmd run seed:load
Lệnh seed:load chỉ chọn fmp_test. Lệnh seed:demo yêu cầu fmp_demo. Dữ liệu lớn nhằm kiểm tra quy mô truy vấn và tính đúng đắn; số người dùng đồng thời tối đa chưa được đo.

## Lịch sử phiên bản
v0.4 kế thừa giao diện từ app.rar, thêm chi tiết và lịch sử thật, phân trang phía server, thống kê đủ dataset, số dư sổ/giữ/khả dụng, liên kết chứng từ và sổ cái, hai bộ dữ liệu, hồ sơ đổi mật khẩu và đánh dấu xử lý liên hệ. Đây là bản demo nghiệp vụ doanh nghiệp để học. Phân hệ cho vay và đầu tư thuộc các giai đoạn sau.
