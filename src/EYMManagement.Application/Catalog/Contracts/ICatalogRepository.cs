using System.Linq.Expressions;
using EYMManagement.Application.Catalog;

namespace EYMManagement.Application.Abstractions;

public enum ChildSort
{
    NameAsc,
    NameDesc,
    BirthDateAsc,
    BirthDateDesc
}

public enum CatechistSort
{
    SaintNameAsc,
    SaintNameDesc,
    SurnameAsc,
    SurnameDesc,
    GivenNameAsc,
    GivenNameDesc,
    BirthDateAsc,
    BirthDateDesc
}

public enum ClassroomSort
{
    CodeAsc,
    CodeDesc,
    NameAsc,
    NameDesc,
    AcademicYearAsc,
    AcademicYearDesc,
    DivisionAsc,
    DivisionDesc
}

public sealed record ChildPageFilter(
    string? Search,
    DateOnly? BornFrom,
    DateOnly? BornTo,
    ChildSort? Sort);

public sealed record CatechistPageFilter(
    string? Search,
    DateOnly? BornFrom,
    DateOnly? BornTo,
    CatechistSort? Sort);

public sealed record ClassroomPageFilter(
    Guid? AcademicYearId,
    Guid? DivisionId,
    string? Search,
    ClassroomSort? Sort);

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

    Task<PageFiltered<TProjection>> PageFilteredAsync<TFilter, TProjection>(
        TFilter filter,
        CatalogPage page,
        CancellationToken ct);

    Task<TProjection?> FirstOrDefaultAsync<TProjection>(
        Expression<Func<TEntity, bool>> predicate,
        Expression<Func<TEntity, TProjection>> projection,
        CancellationToken ct) where TProjection : class;

    Task<TEntity?> FirstOrDefaultForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct);

    Task<IReadOnlyList<TEntity>> ListForUpdateAsync(
        Expression<Func<TEntity, bool>> predicate, CancellationToken ct);

    Task<bool> AnyAsync(Expression<Func<TEntity, bool>> predicate, CancellationToken ct);

    void Add(TEntity entity);
    void Update(TEntity entity);
    void Remove(TEntity entity);
}
