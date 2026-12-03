# FMP — Cập nhật kết nối và dữ liệu nền v0.2

## Đã làm
- Giữ API `/api/health` của bạn.
- Kết nối PostgreSQL bằng tài khoản `fmp_app` (`src/lib/db.ts`).
- `/api/ready` thử `SELECT 1`: chỉ báo `ready` khi DB trả lời; nếu chưa cấu hình hoặc mất kết nối trả 503.
- `/api/foundation` đọc bảng `branches` và `accounting_periods` đã tạo trên máy bạn; trả 503 nếu chưa đọc được.
- Trang chủ hiển thị hai trạng thái cùng danh sách chi nhánh/kỳ kế toán. Không có chứng từ, tiền hoặc nghiệp vụ ghi sổ.
- Sao chép migration 001 về thư mục chuẩn `db/migrations`. Migration 002 thêm dữ liệu tham chiếu, không thêm số dư.

## Các bước trên máy của bạn
1. Giữ bản sao dự án hiện tại bằng Git: `git status --short` và commit phần bạn muốn lưu. Giải nén nội dung ZIP cập nhật vào `C:\Users\MinhtuanHan\FMP\app`, cho phép thay các file cùng tên. Gói chỉ có file thêm/sửa, không có `.env.local` hay `node_modules`.
2. Mở PowerShell trong `FMP\app`: `npm.cmd ci`. Lệnh dùng lockfile trong gói để cài `pg` và `@types/pg`.
3. Tại thư mục `FMP\app`, sao chép `.env.example` thành `.env.local`; thay `PGPASSWORD` bằng mật khẩu `fmp_app` của bạn. Không gửi hoặc commit `.env.local`.
4. Trong pgAdmin, chọn Query Tool của `fmp_demo/fmp_app@FMP Local`. Kiểm tra `SELECT current_user, current_database();` rồi mở `db/migrations/002_demo_reference_data.sql`, chọn toàn bộ SQL (`Ctrl+A` trong vùng soạn thảo), bấm Execute một lần. Không chạy lại 001 vì hai bảng đã được tạo. Nếu bạn có kỳ năm 2026 chồng ngày, dừng và báo lỗi; không xóa dữ liệu cũ.
5. Chạy `npm.cmd run lint` và `npm.cmd run build`, sau đó `npm.cmd run dev`. Mở `/api/health` (ok), `/api/ready` (ready), `/api/foundation` (2 chi nhánh + 1 kỳ), và `/` (trang tổng quan). Nếu database chưa kết nối, `/api/ready` báo 503; điều này chính xác, không tự tạo dữ liệu.
6. Khi ổn, `git status --short`, xem diff rồi commit. Bản cũ `src/app/db/migrations/001_foundation.sql` là vị trí đặt nhầm; **không chạy lại**. Có thể dọn bản sao cũ khi xác nhận file chuẩn đã có và được Git theo dõi.

## File và vai trò
| File | Vai trò |
|---|---|
| `src/lib/db.ts` | Tạo/reuse pool kết nối, chỉ phía server |
| `src/app/api/ready/route.ts` | Kiểm tra PostgreSQL bằng SQL thật |
| `src/app/api/foundation/route.ts` | Đọc dữ liệu nền, chỉ GET |
| `src/app/page.tsx` và `page.module.css` | Hiển thị trạng thái và dữ liệu, không sửa DB |
| `src/app/layout.tsx` | Tiêu đề và ngôn ngữ trang |
| `db/migrations/001_foundation.sql` | Bản lưu đúng vị trí của file đã chạy trước đó |
| `db/migrations/002_demo_reference_data.sql` | Hai chi nhánh và kỳ năm 2026 mẫu |
| `.env.example` | Mẫu tên biến; không chứa mật khẩu thật |
| `package.json`, `package-lock.json` | Ghi lại phụ thuộc `pg` và kiểu TypeScript |

## Giới hạn kiểm chứng
Đã chạy lint và production build với Next.js 16.4.6 thành công. Chưa thể xác nhận kết nối đến PostgreSQL trên máy bạn; máy ở đây không có database đó. Chưa kiểm tra trực quan trên trình duyệt Windows. API foundation chỉ phục vụ bản phát triển; cần xác thực và phân quyền trước khi triển khai công khai. Kỳ kế toán mẫu 2026 là dữ liệu thử, không phải chính sách chốt kỳ. Các quy tắc kế toán và chứng từ sẽ theo Business Rules V0.3 sau khi đối chiếu và chốt phạm vi.
