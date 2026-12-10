# Kế hoạch triển khai năm học, lớp học và phân ngành

Bản dịch tham khảo. [Bản tiếng Anh](plan.en.md) · [Đặc tả kỹ thuật tiếng Việt](spec.technical.vi.md)

QA viết và duyệt bộ kiểm thử chấp nhận trước khi senior developer triển khai. API CRUD dành cho quản trị viên có quyền danh mục. Bốn dự án chạy thật và một dự án kiểm thử dùng JWT Bearer và SQLite thực. Dùng .NET SDK 10.0.405 với runtime 10.0.16, MediatR, FluentValidation và xUnit v2/VSTest.

## Cấu trúc và phiên bản

Thư mục ban đầu chỉ có workflow và tài liệu. Tạo `EYMManagement.sln` dạng cổ điển để test host tìm thư mục dự án. `global.json` chọn SDK `10.0.405`, `rollForward` là `latestPatch` và `sdk.paths` là `[".dotnet", "$host$"]`. Các dự án dùng `net10.0`. Gói Microsoft và tool 10.0.16 đã được xác nhận phát hành trên NuGet, các gói còn lại có trong bộ nhớ đệm máy. [Metadata phát hành](https://builds.dotnet.microsoft.com/dotnet/release-metadata/10.0/releases.json)

| Dự án | Tham chiếu và gói trực tiếp |
|---|---|
| `src/EYMManagement.Domain/EYMManagement.Domain.csproj` | Không có |
| `src/EYMManagement.Application/EYMManagement.Application.csproj` | Domain, `MediatR` 12.5.0, `FluentValidation.DependencyInjectionExtensions` 12.2.0 |
| `src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj` | Application và Domain, `Microsoft.EntityFrameworkCore.Sqlite` và `Microsoft.EntityFrameworkCore.Design` 10.0.16, Design là private |
| `src/EYMManagement.Api/EYMManagement.Api.csproj` | Application và Infrastructure, `Microsoft.AspNetCore.Authentication.JwtBearer`, `Microsoft.AspNetCore.OpenApi`, private `Microsoft.EntityFrameworkCore.Design` 10.0.16, `Serilog.AspNetCore` 10.0.0 |
| `tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj` | API, `Microsoft.AspNetCore.Mvc.Testing` 10.0.16, `Microsoft.NET.Test.Sdk` 17.14.1, `xunit` 2.9.3, private `xunit.runner.visualstudio` 3.1.4 |
| `.config/dotnet-tools.json` | `dotnet-ef` cục bộ 10.0.16 |

## P1 — Bộ kiểm thử đỏ có thể chạy ở bước 7

- [ ] Dùng `dotnet new sln --name EYMManagement --format sln`, các mẫu `classlib`, `web`, `xunit` với `--framework net10.0 --no-restore`. Thêm năm dự án và cấu hình các tham chiếu, gói theo bảng. Xóa mã mẫu. API ban đầu chỉ dựng host và chạy với lớp `public partial Program`. Thêm `/.dotnet/`, `.artifacts/`, `bin/`, `obj/` và tệp SQLite cùng sidecar vào `.gitignore`.
- [ ] Đặt fixture, dữ liệu và bộ kiểm thử trong `tests/EYMManagement.Api.Tests/Acceptance/`. `CatalogApiFactory.cs` dùng `WebApplicationFactory<Program>` ở môi trường Production và DB tạm riêng. `TestIssuer.cs` chuẩn bị metadata OIDC/JWKS HTTPS giả qua kênh gọi lại, ký token kiểm thử bằng khóa RSA tạm. Test dùng xác thực và chính sách thật của ứng dụng. Fixture thay đổi vận chuyển metadata qua DI và cấu hình issuer, audience, kết nối trong bộ nhớ. Tắt pooling và đóng host/kết nối trước khi dọn tệp trên Windows.
- [ ] Viết các tình huống trong bảng. Thao tác qua endpoint và JSON thực. Đọc lại dữ liệu sau các yêu cầu bị từ chối. Đồng bộ thời điểm bắt đầu của hai yêu cầu độc lập khi kiểm chứng chạy đồng thời. Schema và audit có thể đọc trực tiếp từ SQLite. Bộ kiểm thử phải biên dịch, được phát hiện và chạy đến assertion quan sát hành vi thiếu, chẳng hạn chờ 201 và nhận 404 ở host ban đầu.
- [ ] Ghi lệnh, mã thoát, số lượng và assertion đỏ thực tế. Khóa `global.json`, tệp dự án test và thư mục `tests/EYMManagement.Api.Tests/Acceptance` qua `workflow.project.json`, dùng lệnh đầy đủ bên dưới. Tệp sinh ra ở `.artifacts/` hoặc thư mục tạm hệ thống. QA duyệt và mới thay đổi được khóa. Chạy `CheckTests` trước và sau triển khai.

| Tệp trong `Acceptance/` | Tiêu chí và ca kiểm thử |
|---|---|
| `AuthorizationTests.cs` | AC-01, AC-26. Kiểm tra mọi thao tác với token thiếu/sai, chỉ vai trò, chỉ quyền và cả hai. Kiểm tra không đổi dữ liệu. Token sai issuer, audience, khóa, hết hạn, subject thiếu/rỗng/lặp, hạn quá dài và sai loại phải bị từ chối. Kiểm tra thiếu cấu hình và challenge. |
| `AcademicYearTests.cs` | AC-02 tạo và đọc Location; AC-03 danh sách/chi tiết; AC-04 cập nhật; AC-05 tên trắng/trùng sau chuẩn hóa; AC-06 thiếu ngày hoặc đảo khoảng; AC-07 chồng lấn theo cả hai hướng, chung biên, trùng hoàn toàn và chứa; AC-08 một ngày và ngày kế tiếp; AC-15 giữ bản ghi phụ thuộc; AC-16 xóa vật lý; AC-17 năm không tồn tại. Thử cả tạo/sửa cho AC-05–08. |
| `ClassroomTests.cs` | AC-09 cùng mã khác năm; AC-10 thiếu/sai/trùng mã và tên trắng; AC-11 thiếu/sai năm; AC-12 chi tiết/danh sách/lọc qua các phân ngành; AC-13 đổi tên; AC-14 xóa lớp giữ năm; AC-17 lớp không tồn tại; AC-18 và AC-19 từ chối đổi nhận dạng; AC-20 cho trùng tên khi tạo/sửa; AC-21 trim/hoa thường; AC-23 phân ngành trong chi tiết; AC-24 chia sẻ phân ngành; AC-25 thiếu, null, sai, lặp hoặc nhiều phân ngành khi tạo/sửa; AC-32 chỉ đổi phân ngành. |
| `DivisionTests.cs` | AC-22 sinh ID và đọc; AC-27 danh sách/chi tiết; AC-28 đổi tên giữ liên kết; AC-29 thiếu/trắng/trùng tên khi tạo/sửa; AC-30 giữ dữ liệu phụ thuộc; AC-31 xóa phân ngành không có lớp học (mong đợi `204`), sau đó xác minh GET chi tiết với chính ID đó trả `404 resource_not_found` và GET danh sách trả `200` với danh sách không chứa ID đã xóa; AC-33 không tồn tại. |
| `PersistenceTests.cs` | AC-07 hai yêu cầu tạo và trường hợp tạo/sửa chồng lấn chỉ một yêu cầu thắng. AC-15 và AC-30 cho tạo lớp cạnh tranh với xóa bản ghi cha, kiểm tra không có bản ghi mồ côi. Kiểm tra migration, FK, chỉ mục duy nhất, Status và audit UTC/người thao tác. |

## P2 — Domain, migrations và lưu trữ

- [ ] Tạo `src/EYMManagement.Domain/Catalog/{AcademicYear,Classroom,Division,CatalogText,IAuditedRecord}.cs` với hàm tạo/materialization, setter hạn chế và toán tử nghiệp vụ cho cập nhật, sử dụng `DateOnly` và khóa chuẩn hóa của đặc tả.
- [ ] Tạo `src/EYMManagement.Application/Catalog/Contracts/{CatalogDtos,ICatalogRepository,IUnitOfWork,ICurrentActor,CatalogErrors}.cs`. Repository trả projection no-tracking và bản ghi tracked để ghi. Giao dịch có `BeginWriteAsync`, `SaveChangesAsync`, `CommitAsync` và dispose bất đồng bộ. Application gửi biểu thức và quản lý mã lỗi nghiệp vụ.
- [ ] Tạo `src/EYMManagement.Infrastructure/Persistence/{CatalogDbContext,CatalogDbContextFactory,CatalogModel,CatalogRepository,SqliteUnitOfWork,AuditSaveChangesInterceptor}.cs` và `src/EYMManagement.Infrastructure/DependencyInjection.cs`. Mở một kết nối, bắt đầu giao dịch immediate, liên kết EF bằng `UseTransactionAsync`, đóng kết nối khi xong. Triển khai khóa, chỉ mục, ràng buộc, ánh xạ lỗi và audit theo đặc tả.
- [ ] Sinh initial migration, designer và snapshot trong `src/EYMManagement.Infrastructure/Persistence/Migrations/`. Factory thiết kế dùng chung mô hình EF và không cần khởi động API hoặc dùng bí mật.

## P3 — Use case và điểm truy cập API

- [ ] Triển khai `src/EYMManagement.Application/Catalog/{AcademicYearUseCases,ClassroomUseCases,DivisionUseCases,CatalogValidationBehavior}.cs` và `src/EYMManagement.Application/DependencyInjection.cs`. Kiểm tra hình dạng bằng FluentValidation trong MediatR. Bắt đầu giao dịch trước khi kiểm tra dữ liệu phụ thuộc/chồng lấn/trùng, loại bản ghi hiện hành khỏi phép so sánh khi sửa, lưu một lần và commit.
- [ ] Triển khai `src/EYMManagement.Api/{Program.cs,appsettings.json}`, `src/EYMManagement.Api/Catalog/{AcademicYearRequests,ClassroomRequests,DivisionRequests,AcademicYearEndpoints,ClassroomEndpoints,DivisionEndpoints}.cs` và `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs`. Mỗi thao tác khai báo nguồn dữ liệu, gọi handler qua DI rồi gửi `ISender`. Ánh xạ Problem Details tập trung, bảo toàn challenge, dùng Serilog cho phương thức/đường dẫn/trạng thái/thời gian/trace, công bố OpenAPI ở Development.
- [ ] Triển khai `src/EYMManagement.Api/Security/{CatalogAuthOptions,CatalogAuthorization,CurrentActor}.cs`. Xác minh cấu hình, đăng ký JWT, áp chính sách cho nhóm đường dẫn chung, bật khóa ngoại và chạy migration trước khi lắng nghe. Ghi cách chạy, SDK/runtime đã cập nhật, issuer và thời hạn thu hồi trong `src/EYMManagement.Api/README.md`.

## P4 — Xác minh

- [ ] Chạy kiểm tra mô hình và kiểm thử đầy đủ. Kiểm tra cảnh báo gói, audit, mã lỗi và nhật ký không chứa token/dữ liệu danh mục. Chạy lại kiểm tra khóa và lưu lệnh, mã thoát, số lượng, thay đổi và bằng chứng cho Converge.

Chạy lệnh tại thư mục gốc trong PowerShell. Dùng SDK/runtime đã cập nhật từ máy hoặc ZIP SDK Windows chính thức, xác minh SHA-512 rồi giải nén vào `.dotnet`. Với bản cục bộ, thêm đường dẫn tuyệt đối này vào đầu `PATH`, đặt `DOTNET_ROOT` và dùng `dotnet --version` cùng `dotnet --list-runtimes` để xác minh SDK 10.0.405 và hai runtime 10.0.16 hoặc bản vá mới hơn.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --list-tests
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action CheckTests -FeatureId academic-years-classrooms
dotnet restore EYMManagement.sln --artifacts-path .artifacts
dotnet list EYMManagement.sln package --vulnerable --include-transitive
dotnet tool restore
dotnet tool run dotnet-ef -- migrations add InitialCatalog --project src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj --startup-project src/EYMManagement.Api/EYMManagement.Api.csproj --output-dir Persistence/Migrations
dotnet tool run dotnet-ef -- migrations has-pending-model-changes --project src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj --startup-project src/EYMManagement.Api/EYMManagement.Api.csproj
```

Lệnh phát hiện kiểm thử thoát 0 và có ca kiểm thử. Lệnh đầy đủ phải thoát 1 với assertion chức năng khi chưa triển khai, rồi thoát 0 với ít nhất một ca và không có lỗi hoặc bỏ qua sau triển khai. Kiểm tra khóa thoát 0 nếu các đầu vào vẫn hợp lệ. Khôi phục gói, sinh migration, kiểm tra mô hình phải thoát 0 và danh sách gói không có cảnh báo lỗ hổng đã biết. Chỉ sinh migration một lần. Trước khi triển khai thật, khởi động service với issuer đã cấu hình và DB ghi được, xác minh một lượt đọc được phép và một lượt đọc bị từ chối. Bộ kiểm thử cục bộ không cần issuer thật.
