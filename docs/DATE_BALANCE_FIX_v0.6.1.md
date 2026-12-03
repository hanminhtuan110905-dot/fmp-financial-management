# FMP demo v0.6.1 – Ngày chứng từ và tiền khả dụng

Ngày: 2026-12-02. Trạng thái: bản vá demo; cần chạy kiểm thử tích hợp trên `fmp_test` trước khi dùng ngoài môi trường học tập.

## Quy tắc thiết kế

- Báo cáo bảng cân đối thử hiển thị phát sinh theo khoảng ngày chọn, số dư lũy kế đến ngày kết thúc.
- Chứng từ mới có ngày tương lai có thể lưu nháp, nhưng không thể gửi duyệt, duyệt hoặc ghi sổ trước ngày đó (múi giờ Việt Nam).
- Số dư của nguồn tiền trên phiếu tính đến ngày chứng từ. Các bút toán đã ghi sổ sau ngày đó được hiển thị riêng.
- Khi giữ tiền hoặc ghi sổ, hệ thống xét mức số dư thấp nhất từ ngày chứng từ về sau trong những bút toán đã ghi sổ, rồi trừ các khoản đang giữ. Khoản thu ở tương lai không làm tăng tiền khả dụng của chứng từ có ngày trước.
- Dữ liệu demo đã được ghi sổ với ngày sau hiện tại được giữ nguyên; bản vá không thay đổi hoặc xóa lịch sử.

Đây là giả định thiết kế cho bản demo, không phải khẳng định một quy định kế toán. Cần chuyên gia nghiệp vụ duyệt trước khi dùng trong sản phẩm thực.

## Tiêu chí kiểm thử

1. Lọc một ngày: tổng phát sinh Nợ bằng tổng phát sinh Có; số dư lũy kế có thể lớn hơn phát sinh trong ngày.
2. Với phiếu Hà Nội ngày 2026-12-02, TK 112 phải cho thấy số dư đến ngày phiếu 17.650.000 VND; số phát sinh sau ngày phiếu -16.650.000 VND. Tiền khả dụng phụ thuộc mức thấp nhất trong tương lai và khoản đang giữ, không được suy đoán bằng cách cộng khoản thu tương lai.
3. Khoản thu ghi sổ ở ngày sau không cho phép giữ tiền cho phiếu chi vượt quá số dư ở ngày trước.
4. Chứng từ ngày tương lai vẫn lưu nháp được; gửi duyệt trước ngày đó bị từ chối.
5. Hai checker cùng giữ tiền không được vượt số dư, không tạo bút toán trùng.

Kiểm tra tại mã nguồn: `npm.cmd run lint`, `npm.cmd run build`. Kiểm thử tích hợp dùng database `fmp_test` riêng và script `scripts/check-demo-http.mjs`; không chạy script đó trên `fmp_demo`.

## Lịch sử

- v0.6: số dư trên phiếu cộng tất cả ngày; bảng cân đối thử hiện số dư lũy kế nhưng không giải thích bộ lọc.
- v0.6.1: tách phát sinh và lũy kế, hiển thị số dư đến ngày phiếu, mức thấp nhất và khoản ngày sau; kiểm soát ngày chứng từ tương lai.
