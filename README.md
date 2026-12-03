# Financial Management Platform · v0.6

Ứng dụng trình diễn quy trình thu chi của doanh nghiệp hai chi nhánh. Một phiếu chi đi từ tài khoản nhân viên lập phiếu đến người duyệt độc lập, khoản giữ tiền, nhật ký ghi sổ và bảng cân đối thử. Tiền lưu bằng số nguyên VND. Bộ demo dùng dữ liệu giả lập cho năm 2026 và mẫu định khoản phục vụ học tập.

![Dashboard tài chính của bản demo](docs/portfolio/dashboard.jpg)

## Mở trên Windows

Yêu cầu Node.js 24+, PostgreSQL 17 và Git. Tạo database fmp_demo thuộc quyền sở hữu của fmp_app nếu cài trên máy mới. Khi nâng cấp database cũ, dùng Backup trong pgAdmin để lưu bản dự phòng trước khi chạy migration.

Mở PowerShell trong thư mục có package.json. Nếu dùng bộ cài ZIP, giải nén sang thư mục riêng. Nếu đã có cấu hình ở bản trước, sao chép riêng .env.local vào thư mục bản mới. Khi cài mới, thực hiện lần lượt:

~~~powershell
npm.cmd ci
Copy-Item .env.example .env.local
notepad .env.local
~~~

Điền PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE và ba mật khẩu mẫu của maker, checker, admin. Mỗi mật khẩu mẫu ít nhất 12 ký tự, ba giá trị khác nhau. Giữ cấu hình hiện có khi cập nhật. Sau đó chạy:

~~~powershell
npm.cmd run setup:demo
npm.cmd run dev
~~~

Mở http://localhost:3000/login. Setup tạo bảng, nâng cấp dữ liệu và tạo 10.000 chứng từ. Chạy lần hai sẽ giữ tiến trình thực hành. Tài khoản đã tồn tại giữ mật khẩu hiện tại.

| Đăng nhập | Phạm vi | Việc thực hành |
|---|---|---|
| maker_hn | Hà Nội | Tạo phiếu, gắn ảnh, gửi duyệt |
| maker_hcm | TP.HCM | Thử truy cập chéo chi nhánh |
| checker_all | Toàn công ty | Duyệt, giữ tiền, ghi sổ, đảo, khóa/mở kỳ |
| admin_fmp | Quản trị | Quản lý tài khoản, hạn mức, nhật ký và liên hệ |

Hai tài khoản maker mới dùng chung mật khẩu maker do người cài đặt chọn. Để thử duyệt hai cấp, admin tạo thêm một tài khoản checker và đặt ngưỡng tại /admin/policy.

## Thực hành qua một giao dịch

1. Maker chọn phiếu chi, nguồn 111 hoặc 112, ngày thuộc kỳ mở và diễn giải. Lưu nháp để nhận số như HN-PC-2026-000123. Số dùng năm lúc cấp và giữ nguyên khi sửa ngày. Khóa yêu cầu giúp cùng một lần lưu chỉ tạo một phiếu.
2. Tại chi tiết phiếu, đính kèm một ảnh PNG/JPEG tối đa 2 MiB rồi gửi duyệt. Người lập có thể thay ảnh khi phiếu còn nháp. Biến động được ghi vào lịch sử.
3. Checker mở phiếu, so sánh số dư sổ, số đã giữ và phần khả dụng. Khoản giữ hết hiệu lực sau 30 phút. Phiếu bằng hoặc vượt ngưỡng duyệt hai cấp cần hai checker độc lập. Hạn mức tối đa áp dụng khi lập, sửa và duyệt. Sửa phiếu đưa về nháp và xóa duyệt cấp một.
4. Sau khi xác nhận ghi sổ, mở sổ từ phiếu. Với chi phí từ ngân hàng, hai dòng là Nợ 6427 và Có 112. Sổ giữ bút toán gốc; khi sửa sai, lập yêu cầu đảo để người khác duyệt. Hệ thống kiểm tra số dư khả dụng của từng nguồn bị giảm.
5. Thử lọc chứng từ theo ngày, người lập, loại, trạng thái hoặc số phiếu. Xuất CSV trang đang xem, in phiếu từ trang chi tiết. Bảng điều hành có số liệu dạng bảng cho biểu đồ.
6. Checker toàn công ty đóng tháng đã xử lý xong phiếu chờ. Mở lại yêu cầu lý do. Admin tra được người thao tác và thời điểm trên /admin/audit.

## Kiến trúc và mã nguồn

| Thành phần | Vị trí | Trách nhiệm |
|---|---|---|
| Giao diện Next.js/React | src/app/documents, workspace, admin | Form, thao tác theo quyền, báo cáo |
| HTTP | src/app/api/documents | Xác thực, quyền, dữ liệu vào, tra cứu |
| Nghiệp vụ | src/lib/documents.ts, corrections.ts | Giao dịch, duyệt, giữ tiền, ghi sổ, đảo, kỳ |
| PostgreSQL | db/migrations, db/seeds | Ràng buộc, khóa, lịch sử và sổ bất biến |
| Dữ liệu và QA | scripts, .github/workflows | Cài đặt, tạo mẫu, test tích hợp và CI |

## Kiểm chứng và vận hành

Chạy npm.cmd run lint và npm.cmd run build để kiểm tra mã. npm.cmd run db:migrate áp dụng các migration còn thiếu. Migration v0.6 chuyển kỳ demo năm 2026 thành 12 tháng, giữ trạng thái khóa, cập nhật tham chiếu kỳ của bút toán cũ. Quy trình migration giữ khóa trong transaction.

Test tích hợp thực hiện trên fmp_test sạch. Workflow demo.yml chỉ rõ PostgreSQL, cấu hình tạm, lệnh khởi động, các script kiểm thử và bước pg_dump/pg_restore sang fmp_restore. Test kết nối API và PostgreSQL thật. Các ca gồm gửi trùng yêu cầu, quyền chéo chi nhánh, tranh nguồn tiền, hai checker ghi sổ cùng lúc, đóng kỳ đồng thời, hạn mức hai cấp, ảnh đính kèm, đảo phiếu cũ, thu hồi phiên và bảo vệ lịch sử.

## Phạm vi bản portfolio

Khách truy cập có trang chủ, giới thiệu và liên hệ. Nhân viên làm việc trên workspace và chứng từ; admin quản lý quyền, hộp thư và chính sách. Bộ tài khoản minh họa gồm 111, 112, 4111, 511 và 6427. Phân hệ công nợ, ngân sách, đối soát sao kê, giao dịch định kỳ và xác nhận nghiệp vụ kế toán để vận hành thương mại thuộc lộ trình sau.

## Lịch sử

v0.5 chuẩn hóa cài đặt và tra cứu sổ. v0.6 thêm kiểm soát nguồn chi, hai chi nhánh, số chứng từ, ảnh, kỳ tháng, hạn mức, duyệt độc lập hai cấp, nhật ký đăng nhập và kiểm thử đồng thời. Ảnh và tài liệu hướng dẫn đi kèm trong bộ ZIP.
