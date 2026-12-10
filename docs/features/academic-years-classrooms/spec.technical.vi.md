# Đặc tả kỹ thuật — Năm học, lớp học và phân ngành

Bản dịch tham khảo. [Bản tiếng Anh](spec.technical.en.md) · [Kế hoạch tiếng Việt](plan.vi.md)

## Hợp đồng HTTP

Mọi đường dẫn nằm dưới `/api/catalog`. API sinh UUID khác rỗng cho mỗi tài nguyên. Với lớp học, `id` là mã định danh kỹ thuật của tài nguyên, còn `classCode` là mã nghiệp vụ do quản trị viên nhập, có phạm vi theo `academicYearId`.

| Phương thức | Đường dẫn | Đầu vào | Thành công |
|---|---|---|---|
| GET | `/{resource}` | Tham số truy vấn tùy chọn `academicYearId` chỉ dành cho `/classrooms` | `200`, mảng JSON, trả `[]` khi không có kết quả |
| GET | `/{resource}/{id:guid}` | `id` trên đường dẫn | `200`, JSON tài nguyên |
| POST | `/{resource}` | JSON tạo theo tài nguyên | `201`, JSON tài nguyên và `Location` trỏ đến chi tiết |
| PUT | `/{resource}/{id:guid}` | `id` trên đường dẫn và JSON cập nhật | `200`, JSON tài nguyên cập nhật |
| DELETE | `/{resource}/{id:guid}` | `id` trên đường dẫn | `204`, không có nội dung |

| Đoạn đường dẫn | Trường POST | Trường PUT | Trường phản hồi |
|---|---|---|---|
| `academic-years` | `name, startDate, endDate` | `name, startDate, endDate` | `id, name, startDate, endDate` |
| `classrooms` | `academicYearId, classCode, name, divisionId` | `name, divisionId` | `id, academicYearId, classCode, name, divisionId` |
| `divisions` | `name` | `name` | `id, name` |

Mọi trường đầu vào liệt kê ở trên đều bắt buộc. Khi chỉ đổi phân ngành, gửi tên lớp hiện tại cùng `divisionId` mới. Phản hồi xác định phân ngành bằng ID. Ngày dùng chuỗi `yyyy-MM-dd` và ánh xạ vào `DateOnly` có thể nhận null tại lớp tiếp nhận. UUID dùng chuỗi JSON. Danh sách năm và phân ngành sắp theo tên chuẩn hóa rồi ID; danh sách lớp theo ID năm, mã lớp chuẩn hóa rồi ID. Nếu lọc bằng một UUID năm hợp lệ, khác rỗng nhưng không tồn tại, trả `200 []`.

Khai báo nguồn dữ liệu bằng `[AsParameters]`. Thiếu nội dung, JSON sai cú pháp, kiểu trường sai, trường lạ (kể cả `academicYearId` hoặc `classCode` trên PUT lớp học), thuộc tính trùng kể cả khác hoa thường, bộ lọc sai định dạng/lặp/rỗng, hay mảng thay cho một phân ngành đều trả `400 binding_failed`. JSON dùng tên camel case, phân biệt chữ hoa thường và bật các tùy chọn .NET 10 để cấm trường lạ và trùng. Nhận các giá trị thô của bộ lọc dưới dạng mảng để phân biệt thiếu, một giá trị và lặp. UUID sai định dạng trên đường dẫn trả `404 route_not_found`. ID hợp lệ không tìm thấy, gồm UUID rỗng, trả `404 resource_not_found` cho GET chi tiết, PUT hợp lệ và DELETE. Kiểm tra quyền trước khi đọc dữ liệu đầu vào hoặc truy cập bản ghi.

| Mã HTTP | `code` | Điều kiện |
|---|---|---|
| 400 | `validation_failed` | Chuỗi bắt buộc thiếu/null/trắng, ngày thiếu/null/đảo thứ tự, năm hoặc phân ngành thiếu/null/UUID rỗng/không tồn tại, hoặc UUID rỗng trong bộ lọc. `errors` dùng tên trường JSON. |
| 401 | `unauthenticated` | Thiếu token hoặc token không hợp lệ. Giữ `WWW-Authenticate`. |
| 403 | `forbidden` | Token hợp lệ nhưng thiếu một trong hai quyền yêu cầu. |
| 404 | `resource_not_found` / `route_not_found` | Không có tài nguyên hoặc không khớp đường dẫn tương ứng. |
| 409 | `duplicate_name` / `duplicate_class_code` | Khóa chuẩn hóa trùng. |
| 409 | `overlapping_academic_year` | Hai năm học có ít nhất một ngày chung. |
| 409 | `resource_in_use` | Năm hoặc phân ngành vẫn còn lớp học. |
| 415 | `unsupported_media_type` | Kiểu nội dung không thể đọc như JSON. |
| 503 | `storage_busy` | Chờ khóa SQLite quá hạn. Yêu cầu không lưu thay đổi. |
| 500 | `server_error` | Lỗi bất ngờ, phản hồi chung. |

