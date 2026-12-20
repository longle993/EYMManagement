# Adaptive Workflow cho EYMManagement

Chọn profile theo công cụ đang dùng. Chọn mode theo phạm vi và rủi ro của thay đổi.

| Mode | Khi dùng | Quy trình |
|---|---|---|
| **Fast** | Thay đổi nhỏ, khu trú, ít rủi ro, dễ hoàn tác và giữ được các kiểm tra hiện hành | Khảo sát → Triển khai → Xác minh |
| **Standard** | Thay đổi cần đặc tả và kế hoạch nhưng không có điều kiện bắt buộc dùng Hard | Đặc tả → Lập kế hoạch → Xây dựng → Xác minh |
| **Hard** | Xác thực, phân quyền, kiến trúc, dữ liệu hoặc tính nhất quán có rủi ro cao, hợp đồng gây breaking change hoặc thay đổi cơ chế kiểm soát quy trình | Specify & Clarify → Plan → Analyze → Tasks → Checklist → Test → Implement → Converge → Afterwards |

Tăng mức xử lý khi phát hiện rủi ro mới. Lưu lý do, phạm vi bị ảnh hưởng và bước cần quay lại. Hồ sơ hiện có chưa ghi mode tiếp tục theo Hard.

## Tái sử dụng named agent và phiên

- Tiếp tục cùng tính năng trong chat điều phối hoặc named agent còn phù hợp với checkout, profile và vai trò. Dùng ID agent hoặc tham chiếu chat thực tế. Ví dụ, `senior-dev` có thể tiếp tục từ Test sang Implement sau khi QA độc lập duyệt lock.
- Kiểm tra bước, revision hoặc snapshot và fingerprint hiện hành. Đọc lại tệp thay đổi và phụ thuộc liên quan. Nếu không thể tiếp tục phiên, dùng hồ sơ hoặc handoff EN để khởi tạo ngữ cảnh phù hợp. Chỉ dùng lại phê duyệt và bằng chứng còn hiệu lực cho đúng đầu vào.
- Giữ tác giả và người sửa độc lập với người duyệt. Checklist và Converge của Hard chạy trong hai chat dự án mới riêng biệt với handoff đã chốt. Named subagent trong chat điều phối chỉ hỗ trợ. Chỉ nối tiếp trong chat của bước đó với cùng handoff đã xác minh. Khi đầu vào thay đổi, chạy lại bước bị ảnh hưởng trong chat mới với handoff cập nhật. Lưu tham chiếu chat thực tế và nhận kết quả qua tệp.

[Quy tắc đầy đủ EN](WORKFLOW.en.md#reuse-named-agents-and-sessions) · [Tham khảo VI](WORKFLOW.vi.md#tái-sử-dụng-named-agent-và-phiên)

## Duyệt và xác minh

- Gửi đúng tài liệu tiếng Anh kèm digest khi cần người dùng duyệt. Chỉ QA được duyệt Test Lock và bản thay thế. Chạy lệnh test thực tế riêng với lệnh kiểm tra lock.
- Converge tối đa ba vòng. Sau mỗi lần sửa, so sánh phần thay đổi mới với trạng thái vừa review. Dùng Git hoặc snapshot được bảo vệ để xác định đúng trạng thái. Nếu thiếu chat độc lập bắt buộc, cung cấp handoff và giữ bước ở trạng thái BLOCKED.
- Dùng `CheckMode` để kiểm tra metadata và `CheckClosure` để kiểm tra tính toàn vẹn của hồ sơ mới. Người điều phối đối chiếu nguồn phê duyệt, kết quả test và tính độc lập của review.

## C# trong EYMManagement

- Ứng dụng dùng .NET 10 Minimal API và EF Core với SQL Server. CRUD của Catalog dùng MediatR và FluentValidation. Endpoint Access gọi trực tiếp `AccessUseCases`. Workbook nhập đi qua luồng dữ liệu thô.
- Login phát JWT hiệu lực 900 giây. JwtBearer kiểm tra cả token và phiên hiện hành trong cơ sở dữ liệu. Mỗi route Catalog có đúng một `[Permission(function, action)]` và Administrator cũng cần đúng quyền Catalog.
- Catalog giữ route danh sách trả mảng và có route `/paged` riêng. Test nghiệm thu API và test phân trang là hai project dùng SQL Server LocalDB.

[Các điểm khác biệt và mã nguồn EN](../.agents/skills/csharp-api-template/references/eymmanagement.md) · [Tham khảo VI](../.agents/skills/csharp-api-template/references/vi/eymmanagement.md) · [Runbook API](../src/EYMManagement.Api/README.md)

[Khởi động nhanh](README.vi.md) · [Workflow chính thức](WORKFLOW.en.md) · [Quy tắc chọn mode](ROUTING.en.md)
