# Bàn giao Checklist — <feature-id>

Bản tham khảo tiếng Việt · [Mẫu EN dùng để bàn giao](handoff-checklist.md)

**Bước** 6 · **Vai trò** `qa-test-engineer` · **Kết quả** `docs/features/<feature-id>/checklist-report.md`

Ghi mã tính năng, checkout, các mã `AC-*` và `TC-*`, đường dẫn tương đối và SHA-256 của tài liệu tính năng EN, hai bản ghi phê duyệt, `analysis.md` và `tasks.md`. Ghi thêm đường dẫn và mã kiểm tra của ngữ cảnh hoặc skill EN đã dùng để duyệt.

## Nội dung cần giao trong chat mới

Mở `docs/features/<feature-id>/handoff-checklist.md` trong đúng checkout bằng prompt của mẫu EN. Agent chỉ đọc quy trình và tài liệu EN được liệt kê. Giao vai trò QA nếu client hỗ trợ, xác minh SHA-256, chạy `CheckApprovals` rồi rà độ rõ của spec, giả định về tính khả thi, độ phủ của các task, quyết định và tiêu chí. Báo `FAIL` nếu thiếu bằng chứng, đầu vào đã đổi hoặc có lỗi chặn.

## Báo cáo

- Trạng thái `PASS` hoặc `FAIL`, người rà, tham chiếu chat nếu có, đầu vào EN và mã SHA-256 đã kiểm tra.
- Bảng theo mã tiêu chí, nguồn yêu cầu, phần plan hoặc task bao phủ và kết quả.
- Bằng chứng cho từng lỗi chặn và bước cần quay lại. Về 2 khi nghiệp vụ chưa rõ, 3 khi thiếu quyết định kỹ thuật, 5 khi thiếu task.

Chat chính chuyển sang Test khi báo cáo đạt cho đúng đầu vào đã ghi.