Lỗi dùng `application/problem+json` gồm `type` (`/problems/{code}`), `title`, `status`, `code`, `traceId` và `errors` khi phù hợp. Phản hồi lỗi và nhật ký yêu cầu không chứa thông tin xác thực, SQL, đường dẫn DB, nội dung gốc hay dữ liệu tài nguyên. Hủy trước commit thì rollback. Ngắt kết nối sau commit giữ bản ghi đã lưu. OpenAPI khai báo đường dẫn, tham số, JSON, kết quả, lỗi và Bearer, chỉ cung cấp tài liệu ở Development.

## Xác thực, phân quyền và triển khai

Dùng ASP.NET Core JWT Bearer, lấy metadata OIDC qua HTTPS. Yêu cầu cấu hình trước khi khởi động `CatalogAuth:Authority` (URL HTTPS chính xác của issuer) và `CatalogAuth:Audience` (định danh API). So sánh issuer chính xác theo ordinal, không bỏ qua dấu gạch chéo cuối audience. Kiểm tra chữ ký theo khóa công bố, thuật toán RS256, kiểu access token RFC 9068 (`at+jwt` hoặc `application/at+jwt`), hạn không có clock skew và thời gian từ `iat` đến `exp` lớn hơn 0, tối đa năm phút. Từ chối `iat` trong tương lai. Token hợp lệ có đúng một `sub` không trắng, dùng làm định danh người thao tác. Tắt ánh xạ claim và lưu token.

Một chính sách áp dụng cho cả 15 endpoint. Đòi hỏi đồng thời claim `https://eymmanagement.example/roles` có giá trị `Administrator` và claim `permissions` có giá trị `catalog:manage`, so sánh ordinal. Mảng chuỗi đã ký được đọc dưới dạng từng claim. Thiếu một điều kiện trả 403. Thiếu cấu hình khiến API không khởi động. Không lấy được metadata hoặc khóa đáng tin cậy thì từ chối token. Phục vụ API qua HTTPS và giữ issuer, audience ổn định.

