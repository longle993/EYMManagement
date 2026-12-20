# Adaptive Workflow trong EYMManagement

Xem [tổng quan dành cho người đọc](overview.vi.md) để chọn Fast, Standard hoặc Hard. [Workflow tiếng Anh](WORKFLOW.en.md), [quy tắc chọn mode](ROUTING.en.md) và [profile](PROFILES.md) là tài liệu áp dụng khi thực hiện.

Các hồ sơ chưa có metadata tiếp tục theo Hard và giữ lịch sử đã xác minh. Khi dùng quy trình mới, kiểm tra điều kiện kết thúc trước khi ghi PASS.

## Tái sử dụng named agent và phiên

- Ưu tiên dùng lại chat điều phối và named agent còn hoạt động khi tiếp tục cùng tính năng, cùng checkout, profile và vai trò phù hợp. Dùng ID agent hoặc tham chiếu chat thực tế nếu công cụ hỗ trợ. Tên vai trò chỉ định cấu hình. Ví dụ, `senior-dev` đã viết test có thể tiếp tục Implement sau khi QA độc lập duyệt Test Lock.
- Kiểm tra checkout, bước đang lưu, revision hoặc snapshot hiện tại và fingerprint bắt buộc. Đọc lại tệp thay đổi và phụ thuộc bị ảnh hưởng. Dùng lại ngữ cảnh đã xác minh khi đầu vào còn khớp. Nếu không xác minh hoặc tiếp tục được phiên, mở ngữ cảnh phù hợp từ handoff hoặc hồ sơ bước bằng tiếng Anh. Chỉ dùng lại phê duyệt và bằng chứng khi đúng phiên bản đầu vào và còn hiệu lực, rồi chạy các kiểm tra bắt buộc cho phiên bản hiện tại.
- Giữ người viết và người sửa tách khỏi ngữ cảnh duyệt Plan, duyệt baseline test của QA hoặc review khi các bước đó áp dụng. Đổi tên vai trò hoặc model vẫn giữ dấu vết tác giả cũ. Reviewer chỉ tiếp tục trong phạm vi được giao và khi vẫn độc lập.
- Checklist và Converge của Hard bắt đầu trong hai chat dự án mới riêng, độc lập với điều phối, tác giả, người sửa và với nhau. Mỗi chat nhận handoff đã chốt. Named subagent trong chat điều phối chỉ có thể cung cấp bằng chứng hỗ trợ. Chỉ nối tiếp bước bị gián đoạn trong đúng chat khi handoff đã xác minh vẫn giữ nguyên. Khi đầu vào review đổi, chạy lại bước bị ảnh hưởng trong chat mới với handoff đã cập nhật. Vòng Converge sau nhận báo cáo trước và chỉ review phần thay đổi mới. Lưu tham chiếu phiên thực tế và trả kết quả qua tệp.

Nếu không mở được chat độc lập khi cần, cung cấp handoff để người vận hành mở chat và giữ trạng thái BLOCKED cho đến khi nhận báo cáo hợp lệ. Script PowerShell kiểm tra bằng chứng và tham chiếu đã lưu. Người điều phối xác minh nguồn gốc các tham chiếu trong công cụ đã tạo chat hoặc agent. [Quy tắc EN áp dụng](WORKFLOW.en.md#reuse-named-agents-and-sessions) · [Cách nối tiếp theo runtime](PROFILES.md#runtime-identity-and-resume)
