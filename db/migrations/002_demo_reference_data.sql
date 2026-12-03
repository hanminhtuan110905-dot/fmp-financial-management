-- Dữ liệu tham chiếu để kiểm tra kết nối; không phải số dư tài chính.
BEGIN;
INSERT INTO branches (code, name)
VALUES ('HN', 'Chi nhánh Hà Nội'), ('HCM', 'Chi nhánh TP. Hồ Chí Minh')
ON CONFLICT (code) DO NOTHING;
INSERT INTO accounting_periods (start_date, end_date, status)
SELECT DATE '2026-01-01', DATE '2026-12-31', 'open'
WHERE NOT EXISTS (
  SELECT 1 FROM accounting_periods
  WHERE start_date = DATE '2026-01-01' AND end_date = DATE '2026-12-31'
);
COMMIT;