Triển khai được với Auth0 bằng cách đăng ký resource server RS256, chọn hồ sơ RFC 9068 có quyền RBAC, đặt hạn 300 giây, định nghĩa `catalog:manage` và cấp vai trò và quyền tại issuer. Action hậu đăng nhập chép `event.authorization.roles` do máy chủ quản lý vào claim access token cho audience của API. Client phù hợp lấy token qua Authorization Code với PKCE. Cấu hình `CatalogAuth__Authority` và `CatalogAuth__Audience` từ tenant. Máy chủ tài nguyên không cần bí mật client hoặc khóa ký riêng. [Cấu hình token](https://auth0.com/docs/get-started/apis/enable-role-based-access-control-for-apis) · [Action cho vai trò](https://support.auth0.com/center/s/article/add-roles-and-permissions-to-the-id-token-using-actions)

Issuer quản lý tài khoản, phiên và vai trò. API dùng thông tin quyền đã ký, có hạn, và không thêm Identity, kho phiên, bảng quyền hoặc endpoint đăng nhập cục bộ. Việc thu hồi quyền có hiệu lực với API khi token đã cấp hết hạn, tối đa năm phút. Không có ngoại lệ cho quản trị viên.

## Kiến trúc, dữ liệu và tính nguyên tử

- Bốn dự án `EYMManagement.Domain`, `EYMManagement.Application`, `EYMManagement.Infrastructure`, `EYMManagement.Api`. Domain quản lý bất biến. Application quản lý use case MediatR, DTO, FluentValidation, điều kiện truy vấn và thứ tự. Infrastructure quản lý lưu trữ EF Core, migration và audit. API quản lý HTTP, DTO truyền tải và JWT. Tham chiếu Application → Domain, Infrastructure → Application/Domain, API → Application/Infrastructure.
- Lưu giá trị hiển thị đã trim, giữ hoa thường ban đầu. Lưu khóa so sánh nhị phân bằng `Trim().ToUpperInvariant()` cho tên năm, tên phân ngành, mã lớp. Chỉ mục duy nhất theo tên năm, tên phân ngành và `(AcademicYearId, ClassCodeKey)`. Tên lớp được trùng. SQLite lưu ngày dạng ISO với ánh xạ `DateOnly`, ràng buộc `EndDate >= StartDate`.
- Khóa ngoại năm và phân ngành của lớp bắt buộc, dùng `ON DELETE RESTRICT`, luôn bật `ForeignKeys=true`. Có chỉ mục `DivisionId`. Tên và phân ngành của lớp có thể sửa cùng nhau, năm và mã lớp cố định sau khi tạo.
- Mỗi thực thể có `Status` với giá trị `Active`, `CreatedAt`, `UpdatedAt`, `CreatedBy`, `UpdatedBy`. Lưu `DateTime` UTC và subject xác thực. EF interceptor lấy một mốc giờ từ `TimeProvider` và định danh người thao tác, ghi audit tạo và cập nhật giống nhau khi thêm, giữ audit tạo khi sửa. Xóa vật lý.
- Một `CatalogDbContext` scoped dùng chung cho repository và unit of work. Đọc dùng no-tracking, ghi dùng thực thể tracked. Mọi ghi mở `SqliteConnection.BeginTransaction(deferred: false)` và dùng chung kết nối EF trước khi tra cứu. Kiểm tra giao nhau gồm cả biên (`other.StartDate <= candidate.EndDate && candidate.StartDate <= other.EndDate`), loại bản ghi đang sửa, kiểm tra trùng và phụ thuộc, gọi `IUnitOfWork.SaveChangesAsync(ct)` đúng một lần rồi commit. Các yêu cầu trên cùng tệp DB được tuần tự hóa, kể cả giữa các tiến trình. Rollback khi lỗi. Ánh xạ lỗi trùng và ràng buộc FK đã biết sang mã xung đột; `BUSY`/`LOCKED` quá hạn trả `503 storage_busy`. Dùng `DefaultTimeout=5` giây. [Giao dịch SQLite](https://learn.microsoft.com/dotnet/standard/data/sqlite/transactions)
- Infrastructure chứa migration đầu tiên và snapshot. API xác minh cấu hình và áp dụng migration trước khi nhận yêu cầu qua `ConnectionStrings:Catalog`. Một dịch vụ API dùng tệp SQLite cục bộ trên volume có thể ghi. Dừng tiến trình ghi khác khi chạy migration, sao lưu trước nâng cấp, giới hạn quyền tệp. Thay đổi danh mục qua API. Kiểm thử dùng cùng provider, migration và đường khởi động với tệp tạm riêng.

## Kiểm chứng nghiệp vụ

| Hợp đồng | Tiêu chí | Bằng chứng |
|---|---|---|
| TC-01 | AC-01, AC-26 | Chạy mọi thao tác với JWT Bearer thật trên các bộ quyền. Từ chối không lộ hay sửa dữ liệu. |
| TC-02 | AC-02, AC-03, AC-04 | Tạo có Location, đọc lại ngày, danh sách/chi tiết, sửa hợp lệ cùng ID. |
| TC-03 | AC-05, AC-06, AC-07, AC-08 | Kiểm tra tên, ngày, chồng lấn, trùng biên, chứa nhau, một ngày và ngày liền sau trên cả tạo/sửa. Kiểm tra dữ liệu sau lỗi và chỉ một yêu cầu chồng lấn thắng. |
| TC-04 | AC-09, AC-10, AC-11, AC-12, AC-20, AC-21 | Tạo qua nhiều năm, từ chối dữ liệu sai hoặc mã trùng, danh sách có/không lọc, chi tiết và tên lớp trùng. |
| TC-05 | AC-13, AC-18, AC-19, AC-25, AC-32 | Sửa tên và phân ngành, từ chối đổi định danh/phân ngành sai, đối chiếu cả bản ghi sau lỗi. |
| TC-06 | AC-14, AC-15, AC-16, AC-17 | Xóa vật lý, bảo toàn quan hệ và hành vi khi thiếu năm/lớp. |
| TC-07 | AC-22, AC-23, AC-24, AC-27, AC-28, AC-29, AC-30, AC-31, AC-33 | CRUD phân ngành, tên duy nhất, chia sẻ phân ngành, giữ liên kết khi đổi tên, chặn xóa và xử lý ID không tồn tại. |
| TC-08 | AC-01, AC-07, AC-15, AC-26, AC-30 | Khởi động an toàn, kiểm tra schema/audit trên provider thật, tạo xung đột đồng thời và kiểm tra DB. |
