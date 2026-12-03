BEGIN;
-- Illustrative subset for the demo. Account mapping still needs accounting review.
INSERT INTO ledger_accounts (code, name, kind) VALUES
 ('111', 'Tiền mặt', 'asset'),
 ('112', 'Tiền gửi không kỳ hạn', 'asset'),
 ('4111', 'Vốn góp của chủ sở hữu', 'equity'),
 ('511', 'Doanh thu bán hàng và cung cấp dịch vụ', 'income'),
 ('6427', 'Chi phí dịch vụ mua ngoài', 'expense')
ON CONFLICT (code) DO NOTHING;
COMMIT;
