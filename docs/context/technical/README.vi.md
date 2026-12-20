# Ngữ cảnh kỹ thuật EYMManagement

Bản tham khảo tiếng Việt · [Bản EN áp dụng](README.md)

## Ứng dụng C#

EYMManagement dùng .NET 10 Minimal API với bốn project API, Application, Domain và Infrastructure. API cấu hình MediatR và FluentValidation cho Catalog, ASP.NET Core Identity và JWT Bearer cho Access, cùng EF Core với SQL Server để lưu trữ. Xem [tài liệu C# của dự án](../../../.agents/skills/csharp-api-template/references/vi/eymmanagement.md) để biết cơ chế hiện hành và các điểm khác với mẫu tái sử dụng. Xem [runbook API](../../../src/EYMManagement.Api/README.md) để chạy tại máy, áp dụng migration và chuẩn bị môi trường test.

[Cấu hình workflow](../../../workflow.project.json) chọn bộ test nghiệm thu API và các đường dẫn thuộc Test Lock. Chạy riêng bộ test phân trang khi thay đổi ảnh hưởng các luồng đọc đó. Khi xác định phạm vi test, tính cả fixture dùng chung và cấu hình trình chạy bị ảnh hưởng.

## Graphify

Graphify là skill kỹ thuật tùy chọn để lập bản đồ mã nguồn, giao diện và phụ thuộc. Dùng đồ thị hiện hành để truy vấn theo phạm vi hẹp và kiểm tra lại kết quả quan trọng trong mã nguồn. Đọc trực tiếp mã nguồn nếu chưa có đồ thị hoặc đồ thị đã cũ.

1. Cài CLI chính thức bằng `uv tool install graphifyy`, rồi đăng ký skill bằng `graphify install --platform codex`. Rà lại các hướng dẫn được tạo để giữ nguyên quy tắc workflow và chỉ đọc EN.
2. Mở chat Codex mới tại checkout ứng dụng và chạy `$graphify <thư-mục-mã-nguồn>` để tạo đồ thị. Chọn phạm vi gồm mã nguồn và ngữ cảnh kỹ thuật EN liên quan. Loại bản VI, tệp chứa thông tin xác thực và dữ liệu người dùng khỏi đầu vào.
3. Ở Plan và Analyze, truy vấn theo câu hỏi cụ thể, chẳng hạn `graphify query "Which callers and tests depend on the component that owns this feature?"`. Kiểm tra lại đường dẫn quan trọng trong source và ghi đường dẫn đã xác minh vào plan hoặc analysis EN. Tasks và Implement dùng lại các đường dẫn đó.
4. Giữ `graphify-out/` cục bộ theo mặc định. Nếu đầu ra nằm ở Git root, thêm `/graphify-out/` vào `.gitignore` của dự án ứng dụng.

### Khi nào tạo, cập nhật hoặc dựng lại đồ thị?

| Tình huống | Cách làm |
|---|---|
| Checkout ứng dụng đã có mã nguồn nhưng chưa có đồ thị dùng được | Chạy `$graphify <thư-mục-mã-nguồn>` trong Codex. Tạo trước lần Plan hoặc Analyze đầu tiên cần khảo sát mã nguồn. Dự án mới chỉ có bộ workflow có thể chờ. |
| Phạm vi quét giữ nguyên, nhưng có thêm, sửa, đổi tên hoặc xóa mã nguồn, cấu hình ảnh hưởng đến cấu trúc hoặc tài liệu kỹ thuật EN | Chạy `$graphify <thư-mục-đã-quét> --update`. Với thay đổi mã nguồn, có thể chạy `graphify update <thư-mục-đã-quét>` trong terminal. Cập nhật sau một đợt thay đổi liên quan hoặc sau khi đổi nhánh, pull hay merge có ảnh hưởng tới phạm vi quét. Dùng lệnh skill `--update` khi thay đổi cần phân tích nội dung, chẳng hạn Markdown đã được đưa vào đồ thị. |
| Đồ thị đã khớp checkout hiện tại, hoặc chỉ sửa ngoài phạm vi quét | Dùng lại đồ thị. Truy vấn và kiểm tra source liên quan. Việc mở chat mới hoặc bắt đầu tính năng mới không tự nó đòi hỏi tạo lại. |
| Đổi đáng kể phạm vi quét hoặc quy tắc loại trừ, hoặc đồ thị vẫn sai sau khi cập nhật | Chạy lại `$graphify <thư-mục-mã-nguồn>` với phạm vi mong muốn. Nếu Graphify từ chối ghi đè vì đồ thị nhỏ hơn, xác nhận việc thu nhỏ là chủ đích, chẳng hạn đã bỏ một module hoặc thu hẹp phạm vi, rồi dùng `$graphify <thư-mục-mã-nguồn> --force`. |

Trước Plan hoặc Analyze, kiểm tra đồ thị có đúng checkout và phạm vi không. Sau khi cập nhật hoặc dựng lại, thử truy vấn một hàm hoặc lớp vừa thay đổi và đối chiếu đường dẫn trả về với source. Nếu đồ thị chưa dùng được hoặc vẫn cũ, đọc source trực tiếp cho công việc hiện tại. [Lệnh Graphify](https://github.com/Graphify-Labs/graphify#common-commands) · [Tham chiếu skill về dựng lại](https://github.com/Graphify-Labs/graphify/blob/v8/skills/graphify/SKILL.md)

Đồ thị giúp tìm bằng chứng. Nghiệm thu vẫn dựa trên spec EN đã duyệt, source thực tế, bộ test đã cấu hình và diff được chọn trong `/review`. [Hướng dẫn Graphify](https://github.com/Graphify-Labs/graphify#install)
