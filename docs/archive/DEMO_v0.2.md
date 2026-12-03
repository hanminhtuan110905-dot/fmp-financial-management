# FMP demo 0.2 — học qua một giao dịch
Ngày 30/11/2026. Phạm vi: một pháp nhân, VND, phiếu tối đa 10 triệu đồng, chuyển từ ngân hàng sang quỹ. Mẫu định khoản dành cho bài thực hành.
## Khởi động
Trong PowerShell tại thư mục app trên nhánh demo/dashboard-and-core, chạy git pull --ff-only. Giữ cấu hình .env.local đã dùng. Chạy powershell -ExecutionPolicy Bypass -File scripts/setup-demo.ps1 rồi npm.cmd run dev. Mở localhost:3000.
## Bài thực hành
1. Trên dữ liệu demo mới, đăng nhập maker_hn. Mở Chứng từ, lập phiếu thu dịch vụ 300.000 đồng tại Hà Nội trong kỳ 2026. Lưu nháp rồi gửi duyệt.
2. Đăng nhập checker_all. Duyệt và ghi sổ. Mở Sổ cái để tìm dòng Nợ 112 và Có 511 theo mã phiếu. Ngân hàng từ 1.000.000 lên 1.300.000 đồng.
3. Lặp lại với phiếu chi 80.000 đồng. Người duyệt giữ tiền rồi ghi sổ. Khi chỉ giữ tiền, số dư sổ cái vẫn là 1.300.000. Sau khi ghi sổ, ngân hàng còn 1.220.000.
4. Chuyển 100.000 từ ngân hàng sang quỹ. Kết quả mong đợi: ngân hàng 1.120.000, tiền mặt 100.000. Tổng tiền hai tài khoản vẫn là 1.220.000.
5. Người lập đề nghị đảo phiếu chuyển, chọn ngày thuộc kỳ mở. Người duyệt kiểm tra lý do và duyệt đảo. Nhật ký có bút toán mới đổi bên Nợ/Có. Tiền mặt trở về 0. Bản gốc vẫn còn.
6. Thử sửa phiếu đang chờ. Hệ thống đưa phiếu về nháp, tăng phiên bản và bỏ giữ. Người lập phải gửi lại. Thử khóa kỳ khi còn phiếu chờ để thấy hệ thống chặn. Thử khóa thành công trên database thử riêng sau cùng vì thao tác này kết thúc kỳ.
## Đọc code theo luồng
src/app/documents/page.tsx hiển thị form và gửi yêu cầu. src/app/api/documents/route.ts kiểm tra phiên, vai trò và khóa dữ liệu khi ghi. src/lib/corrections.ts xử lý sửa, đảo, khóa kỳ. PostgreSQL lưu demo_documents, demo_holds, journal_entries, journal_lines. src/app/api/trial-balance/route.ts cộng số phát sinh để trả số dư cho giao diện.
## Kiểm thử và giới hạn
scripts/check-demo-http.mjs dùng database thử mới vì kịch bản khóa kỳ cuối bài. GitHub Actions cấu hình PostgreSQL 17, tạo dữ liệu, chạy qua API, sao lưu và phục hồi sang database riêng. Cần xem trạng thái Actions trước nghiệm thu. Lint và build đã đạt. Chưa có bằng chứng thử trình duyệt trên Windows cho phiên bản này.
## Lịch sử
0.1 có đăng nhập, seed mở đầu và đọc sổ. 0.2 bổ sung chứng từ, giữ tiền, sửa có phiên bản, duyệt đảo và khóa kỳ. Bản demo giới hạn việc đảo ở bút toán cuối của chi nhánh và chặn khi còn khoản giữ hiệu lực.
