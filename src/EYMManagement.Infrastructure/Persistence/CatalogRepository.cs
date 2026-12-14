using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class CatalogRepository<TEntity>(CatalogDbContext db) : ICatalogRepository<TEntity> where TEntity : class
{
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

    public Task<TProjection?> FirstOrDefaultAsync<TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct) where TProjection : class =>
        SqlServerUnitOfWork.MapAsync(() => db.Set<TEntity>().AsNoTracking()
            .Where(predicate).Select(projection).FirstOrDefaultAsync(ct), ct);

    public Task<TEntity?> FirstOrDefaultForUpdateAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => db.Set<TEntity>().AsTracking().FirstOrDefaultAsync(predicate, ct), ct);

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
