# Workflow Spec-Driven 9 bước

[Bắt đầu tính năng](README.md) · [Quy trình EN](WORKFLOW.en.md) · [Danh mục skill](SKILLS.md) · [Bản đồ dự án](../MAP.md)

| Bước | Phối hợp | Kết quả |
|---|---|---|
| 1 · Specify | Agent đặc tả + bạn | Hành vi, phạm vi và tiêu chí nghiệm thu |
| 2 · Clarify | Agent đặc tả + bạn | Chốt câu hỏi nghiệp vụ và duyệt spec EN |
| 3 · Plan | Điều phối + Tech Lead | Tech Lead duyệt spec kỹ thuật và plan EN |
| 4 · Analyze | AI | Đối chiếu hai spec với plan |
| 5 · Tasks | AI | Chia việc theo thứ tự và mã tiêu chí |
| **6 · Checklist** | **QA · chat riêng** | Rà độ rõ, độ đủ và liên kết giữa spec, plan và tasks |
| 7 · Test | Agent viết test + QA | Bằng chứng chạy test và phiên bản được QA khóa |
| 8 · Implement | Agent triển khai | Mã nguồn, kết quả chạy test và kiểm tra khóa |
| **9 · Converge** | **Reviewer · chat riêng khác** | Xác minh từng tiêu chí và chuyển phần thiếu về đúng bước |

## Tài liệu và bàn giao

- Agent chỉ đọc bản EN khi chạy workflow, kể cả khi QA và Converge. Khi duyệt, dùng bản EN. Bản VI và HTML dành để bạn tra cứu.
- Xem [các mẫu EN/VI](README.vi.md#biểu-mẫu) để viết spec nghiệp vụ, spec kỹ thuật, plan và skill.
- Mở chat theo [mẫu Checklist EN](templates/handoff-checklist.md) và [mẫu Converge EN](templates/handoff-converge.md). Xem hướng dẫn đầy đủ trong [quy trình VI](WORKFLOW.vi.md).
- Converge tối đa ba vòng, chỉ review diff mới và gom lỗi mới theo loại. Lỗi cũ chỉ cập nhật trạng thái theo mã. Cờ đỏ bảo mật phải được sửa và xác minh trước khi nghiệm thu.
- Vòng 1 dùng `/review` → `Review uncommitted changes`. Vòng 2 và 3 chọn `Review a commit` và đúng commit sửa lỗi. Reviewer chỉ báo lỗi. Hết vòng 3 mà vẫn `FAIL` thì dừng và báo bạn.
- Khi cần sửa test đã khóa, quay lại bước 7 và chờ QA duyệt bộ test mới.
