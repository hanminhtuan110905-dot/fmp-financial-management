# UI → Backend API Contract & Data Needs

Tài liệu này liệt kê các trường dữ liệu và endpoint còn thiếu mà giao diện FMP đang cần từ backend để phục vụ quy mô 10.000–100.000 chứng từ và luồng Maker → Checker → Chi tiết phiếu.

---

## 1. Danh sách chứng từ (`/documents`)

**Endpoint hiện tại:** `GET /api/documents` (hiện đang trả tối đa 100 dòng, chưa có phân trang và thiếu tên người lập / chi nhánh / thời điểm gửi).

### Query params cần bổ sung
- `page`: `number` (mặc định `1`)
- `pageSize`: `number` (mặc định `20`, tối đa `100`)
- `state`: `'draft' | 'pending' | 'posted' | 'rejected'` (tùy chọn)
- `kind`: `'receipt' | 'expense' | 'transfer'` (tùy chọn)
- `branchId`: `string` (tùy chọn, trong phạm vi quyền của user)
- `from`: `string` (`YYYY-MM-DD`, tùy chọn)
- `to`: `string` (`YYYY-MM-DD`, tùy chọn)
- `q`: `string` (tìm theo mã phiếu hoặc diễn giải)

### Trường cần bổ sung trên mỗi phần tử `documents[]`
| Tên trường | Kiểu dữ liệu | Mô tả | Ví dụ |
| --- | --- | --- | --- |
| `maker_name` | `string` | Họ tên người lập phiếu | `"Nguyễn Văn An"` |
| `checker_name` | `string \| null` | Họ tên người duyệt/từ chối | `"Trần Thị Bình"` |
| `branch_code` | `string` | Mã chi nhánh | `"HN"` |
| `branch_name` | `string` | Tên chi nhánh | `"Chi nhánh Hà Nội"` |
| `submitted_at` | `string \| null` | Thời điểm gửi duyệt (ISO 8601) | `"2026-12-01T08:30:00Z"` |
| `journal_id` | `string \| null` | ID bút toán đã ghi sổ (nếu `state = 'posted'`) | `"412"` |

### Metadata phân trang cần bổ sung ở root JSON
```json
{
  "documents": [],
  "role": "checker",
  "periods": [],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 12450,
    "totalPages": 623
  },
  "counts": {
    "all": 12450,
    "draft": 120,
    "pending": 38,
    "posted": 12210,
    "rejected": 82
  }
}
```

---

## 2. Chi tiết chứng từ (`/documents/[id]`)

**Endpoint đề xuất:** `GET /api/documents/[id]`

Hiện tại màn chi tiết đang phải gọi `GET /api/documents` và tìm theo `id` trong 100 phiếu gần nhất, nên nếu phiếu cũ hơn top 100 sẽ không tìm thấy và chưa có lịch sử xử lý (`demo_history`).

### Dữ liệu cần trả về
```json
{
  "document": {
    "id": "1042",
    "branch_id": "1",
    "branch_code": "HN",
    "branch_name": "Chi nhánh Hà Nội",
    "maker_id": "3",
    "maker_name": "Người lập Hà Nội",
    "checker_id": "2",
    "checker_name": "Người duyệt toàn công ty",
    "kind": "expense",
    "amount": "2500000",
    "memo": "Thanh toán cước viễn thông tháng 11",
    "entry_date": "2026-12-01",
    "submitted_at": "2026-12-01T09:15:00Z",
    "state": "posted",
    "rejection_reason": null,
    "version": 2,
    "hold_until": null,
    "journal_id": "889",
    "reversal_reason": null,
    "reversal_journal": null
  },
  "history": [
    {
      "id": "1",
      "action": "create",
      "actor_name": "Người lập Hà Nội",
      "created_at": "2026-12-01T09:10:00Z",
      "note": "Tạo bản nháp"
    },
    {
      "id": "2",
      "action": "post",
      "actor_name": "Người duyệt toàn công ty",
      "created_at": "2026-12-01T09:22:00Z",
      "note": "Duyệt và ghi sổ #889"
    }
  ],
  "role": "checker",
  "userId": "2"
}
```

---

## 3. Thống kê Dashboard (`/workspace`)

**Endpoint đề xuất:** `GET /api/stats?from=YYYY-MM-DD&to=YYYY-MM-DD&branchId=...`

UI không tự cộng tổng từ 100 phiếu đầu tiên khi hệ thống có 10.000–100.000 chứng từ.

### Dữ liệu cần trả về
```json
{
  "range": { "from": "2026-11-01", "to": "2026-12-01" },
  "summary": {
    "cash_balance": "1250000000",
    "total_receipt": "420500000",
    "total_expense": "185000000",
    "net_cashflow": "235500000",
    "pending_count": 38,
    "draft_count": 12,
    "rejected_count": 5,
    "posted_count": 12210
  },
  "cashflow_series": [
    { "period": "2026-11-28", "receipt": "45000000", "expense": "60000000", "net": "-15000000" },
    { "period": "2026-11-29", "receipt": "80000000", "expense": "30000000", "net": "50000000" }
  ]
}
```
- Lưu ý: `net` có thể là **số âm** (chi vượt thu), UI biểu đồ hỗ trợ vẽ cột/đường âm dưới trục `0`.

---

## 4. Sổ cái & Bảng cân đối (`/workspace` tab Sổ cái)

**Endpoint hiện tại:** `GET /api/ledger`, `GET /api/trial-balance`

### Query params cần bổ sung
- `from`, `to` (`YYYY-MM-DD`), `branchId`, `q`, `sourceKey` (để bấm từ chi tiết phiếu sang đúng bút toán), `page`, `pageSize` (mặc định `25`).
- Root JSON của `GET /api/ledger` cần thêm `pagination: { page, pageSize, total, totalPages }`.
