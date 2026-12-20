# Hướng dẫn quy trình EYMManagement

Đây là bản tham khảo cho người đọc. [AGENTS.md](AGENTS.md) là hướng dẫn chính thức.

- Với thay đổi ứng dụng, chọn [profile](workflow/PROFILES.md) theo công cụ đang dùng. Codex mặc định dùng `spec-driven-workflow`. Đánh giá phạm vi và rủi ro để chọn [Fast, Standard hoặc Hard](workflow/ROUTING.en.md).
- Dùng tài liệu, handoff và bằng chứng tiếng Anh. Khi cần người dùng duyệt, gửi đúng tài liệu tiếng Anh cùng digest và ghi lại quyết định thực tế.
- Hard giữ chín bước hiện hành. Checklist và Converge chạy trong hai chat dự án mới và độc lập. Chỉ QA được duyệt Test Lock hoặc bản thay thế. Converge có tối đa ba vòng và chỉ so sánh phần thay đổi mới ở mỗi vòng sửa.
- Khi tiếp tục cùng tính năng, áp dụng [quy tắc tái sử dụng named agent và phiên](workflow/WORKFLOW.vi.md#tái-sử-dụng-named-agent-và-phiên). Dùng đúng ID agent hoặc tham chiếu chat và giữ tính độc lập của các bước duyệt.
- Dùng Graphify khi có đồ thị phù hợp và xác minh kết quả quan trọng trong mã nguồn. Xem [bản đồ dự án](MAP.vi.md) để tìm bối cảnh và skill.
