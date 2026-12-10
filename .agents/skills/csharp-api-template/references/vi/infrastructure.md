# Infrastructure

Infrastructure triển khai interface của [Application](application.md) bằng EF Core hoặc tích hợp bên ngoài. Cấu hình provider, mappings, migrations, Identity, session store và DI. Các thao tác dữ liệu dùng chung nhận predicate, thứ tự, phân trang và projection từ Application. Tên và triển khai repository phản ánh primitive lưu trữ, còn tiêu chí nghiệp vụ được viết trong use case của Application.

## EF Core và đơn vị lưu

- Đăng ký `DbContext` theo scope. Repository và `IUnitOfWork` của một use case dùng chung context. Chỉ unit of work lưu thay đổi nghiệp vụ theo thời điểm Application gọi.
- Dùng `AsNoTracking()` khi đọc. Dùng truy vấn có tracking khi command cần sửa entity. Thực thi biểu thức và materialize trong Infrastructure. Kiểm tra khả năng dịch trên provider của dự án.
- Áp dụng sắp xếp trước `Skip/Take`. Phân trang cần một thứ tự ổn định. Projection định hình DTO trước khi đọc ra khỏi database.
- Với ví dụ Orders, map `Id`, `CustomerId` và `Version` rõ ràng. Dùng `IsConcurrencyToken()` cho `Version`. Map `DbUpdateConcurrencyException` sang lỗi `UseCaseConflictException` của Application ở điểm lưu. Các lỗi ghi bất ngờ giữ nguyên để middleware ghi log và trả thông báo chung.
- Dùng transaction cho use case thật sự có nhiều lần lưu cần commit cùng nhau. Khi provider bật retry, chạy toàn bộ transaction qua execution strategy phù hợp.

```csharp
public sealed class EfRepository<TEntity>(DbContext db)
    : IReadRepository<TEntity>, IWriteRepository<TEntity> where TEntity : class
{
    public Task<TEntity?> FirstOrDefaultAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        db.Set<TEntity>().AsNoTracking().FirstOrDefaultAsync(predicate, ct);

    public Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        db.Set<TEntity>().AsNoTracking().AnyAsync(predicate, ct);

    public Task<TEntity?> FirstOrDefaultForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        db.Set<TEntity>().AsTracking().FirstOrDefaultAsync(predicate, ct);

    public async Task<IReadOnlyList<TProjection>> ReadPageAsync<TSort, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TProjection>> selector,
        int offset, int limit, CancellationToken ct) =>
        await db.Set<TEntity>().AsNoTracking().Where(predicate).OrderBy(sort)
            .Skip(offset).Take(limit).Select(selector).ToListAsync(ct);
}

public sealed class EfUnitOfWork(DbContext db) : IUnitOfWork
{
    public async Task<int> SaveChangesAsync(CancellationToken ct)
    {
        try
        {
            return await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new UseCaseConflictException("Dữ liệu đã thay đổi.", ex);
        }
    }
}
```

## Trạng thái và trường theo dõi tạo, sửa

Map `Status`, `CreatedAt`, `UpdatedAt`, `CreatedBy` và `UpdatedBy` cho mọi entity lưu thành bản ghi riêng do dự án quản lý. Ví dụ dùng `DateTimeOffset` UTC và ID tác nhân dạng chuỗi. Khi tạo, ghi cả hai cặp theo dõi với cùng giá trị. Khi cập nhật, giữ thông tin tạo và ghi thông tin sửa trong cùng câu lệnh hoặc transaction với thay đổi. `Status` ban đầu và chuyển trạng thái đến từ nghiệp vụ của entity.

Dùng cơ chế dùng chung tại điểm lưu của EF Core, như interceptor hoặc override context, cho mọi context liên quan kể cả Identity. Đăng ký theo lifetime tương thích với actor và clock.

