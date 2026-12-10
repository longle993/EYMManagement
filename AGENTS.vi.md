# Hướng dẫn agent cho EYMManagement

Bản tham khảo tiếng Việt · [Bản EN áp dụng](AGENTS.md)

Với tính năng ứng dụng, gọi `spec-driven-workflow`, làm theo chín bước trong quy trình EN và tra `MAP.md` để tìm ngữ cảnh dự án cùng các skill. Công việc bảo trì workflow và câu hỏi chỉ đọc đi theo phạm vi được yêu cầu.

- Trong workflow, agent chỉ đọc bản EN của tài liệu dự án, skill, biểu mẫu, bàn giao và báo cáo. Các tên như `AGENTS.md`, `MAP.md` và `SKILL.md` là điểm vào tiếng Anh. QA và Converge cũng chỉ dùng đầu vào EN. Bản VI và HTML dành để người dùng tra cứu.
- Khi bạn là người duyệt, agent chỉ trình bản EN, chờ xác nhận rõ ràng và ghi lại tham chiếu cùng mã kiểm tra SHA-256 của bản đã duyệt.
- Agent điều phối giao việc cho vai trò đặc tả, Tech Lead, QA, triển khai và reviewer. Dùng cấu hình vai trò của dự án khi client hỗ trợ.
- Khi cần tìm cấu trúc code hoặc phụ thuộc, dùng truy vấn Graphify theo phạm vi nếu checkout hiện tại đã có đồ thị. Xem [hướng dẫn Graphify](docs/context/technical/README.vi.md#graphify) và đối chiếu kết quả quan trọng với nguồn EN.
- Chạy Checklist và Converge trong hai chat mới riêng biệt. Bàn giao và nhận kết quả qua file. Các bước còn lại do chat chính điều phối.
- Áp dụng [quy tắc Converge](workflow/WORKFLOW.vi.md#quy-tắc-review-converge). Mỗi tính năng tối đa ba vòng, chỉ review diff mới và phải xác minh bản sửa cho mọi cờ đỏ bảo mật.
- QA duyệt bộ test và mọi lần thay bản khóa. Agent triển khai kiểm tra bản khóa đã lưu và gửi lại QA khi phải sửa test.
- Tra danh mục skill và ngữ cảnh liên quan. Giữ yêu cầu nghiệp vụ và hợp đồng kỹ thuật trong hai spec riêng.
