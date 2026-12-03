# FMP demo — tiến độ 0.1

Ngày: 30/11/2026. Nhánh: `demo/dashboard-and-core`. Đây là bản đang xây dựng, chưa đạt nghiệm thu DM-01–07.

## Đã làm

| Phần | Kết quả | Giới hạn kiểm thử |
| --- | --- | --- |
| Giao diện tổng quan | Responsive; API, DB, chi nhánh và kỳ lấy từ endpoint; chức năng chưa làm được đánh dấu | Lint và build đạt; chưa kiểm thử trình duyệt trong môi trường này |
| Tài khoản demo | Migration 003, seed hai người dùng, phiên opaque lưu hash token trong DB, cookie HttpOnly, đăng xuất thu hồi, khóa 15 phút sau 5 lần sai | Chưa chạy migration trên PostgreSQL thật |
| Quyền đọc dữ liệu nền | `/api/foundation` yêu cầu phiên; người dùng có branch_id chỉ xem chi nhánh đó | Chưa thử HTTP với hai vai trên DB thật |
| Sổ cái đọc | Migration 004 chặn kỳ khóa, cân bằng bút toán ở cuối transaction và sửa/xóa dòng đã ghi; seed mở đầu idempotent, API bảng cân đối và nhật ký, UI báo cáo | Chưa chạy SQL trên PostgreSQL thật; cần xác nhận ánh xạ tài khoản bởi chuyên gia |

## Cài và xem trên máy Windows

1. Trong `C:\Users\MinhtuanHan\FMP\app`, chạy `git fetch origin` rồi `git switch --track origin/demo/dashboard-and-core`. Nếu nhánh đã có ở máy thì dùng `git switch demo/dashboard-and-core` và `git pull --ff-only`. Kiểm tra `git status --short` trước khi chuyển nhánh; giữ lại thay đổi riêng nếu có.
2. Mở `.env.local` trong VS Code và thêm hai dòng theo `.env.example`: `FMP_DEMO_MAKER_PASSWORD` và `FMP_DEMO_CHECKER_PASSWORD`. Dùng hai mật khẩu khác nhau, mỗi cái tối thiểu 12 ký tự; không gửi file này hoặc mật khẩu lên chat/GitHub.
3. Chạy `powershell -ExecutionPolicy Bypass -File scripts/setup-demo.ps1` trong thư mục `app`. Script chỉ chạy trên database tên `fmp_demo`: thêm bảng auth và ledger khi chưa có, tạo hai user, tài khoản minh họa và journal số dư đầu Nợ 112/Có 4111 là 1.000.000 đồng. Chạy lại không nhân đôi bút toán.
4. Chạy `npm.cmd run dev`, mở `http://localhost:3000`, đăng nhập `maker_hn` hoặc `checker_all` bằng mật khẩu vừa tự đặt.

Nếu chỉ xem giao diện mới trước khi cài migration, trang vẫn hiện được nhưng đăng nhập và dữ liệu riêng chưa hoạt động. Không chạy lại migration 001/002 vì hai file đó đã được áp dụng thủ công trên DB hiện tại.

## Chưa làm

Tạo chứng từ, phê duyệt, ghi sổ từ chứng từ, giữ tiền, đảo, thao tác khóa kỳ và backup. Vì thế đây chưa phải demo tài chính hoàn chỉnh. Cần kiểm chứng migration và API trên máy có PostgreSQL trước khi tiếp tục DM-03–07. Không nhập dữ liệu tài chính thật.

## Lịch sử

| Phiên bản | Thay đổi |
| --- | --- |
| 0.1 | Giao diện tổng quan, nền xác thực và quy trình cài thử |
| 0.1.1 | Sửa trigger cân bằng qua migration 005; thêm kiểm tra hai transaction rollback trước seed |
