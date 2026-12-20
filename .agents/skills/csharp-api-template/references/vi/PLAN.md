# Quy trình áp dụng `csharp-api-template`

Gọi `$csharp-api-template` kèm mục tiêu, dự án đích và endpoint hoặc use case liên quan. Với repo hiện có, đọc `AGENTS.md`, project references, file `global.json`, `.csproj`, cấu hình package, migrations, điểm đăng ký DI và endpoint tương tự trước khi chọn mẫu.

Với EYMManagement, lần theo [ví dụ Catalog và Access của dự án](eymmanagement.md) trước khi áp dụng ví dụ Orders–Customers.

## Chọn luồng

| Yêu cầu | Luồng |
| --- | --- |
| Bắt đầu solution hoặc thiết lập kiến trúc nền | Khởi tạo |
| Thêm use case hoặc endpoint | Thêm mới |
| Sửa lỗi hay đổi hợp đồng, quyền, validation hoặc dữ liệu | Chỉnh sửa |
| Đổi cấu trúc mà giữ hành vi quan sát được | Refactor |
| Kiểm tra thiết kế hay mã hiện có | Review |

Với yêu cầu hỗn hợp, ghi rõ phần đổi hành vi và phần đổi cấu trúc. Hợp đồng cần kiểm tra gồm route, method, nguồn và tên tham số, status, JSON, header, OpenAPI, phân quyền, phạm vi dữ liệu, tác động ghi và hành vi khi gửi lại request.

## Khởi tạo

1. Chốt framework, package và provider theo repo đích. Tạo solution và bốn project `Domain`, `Application`, `Infrastructure`, `API`. Đặt các tham chiếu theo [mục lục skill](../vi.md).
2. Đặt module, Contracts, port, validators và MediatR pipeline ở Application. Đặt bất biến, entity và trạng thái ở Domain. Chuẩn bị interface thời gian UTC và định danh tác nhân đáng tin cậy.
3. Ở Infrastructure, cấu hình provider, scoped `DbContext`, repository, unit of work, Identity, phiên, quyền, audit và migration. Khởi tạo mã chức năng, action và role theo chính sách của dự án.
4. Ở API, dùng `Program.cs` làm nơi cấu hình DI, Serilog, exception middleware, ProblemDetails, xác thực và authorization. Map các nhóm endpoint Minimal API và metadata OpenAPI.
5. Áp dụng migration lên database phát triển hoặc kiểm thử. Chạy một lát cắt đủ bốn lớp. Kiểm tra một request hợp lệ, một lỗi validation, một ca bị từ chối quyền và bản ghi đọc lại từ database.

## Thêm mới hoặc chỉnh sửa

1. Nêu hành vi đích và các phần hợp đồng cần giữ. Kiểm tra trùng method/route, xác định caller, quyền chức năng và quyền theo tài nguyên nếu use case yêu cầu.
2. Viết ca kiểm chứng hành vi trước khi sửa. Với lỗi, tái hiện lỗi và xác định lớp sở hữu nguyên nhân trước khi chọn cách sửa.
3. Đi theo [API](api.md), [Application](application.md), [Domain](domain.md) và [Infrastructure](infrastructure.md). Dùng lại policy, mã quyền, module contract và interface có sẵn đáp ứng đúng yêu cầu.
4. Chạy lại qua điểm vào thực tế và đọc lại dữ liệu khi có thay đổi ghi. Kiểm tra lỗi dự kiến, UTC và người tạo/sửa, trạng thái, schema và migrations nếu liên quan.

## Refactor

1. Ghi mốc cho hợp đồng hiện tại, gồm các ca binding và validation, response lỗi, phân quyền, timestamp, tác động ghi và hành vi gửi lại.
2. Tìm tham chiếu từ caller, DI và serialization. Chạy build hoặc test phù hợp để lập mốc.
3. Thực hiện từng bước cấu trúc nhỏ. Khi di chuyển exception mapping, đối chiếu status, mã lỗi, header và JSON từng ca. Khi chuyển endpoint, giữ các thuộc tính binding và metadata tác động tới bên gọi. Xử lý mọi thay đổi hợp đồng có chủ đích trong luồng chỉnh sửa.
4. Chạy lại nhóm kiểm chứng ở bước 2. Với thay đổi schema hoặc truy vấn, kiểm tra thêm provider và dữ liệu hiện có.

## Review và bàn giao

Lần theo HTTP → Application → Domain và Infrastructure → response. Kiểm tra các chiều tham chiếu, giao tiếp qua Contracts, ai sở hữu predicate và lần lưu, quy tắc trạng thái và thông tin tạo/sửa, quyền theo action và tài nguyên, cùng status và body lỗi. Nêu kết quả kiểm chứng và phần chưa kiểm chứng.

Dùng các skill đang có trong môi trường theo công việc. `using-superpowers` chọn quy trình, `test-driven-development` hỗ trợ thay đổi hành vi, `csharp-refactoring` hỗ trợ refactor và `verification-before-completion` hỗ trợ bàn giao. Khi viết, sửa hoặc chạy test .NET, đọc skill kiểm thử phù hợp với test platform của repo.
