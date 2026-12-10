# Bàn giao Converge — <feature-id>

Bản tham khảo tiếng Việt · [Mẫu EN dùng để bàn giao](handoff-converge.md)

**Bước** 9 · **Vai trò** `reviewer` · **Kết quả** `docs/features/<feature-id>/converge-report.md`

Ghi mã tính năng, checkout, các mã `AC-*` và `TC-*`, đường dẫn tương đối và SHA-256 của spec EN, plan, tasks, phê duyệt, báo cáo Checklist, bản khóa test và bằng chứng triển khai. Ghi tệp thay đổi và Git revision nếu checkout khớp revision đó. Với phần chưa commit, ghi đường dẫn và SHA-256 của tệp nguồn và cấu hình, cùng các tệp đã xóa nếu có. Thêm lệnh test và vị trí bằng chứng dự kiến.

Ghi số vòng `1`, `2` hoặc `3`, lựa chọn review và mốc Git chính xác. Vòng 1 dùng `/review` → `Review uncommitted changes`, lưu SHA gốc và dấu vết diff chưa commit. Vòng 2 và 3 dùng `/review` → `Review a commit`, lưu đúng SHA của commit sửa lỗi và SHA commit cha. Kèm báo cáo trước, mã kiểm tra và mã lỗi chặn còn mở. Xem [quy tắc review Converge](../WORKFLOW.vi.md#quy-tắc-review-converge).

## Nội dung cần giao trong chat mới

Mở `docs/features/<feature-id>/handoff-converge.md` trong đúng checkout bằng prompt của mẫu EN. Agent chỉ đọc tài liệu EN. Xác nhận lựa chọn `/review` và mốc Git trước khi rà. Reviewer báo lỗi và bằng chứng, không sửa code, test hoặc lịch sử Git. Gom lỗi mới theo loại, đánh `RED FLAG` cho lỗi bảo mật và che giá trị nhạy cảm. Với lỗi cũ, chỉ ghi mã và trạng thái.

## Báo cáo

- Trạng thái `PASS` hoặc `FAIL`, số vòng, lựa chọn review, reviewer, tham chiếu chat nếu có, đầu vào đã rà và mốc Git chính xác. Vòng 3 thất bại ghi `review limit reached`.
- Bảng mã tiêu chí, vị trí code, vị trí test hoặc cách xác minh khác, và kết quả thực tế.
- Lệnh chính xác, mã thoát và bằng chứng. Gom lỗi mới theo loại, ghi mã ổn định, mức độ, vị trí trong diff và bước cần quay lại. Tách phần cập nhật mã và trạng thái lỗi cũ, giữ lại mã lỗi chặn còn mở.

Chat chính lưu báo cáo từng vòng, điều phối sửa và mở vòng mới nếu còn lượt. Nếu vòng 3 thất bại, chuyển mã lỗi chặn còn mở cho bạn quyết định và giữ tính năng ở trạng thái chưa nghiệm thu.
