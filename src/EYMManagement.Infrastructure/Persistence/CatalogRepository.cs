using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class CatalogRepository<TEntity>(CatalogDbContext db) : ICatalogRepository<TEntity> where TEntity : class
{
    public async Task<IReadOnlyList<TProjection>> ListAsync<TSort, TTie, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TTie>> tie,
        Expression<Func<TEntity, Guid>> id,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct) =>
        await SqliteUnitOfWork.MapBusyAsync(() => db.Set<TEntity>().AsNoTracking()
            .Where(predicate).OrderBy(sort).ThenBy(tie).ThenBy(id).Select(projection).ToListAsync(ct), ct);

    public Task<TProjection?> FirstOrDefaultAsync<TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct) where TProjection : class =>
        SqliteUnitOfWork.MapBusyAsync(() => db.Set<TEntity>().AsNoTracking()
            .Where(predicate).Select(projection).FirstOrDefaultAsync(ct), ct);

    public Task<TEntity?> FirstOrDefaultForUpdateAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        SqliteUnitOfWork.MapBusyAsync(() => db.Set<TEntity>().AsTracking().FirstOrDefaultAsync(predicate, ct), ct);

    public Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct) =>
        SqliteUnitOfWork.MapBusyAsync(() => db.Set<TEntity>().AnyAsync(predicate, ct), ct);

    public void Add(TEntity entity) => db.Set<TEntity>().Add(entity);

    public void Update(TEntity entity) => db.Entry(entity).Property(nameof(IAuditedRecord.UpdatedAt)).IsModified = true;

    public void Remove(TEntity entity) => db.Set<TEntity>().Remove(entity);
}