```csharp
public sealed class AuditSaveChangesInterceptor(ICurrentActor actor, IUtcClock clock)
    : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData, InterceptionResult<int> result)
    {
        Apply(eventData.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Apply(eventData.Context);
        return ValueTask.FromResult(result);
    }

    private void Apply(DbContext? db)
    {
        if (db is null)
            return;

        var utcNow = clock.UtcNow.ToUniversalTime();
        foreach (var entry in db.ChangeTracker.Entries<IAuditedRecord>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Property(x => x.CreatedAt).CurrentValue = utcNow;
                entry.Property(x => x.CreatedBy).CurrentValue = actor.Id;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Property(x => x.CreatedAt).IsModified = false;
                entry.Property(x => x.CreatedBy).IsModified = false;
            }
            else
            {
                continue;
            }

            entry.Property(x => x.UpdatedAt).CurrentValue = utcNow;
            entry.Property(x => x.UpdatedBy).CurrentValue = actor.Id;
        }
    }
}
```

Gán tường minh các trường audit trong `ExecuteUpdate`, bulk import, seed chạy bằng migration hoặc SQL trực tiếp. Các lệnh này chạy ngoài đường `SaveChanges`. Lấy UTC và người thực hiện tại cùng thao tác. Migration trên dữ liệu cũ giữ audit hiện có, ghi rõ cách điền giá trị thiếu bằng dữ liệu lịch sử hoặc mốc migration và tác nhân hệ thống, rồi áp ràng buộc bắt buộc. [EF Core interceptors](https://learn.microsoft.com/en-us/ef/core/logging-events-diagnostics/interceptors) · [EF Core ExecuteUpdate](https://learn.microsoft.com/en-us/ef/core/saving/execute-insert-update-delete)

## Identity, phiên và schema quyền

Dùng `UserManager`, `SignInManager` và `RoleManager` qua adapter. Khi tạo tài khoản rồi gán role, thực hiện trong một transaction trên cùng Identity context nếu hai lời gọi tự lưu. Nếu gán role lỗi, rollback toàn bộ. Dùng cùng cơ chế audit cho các lần lưu của Identity. Ánh xạ entity role tùy chỉnh của Identity vào `Roles` và dùng bảng user–role của Identity để xác định role hiện hành. Với các entity liên kết dự án quản lý, khai báo kiểu và ánh xạ rõ ràng để áp dụng audit.

| Bảng | Khóa và ý nghĩa |
| --- | --- |
| `Function` | `Id`, `Code` duy nhất. Đại diện chức năng, ví dụ `Orders`. |
| `SystemAction` | `Id`, `Code` duy nhất. Đại diện thao tác, ví dụ `Update`. |
| `ActionInFuction` | `Id`, FK `FunctionId`, FK `SystemActionId`. Cặp chức năng–thao tác duy nhất. |
| `Roles` | Bảng role Identity, khóa `Id`. |
| `Permission` | FK `RoleId`, FK `ActionInFuctionId`. Cặp khóa duy nhất, biểu diễn một lần cấp quyền. |

Bổ sung năm trường bắt buộc cho các bảng trên. Seed mã ổn định trùng với hằng dùng trong attribute và kiểm tra lần seed lặp. Tra cứu user, role, chức năng, thao tác, liên kết và grant hiện hành từ DB. Chỉ dùng role và bản ghi đang hoạt động. Lấy quyền theo cặp chức năng–thao tác. Trả dữ liệu cho quyết định của Application và API. Admin có thể bỏ qua yêu cầu có grant khi endpoint cho phép, với điều kiện tài khoản, role Admin và cặp chức năng–thao tác đều đang hoạt động. [Ánh xạ bảng Identity](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/customize-identity-model)

Dự án chọn issuer OAuth 2.0/OpenID Connect tích hợp Identity. Khi phát token, liên kết định danh tài khoản `sub` và định danh phiên `sid` hoặc claim tương đương. Lưu trạng thái phiên dùng chung giữa các instance. Đổi trạng thái phiên hiện tại và thu hồi refresh token cùng phạm vi phiên khi logout. API kiểm tra session ID thuộc đúng tài khoản và còn hoạt động trên mỗi request JWT. Issuer áp dụng cùng kiểm tra trước khi chấp nhận refresh. Kiểm chứng token của phiên khác vẫn hoạt động và request tiếp theo của phiên đã logout bị từ chối. [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009.html#section-3)

Kiểm chứng dữ liệu bằng provider thực hoặc cùng provider trong môi trường test. Kiểm tra dịch biểu thức, thứ tự phân trang, lưu một lần, bản ghi bị từ chối giữ nguyên, UTC và người tạo/sửa, seed chạy lặp, transaction tài khoản và các ca thu hồi phiên/quyền.
