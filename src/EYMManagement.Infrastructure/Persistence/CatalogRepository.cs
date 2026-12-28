using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class CatalogRepository<TEntity>(CatalogDbContext db) : ICatalogRepository<TEntity> where TEntity : class
{
    private const string VietnameseSearchCollation = "Latin1_General_100_CI_AI";
    private const string LikeEscape = "\\";

    public Task<IReadOnlyList<TProjection>> ListAsync<TSort, TTie, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TTie>> tie,
        Expression<Func<TEntity, Guid>> id,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct)
    {
        var ordered = Ordered(predicate, sort, tie, id);
        return SqlServerUnitOfWork.MapAsync(
            async () => (IReadOnlyList<TProjection>)await ordered.Select(projection).ToListAsync(ct), ct);
    }

    public async Task<PageFiltered<TProjection>> PageAsync<TSort, TTie, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TTie>> tie,
        Expression<Func<TEntity, Guid>> id,
        Expression<Func<TEntity, TProjection>> projection,
        CatalogPage page,
        CancellationToken ct)
    {
        var filtered = db.Set<TEntity>().AsNoTracking().Where(predicate);
        var totalCount = await SqlServerUnitOfWork.MapAsync(() => filtered.LongCountAsync(ct), ct);
        var items = await SqlServerUnitOfWork.MapAsync(
            async () => (IReadOnlyList<TProjection>)await Ordered(predicate, sort, tie, id)
                .Skip(page.Offset).Take(page.Size).Select(projection).ToListAsync(ct), ct);
        return new PageFiltered<TProjection>(items, page.Number, page.Size, totalCount);
    }

    public async Task<PageFiltered<TProjection>> PageFilteredAsync<TFilter, TProjection>(
        TFilter filter,
        CatalogPage page,
        CancellationToken ct)
    {
        object result = filter switch
        {
            ChildPageFilter childFilter => await PageChildrenAsync(childFilter, page, ct),
            CatechistPageFilter catechistFilter => await PageCatechistsAsync(catechistFilter, page, ct),
            ClassroomPageFilter classroomFilter => await PageClassroomsAsync(classroomFilter, page, ct),
            _ => throw new NotSupportedException($"Unsupported catalog page filter '{typeof(TFilter).Name}'.")
        };
        return (PageFiltered<TProjection>)result;
    }

    private async Task<PageFiltered<ChildDto>> PageChildrenAsync(
        ChildPageFilter filter,
        CatalogPage page,
        CancellationToken ct)
    {
        var query = db.Set<Child>().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = BuildVietnameseSearchPattern(filter.Search);
            query = query.Where(c => EF.Functions.Like(
                EF.Functions.Collate(
                    ((c.SaintName ?? "") + " " + c.SurnameAndMiddleName + " " + c.GivenName)
                        .Replace("đ", "d")
                        .Replace("Đ", "D"),
                    VietnameseSearchCollation),
                pattern,
                LikeEscape));
        }

        if (filter.BornFrom is { } bornFrom)
            query = query.Where(c => c.DateOfBirth >= bornFrom);

        if (filter.BornTo is { } bornTo)
            query = query.Where(c => c.DateOfBirth <= bornTo);

        var totalCount = await SqlServerUnitOfWork.MapAsync(() => query.LongCountAsync(ct), ct);
        var ordered = filter.Sort switch
        {
            ChildSort.NameDesc => query
                .OrderByDescending(c => c.GivenName)
                .ThenByDescending(c => c.SurnameAndMiddleName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            ChildSort.BirthDateAsc => query
                .OrderBy(c => c.DateOfBirth)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            ChildSort.BirthDateDesc => query
                .OrderByDescending(c => c.DateOfBirth)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            _ => query
                .OrderBy(c => c.GivenName)
                .ThenBy(c => c.SurnameAndMiddleName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id))
        };

        var items = await SqlServerUnitOfWork.MapAsync(
            async () => (IReadOnlyList<ChildDto>)await ordered
                .Skip(page.Offset)
                .Take(page.Size)
                .Select(c => new ChildDto(
                    c.Id, c.SaintName, c.SurnameAndMiddleName, c.GivenName, c.DateOfBirth, c.ParentPhone))
                .ToListAsync(ct),
            ct);
        return new PageFiltered<ChildDto>(items, page.Number, page.Size, totalCount);
    }

    private async Task<PageFiltered<CatechistDto>> PageCatechistsAsync(
        CatechistPageFilter filter,
        CatalogPage page,
        CancellationToken ct)
    {
        var query = db.Set<Catechist>().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = BuildVietnameseSearchPattern(filter.Search);
            query = query.Where(c => EF.Functions.Like(
                EF.Functions.Collate(
                    ((c.SaintName ?? "") + " " + c.SurnameAndMiddleName + " " + c.GivenName)
                        .Replace("đ", "d")
                        .Replace("Đ", "D"),
                    VietnameseSearchCollation),
                pattern,
                LikeEscape));
        }

        if (filter.BornFrom is { } bornFrom)
            query = query.Where(c => c.DateOfBirth >= bornFrom);

        if (filter.BornTo is { } bornTo)
            query = query.Where(c => c.DateOfBirth <= bornTo);

        var totalCount = await SqlServerUnitOfWork.MapAsync(() => query.LongCountAsync(ct), ct);
        var ordered = filter.Sort switch
        {
            CatechistSort.SaintNameAsc => query
                .OrderBy(c => c.SaintName == null || c.SaintName.Trim() == "" ? 1 : 0)
                .ThenBy(c => c.SaintName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.SaintNameDesc => query
                .OrderBy(c => c.SaintName == null || c.SaintName.Trim() == "" ? 1 : 0)
                .ThenByDescending(c => c.SaintName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.SurnameAsc => query
                .OrderBy(c => c.SurnameAndMiddleName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.SurnameDesc => query
                .OrderByDescending(c => c.SurnameAndMiddleName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.GivenNameAsc => query
                .OrderBy(c => c.GivenName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.GivenNameDesc => query
                .OrderByDescending(c => c.GivenName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.BirthDateAsc => query
                .OrderBy(c => c.DateOfBirth)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            CatechistSort.BirthDateDesc => query
                .OrderByDescending(c => c.DateOfBirth)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id)),
            _ => query
                .OrderBy(c => c.GivenName)
                .ThenBy(c => c.SurnameAndMiddleName)
                .ThenBy(c => CatalogGuidSort.Canonical(c.Id))
        };

        var items = await SqlServerUnitOfWork.MapAsync(
            async () => (IReadOnlyList<CatechistDto>)await ordered
                .Skip(page.Offset)
                .Take(page.Size)
                .Select(c => new CatechistDto(
                    c.Id, c.SaintName, c.SurnameAndMiddleName, c.GivenName, c.DateOfBirth))
                .ToListAsync(ct),
            ct);
        return new PageFiltered<CatechistDto>(items, page.Number, page.Size, totalCount);
    }

    private async Task<PageFiltered<ClassroomDto>> PageClassroomsAsync(
        ClassroomPageFilter filter,
        CatalogPage page,
        CancellationToken ct)
    {
        var query = db.Set<Classroom>().AsNoTracking();
        if (filter.AcademicYearId is { } academicYearId)
            query = query.Where(r => r.AcademicYearId == academicYearId);

        if (filter.DivisionId is { } divisionId)
            query = query.Where(r => r.DivisionId == divisionId);

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = BuildVietnameseSearchPattern(filter.Search);
            query = query.Where(r =>
                EF.Functions.Like(
                    EF.Functions.Collate(r.ClassCode.Replace("đ", "d").Replace("Đ", "D"), VietnameseSearchCollation),
                    pattern,
                    LikeEscape) ||
                EF.Functions.Like(
                    EF.Functions.Collate(r.Name.Replace("đ", "d").Replace("Đ", "D"), VietnameseSearchCollation),
                    pattern,
                    LikeEscape));
        }

        var totalCount = await SqlServerUnitOfWork.MapAsync(() => query.LongCountAsync(ct), ct);

        IReadOnlyList<ClassroomDto> items;
        if (filter.Sort is ClassroomSort.AcademicYearAsc or ClassroomSort.AcademicYearDesc)
        {
            var joined = from room in query
                         join year in db.Set<AcademicYear>().AsNoTracking() on room.AcademicYearId equals year.Id
                         select new { Room = room, YearName = year.Name };
            var ordered = filter.Sort == ClassroomSort.AcademicYearDesc
                ? joined.OrderByDescending(x => x.YearName).ThenBy(x => CatalogGuidSort.Canonical(x.Room.Id))
                : joined.OrderBy(x => x.YearName).ThenBy(x => CatalogGuidSort.Canonical(x.Room.Id));
            items = await SqlServerUnitOfWork.MapAsync(
                async () => (IReadOnlyList<ClassroomDto>)await ordered
                    .Skip(page.Offset)
                    .Take(page.Size)
                    .Select(x => new ClassroomDto(
                        x.Room.Id, x.Room.AcademicYearId, x.Room.ClassCode, x.Room.Name, x.Room.DivisionId))
                    .ToListAsync(ct),
                ct);
        }
        else if (filter.Sort is ClassroomSort.DivisionAsc or ClassroomSort.DivisionDesc)
        {
            var joined = from room in query
                         join division in db.Set<Division>().AsNoTracking() on room.DivisionId equals division.Id
                         select new { Room = room, DivisionName = division.Name };
            var ordered = filter.Sort == ClassroomSort.DivisionDesc
                ? joined.OrderByDescending(x => x.DivisionName).ThenBy(x => CatalogGuidSort.Canonical(x.Room.Id))
                : joined.OrderBy(x => x.DivisionName).ThenBy(x => CatalogGuidSort.Canonical(x.Room.Id));
            items = await SqlServerUnitOfWork.MapAsync(
                async () => (IReadOnlyList<ClassroomDto>)await ordered
                    .Skip(page.Offset)
                    .Take(page.Size)
                    .Select(x => new ClassroomDto(
                        x.Room.Id, x.Room.AcademicYearId, x.Room.ClassCode, x.Room.Name, x.Room.DivisionId))
                    .ToListAsync(ct),
                ct);
        }
        else
        {
            var ordered = filter.Sort switch
            {
                ClassroomSort.CodeAsc => query
                    .OrderBy(r => r.ClassCode)
                    .ThenBy(r => CatalogGuidSort.Canonical(r.Id)),
                ClassroomSort.CodeDesc => query
                    .OrderByDescending(r => r.ClassCode)
                    .ThenBy(r => CatalogGuidSort.Canonical(r.Id)),
                ClassroomSort.NameAsc => query
                    .OrderBy(r => r.Name)
                    .ThenBy(r => CatalogGuidSort.Canonical(r.Id)),
                ClassroomSort.NameDesc => query
                    .OrderByDescending(r => r.Name)
                    .ThenBy(r => CatalogGuidSort.Canonical(r.Id)),
                _ => query
                    .OrderBy(r => CatalogGuidSort.Canonical(r.AcademicYearId))
                    .ThenBy(r => r.ClassCodeKey)
                    .ThenBy(r => CatalogGuidSort.Canonical(r.Id))
            };
            items = await SqlServerUnitOfWork.MapAsync(
                async () => (IReadOnlyList<ClassroomDto>)await ordered
                    .Skip(page.Offset)
                    .Take(page.Size)
                    .Select(r => new ClassroomDto(r.Id, r.AcademicYearId, r.ClassCode, r.Name, r.DivisionId))
                    .ToListAsync(ct),
                ct);
        }

        return new PageFiltered<ClassroomDto>(items, page.Number, page.Size, totalCount);
    }

    private static string BuildVietnameseSearchPattern(string raw)
    {
        var normalized = raw.Trim()
            .Replace("đ", "d", StringComparison.Ordinal)
            .Replace("Đ", "D", StringComparison.Ordinal)
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal)
            .Replace("[", "\\[", StringComparison.Ordinal);
        return $"%{normalized}%";
    }

    public Task<TProjection?> FirstOrDefaultAsync<TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct) where TProjection : class =>
        SqlServerUnitOfWork.MapAsync(() => db.Set<TEntity>().AsNoTracking()
            .Where(predicate).Select(projection).FirstOrDefaultAsync(ct), ct);

    public Task<TEntity?> FirstOrDefaultForUpdateAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => db.Set<TEntity>().AsTracking().FirstOrDefaultAsync(predicate, ct), ct);

    public Task<IReadOnlyList<TEntity>> ListForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync<IReadOnlyList<TEntity>>(
            async () => await db.Set<TEntity>().AsTracking().Where(predicate).ToListAsync(ct), ct);

    public Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => db.Set<TEntity>().AnyAsync(predicate, ct), ct);

    public void Add(TEntity entity) => db.Set<TEntity>().Add(entity);

    public void Update(TEntity entity) => db.Entry(entity).Property(nameof(IAuditedRecord.UpdatedAt)).IsModified = true;

    public void Remove(TEntity entity) => db.Set<TEntity>().Remove(entity);

    private IOrderedQueryable<TEntity> Ordered<TSort, TTie>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TTie>> tie,
        Expression<Func<TEntity, Guid>> id)
    {
        var query = db.Set<TEntity>().AsNoTracking().Where(predicate);
        return ThenByKey(OrderByKey(query, sort), tie).ThenBy(CanonicalGuid(id));
    }

    private static IOrderedQueryable<TEntity> OrderByKey<TKey>(
        IQueryable<TEntity> source, Expression<Func<TEntity, TKey>> key) =>
        typeof(TKey) == typeof(Guid)
            ? source.OrderBy(CanonicalGuid(AsGuid(key)))
            : source.OrderBy(key);

    private static IOrderedQueryable<TEntity> ThenByKey<TKey>(
        IOrderedQueryable<TEntity> source, Expression<Func<TEntity, TKey>> key) =>
        typeof(TKey) == typeof(Guid)
            ? source.ThenBy(CanonicalGuid(AsGuid(key)))
            : source.ThenBy(key);

    private static Expression<Func<TEntity, Guid>> AsGuid<TKey>(Expression<Func<TEntity, TKey>> key) =>
        (Expression<Func<TEntity, Guid>>)(object)key;

    private static Expression<Func<TEntity, string>> CanonicalGuid(Expression<Func<TEntity, Guid>> key)
    {
        var call = Expression.Call(CatalogModel.CanonicalGuidMethod(), key.Body);
        return Expression.Lambda<Func<TEntity, string>>(call, key.Parameters);
    }
}
