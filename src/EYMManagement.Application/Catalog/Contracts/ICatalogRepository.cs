using System.Linq.Expressions;
using EYMManagement.Application.Catalog;

namespace EYMManagement.Application.Abstractions;

public interface ICatalogRepository<TEntity> where TEntity : class
{
    Task<IReadOnlyList<TProjection>> ListAsync<TSort, TTie, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TTie>> tie,
        Expression<Func<TEntity, Guid>> id,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct);

    Task<PageFiltered<TProjection>> PageAsync<TSort, TTie, TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TSort>> sort,
        Expression<Func<TEntity, TTie>> tie,
        Expression<Func<TEntity, Guid>> id,
        Expression<Func<TEntity, TProjection>> projection,
        CatalogPage page,
        CancellationToken ct);

    Task<TProjection?> FirstOrDefaultAsync<TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct) where TProjection : class;

    Task<TEntity?> FirstOrDefaultForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct);

    Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct);

    void Add(TEntity entity);
    void Update(TEntity entity);
    void Remove(TEntity entity);
}
