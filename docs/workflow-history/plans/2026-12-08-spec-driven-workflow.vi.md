# Kế hoạch triển khai workflow Spec-Driven

Bản tham khảo tiếng Việt · [Bản kế hoạch EN áp dụng](2026-12-08-spec-driven-workflow.en.md) · [Thiết kế EN](../specs/2026-12-08-spec-driven-workflow-design.en.md)

## Mục tiêu và ràng buộc

Đóng gói bộ workflow có thể tái sử dụng và xác minh bằng ví dụ tạm. Đặt giá trị theo dự án trong tài liệu ngữ cảnh và `workflow.project.json`. Dùng Markdown và JSON để mang phê duyệt, bàn giao và bằng chứng qua chat. Codex đọc `AGENTS.md`, skill của dự án và định nghĩa vai trò TOML. Dùng đường dẫn tương đối và các công cụ có sẵn. Git, CI, gói cài ngoài và dịch vụ lưu trữ là tùy chọn.

## Công việc

1. Viết kiểm thử, rồi dựng `workflow/scripts/Verify-Workflow.ps1` với các lệnh `Preview`, ghi nhận và kiểm tra. Các lệnh nhận `-ProjectRoot` và `-FeatureId`. Khi ghi nhận, truyền `-Reference` và `-ReviewedDigest`; khi khóa test, thêm `-Evidence` và ghi `-Reason` nếu thay bản khóa. Kiểm tra phát hiện phê duyệt thiếu, nội dung đã đổi, phạm vi hoặc lệnh test đổi, và các tệp test được thêm, xóa hoặc sửa.
2. Điền `AGENTS.md`, `MAP.md`, cấu hình vai trò, ngữ cảnh dự án, danh mục skill, mẫu song ngữ và hai mẫu bàn giao. Xác minh liên kết Markdown và metadata vai trò. Agent chỉ dùng tài liệu EN và mỗi chat nhận đúng phạm vi của bước được giao.
3. Tạo HTML từ `workflow/overview.vi.md` và viết hướng dẫn sao chép. Chạy thử trong thư mục tạm, rà hai lượt bàn giao với ngữ cảnh độc lập và ghi rõ môi trường được dùng.

## Kết quả nghiệm thu bộ setup ban đầu

PowerShell xác minh 33 kết quả. Codex CLI nhận hướng dẫn dự án, skill điều phối và năm vai trò. Trang HTML hiển thị đủ chín bước với liên kết nội bộ hoạt động.

Ví dụ `display-name` dùng hai ngữ cảnh QA và reviewer độc lập. Checklist trả một điểm thiếu về bước 5 rồi đạt trên bản bàn giao mới. QA duyệt test đang đỏ, triển khai làm test đó xanh, và Converge xác minh 17 mã kiểm tra cùng kết quả test. Buổi chạy thử diễn ra qua các ngữ cảnh agent độc lập.
