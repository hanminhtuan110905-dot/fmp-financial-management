# FMP · Bản thực hành tài chính doanh nghiệp v0.5

FMP mô phỏng cách hai nhân viên ở hai vai trò kiểm soát một khoản chi. Một phiếu có thể được lần theo từ lúc lập, gửi duyệt và giữ tiền đến hai dòng ghi sổ. Số tiền là VND nguyên. Dữ liệu của hai chi nhánh là dữ liệu giả lập.

## Mở trên Windows

Cần Node.js 24 trở lên, PostgreSQL 17 đang chạy và database fmp_demo do fmp_app sở hữu. Nếu đã có database của v0.4, sao lưu bằng pgAdmin trước khi cập nhật. Nếu khởi tạo trên máy sạch, trong pgAdmin tạo Login Role fmp_app có quyền đăng nhập, đặt mật khẩu, rồi tạo database fmp_demo và chọn owner fmp_app.

Mở PowerShell tại thư mục có package.json. Cài thư viện bằng npm.cmd ci. Sao chép .env.example thành .env.local nếu chưa có. Giữ cấu hình kết nối cũ nếu đang cập nhật. Điền mật khẩu PostgreSQL cùng ba mật khẩu demo riêng biệt, mỗi mật khẩu demo dài ít nhất 12 ký tự. Chạy từng lệnh sau.

~~~powershell
npm.cmd run setup:demo
npm.cmd run dev
~~~

Mở http://localhost:3000/login. Maker đăng nhập bằng maker_hn, checker bằng checker_all và quản trị bằng admin_fmp. Mật khẩu do người cài đặt chọn. Các tài khoản đã tồn tại giữ mật khẩu cũ. Trang chủ / dùng cho khách, /workspace dành cho nhân viên, /admin quản lý tài khoản và /admin/contacts xem liên hệ. Có thể dùng cửa sổ thường và cửa sổ ẩn danh để giữ hai phiên riêng biệt.

## Đọc code theo một giao dịch

1. src/app/documents/page.tsx nhận ngày, số tiền, diễn giải và gửi yêu cầu lập phiếu.
2. src/app/api/documents/route.ts kiểm tra tài khoản, chi nhánh, trạng thái và thực hiện giao dịch PostgreSQL. API trả mã phiếu vừa lưu.
3. src/app/documents/[id]/page.tsx mở chi tiết theo mã. Từng thao tác gọi lại API và tải trạng thái mới.
4. demo_holds lưu khoản giữ tiền. journal_entries và journal_lines lưu bút toán. demo_history lưu diễn biến phiếu. Xem các tập tin trong db/migrations để biết điều kiện dữ liệu.
5. src/app/api/ledger/route.ts đọc bút toán theo quyền và bộ lọc. src/app/workspace/Dashboard.tsx hiển thị báo cáo. Ô tìm kiếm áp dụng khi nhấn Tìm hoặc Enter và tra toàn bộ bút toán trong phạm vi đang chọn.

## Thực hành chiều nay · 60 phút

- 0–10 phút. Mở hai phiên và đăng nhập hai vai trò. Xem chi nhánh của maker.
- 10–25 phút. Maker lập phiếu chi 200.000 VND tại Hà Nội, chọn ngày 2026-06-15 thuộc kỳ demo đang mở, ghi diễn giải riêng. Khi trang chi tiết mở, ghi lại mã phiếu rồi gửi duyệt.
- 25–40 phút. Checker mở đúng phiếu. Kiểm tra tiền khả dụng, giữ tiền rồi ghi sổ. Mở sổ từ phiếu, đối chiếu tổng Nợ và tổng Có của bút toán đều bằng 200.000. Ghi sổ thêm lần nữa phải bị chặn.
- 40–50 phút. Dùng DevTools → Network để xem yêu cầu. Trong pgAdmin, xem demo_history, journal_entries và journal_lines. Giải thích vì sao một phiếu chi có hai dòng sổ.
- 50–60 phút. Đăng nhập admin, tạo tài khoản đọc thử, đăng nhập ở phiên riêng rồi khóa tài khoản. Tải lại trang của tài khoản vừa khóa và kiểm tra quyền đã bị thu hồi.

## Kiểm thử và giới hạn

npm.cmd run lint và npm.cmd run build kiểm tra mã và tạo bản production. check-volume.mjs đối chiếu báo cáo với dữ liệu PostgreSQL. check-demo-http.mjs thay đổi chứng từ, người dùng và đóng kỳ, nên chỉ chạy trên database kiểm thử cô lập có số dư mở đầu. Workflow trong .github/workflows mô tả môi trường kiểm thử độc lập.

Bản học tập dùng mẫu định khoản minh họa, hai chi nhánh và dữ liệu giả. Khu vực khách gồm giới thiệu và gửi liên hệ. Phân hệ cho vay chuyên sâu, cổng tài khoản khách hàng và thẩm định kế toán cho vận hành thương mại nằm ngoài bản này.

## Thay đổi v0.5

So với v0.4, thêm lệnh cài demo từ database trống, bảng theo dõi migration và nhận diện ba bộ bảng của các bản cũ. Sau khi lập phiếu, màn hình mở đúng mã vừa lưu. Sổ cái tìm xuyên trang theo mã, tài khoản, ngày và diễn giải, hiển thị đầy đủ các dòng cùng bút toán. Bản build dùng font hệ thống, có thể biên dịch sau khi cài phụ thuộc mà không cần tải Google Fonts.
