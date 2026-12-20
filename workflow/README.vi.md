# Bắt đầu với Adaptive Workflow

1. Chọn [profile](PROFILES.md) cho Codex, Claude Code hoặc Mixed. Mở checkout dự án và nêu mã ticket cùng kết quả cần đạt.
2. [Đánh giá phạm vi và rủi ro](ROUTING.en.md) để chọn Fast, Standard hoặc Hard. Ghi lại lý do chọn mode trước khi triển khai. Giữ Hard nếu có điều kiện bắt buộc.
3. Với Standard và Hard, lưu hồ sơ trong `docs/features/<feature-id>/`. Với Fast, có thể ghi bằng chứng trong ticket, PR hoặc bản tóm tắt.
4. Dùng các [biểu mẫu và lệnh kiểm tra](README.md#checks-and-audit-records) tiếng Anh. Hard sử dụng hai chat dự án mới riêng biệt cho Checklist và Converge.

Khi tiếp tục cùng tính năng, dùng lại chat điều phối hoặc named agent qua tham chiếu thực tế khi đủ điều kiện. Xác minh đầu vào hiện hành và giữ ngữ cảnh duyệt độc lập theo [quy tắc tái sử dụng phiên](WORKFLOW.vi.md#tái-sử-dụng-named-agent-và-phiên).

Dùng `CheckMode` để kiểm tra trạng thái và `CheckClosure` để kiểm tra bằng chứng kết thúc theo định dạng mới. Xem [tổng quan Markdown](overview.vi.md), [tổng quan HTML](overview.vi.html) và [hướng dẫn chính thức](README.md).
