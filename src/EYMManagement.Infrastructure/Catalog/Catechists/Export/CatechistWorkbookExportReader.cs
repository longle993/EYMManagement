using System.Linq.Expressions;
using System.Runtime.CompilerServices;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Catechists.Export;

internal sealed class CatechistWorkbookExportReader(CatalogDbContext db) : ICatalogWorkbookExportReader
{
    public IAsyncEnumerable<IReadOnlyList<ExportValue>> ReadAsync(
        CatalogWorkbookTemplate template, Guid? academicYearId, CancellationToken ct)
    {
        var rows = db.Set<Catechist>().AsNoTracking()
            .OrderBy(person => person.GivenName)
            .ThenBy(person => person.SurnameAndMiddleName)
            .ThenBy(person => CatalogGuidSort.Canonical(person.Id));
        return WorkbookExportProjection.ReadAsync(rows, template, person => new Fields
        {
            CatechistId = person.Id,
            SaintName = person.SaintName,
            SurnameAndMiddleName = person.SurnameAndMiddleName,
            GivenName = person.GivenName,
            DateOfBirth = person.DateOfBirth
        }, (source, field) => field switch
        {
            WorkbookField.CatechistId => new(source.CatechistId?.ToString("D"), null),
            WorkbookField.SaintName => new(source.SaintName, null),
            WorkbookField.SurnameAndMiddleName => new(source.SurnameAndMiddleName, null),
            WorkbookField.GivenName => new(source.GivenName, null),
            WorkbookField.DateOfBirth => new(null, source.DateOfBirth),
            _ => throw new InvalidOperationException("Unsupported Catechist export field.")
        }, ct);
    }

    private sealed class Fields
    {
        public Guid? CatechistId { get; init; }
        public string? SaintName { get; init; }
        public string? SurnameAndMiddleName { get; init; }
        public string? GivenName { get; init; }
        public DateOnly? DateOfBirth { get; init; }
    }
}

internal static class WorkbookExportProjection
{
    internal static async IAsyncEnumerable<IReadOnlyList<ExportValue>> ReadAsync<TEntity, TProjection>(
        IQueryable<TEntity> ordered,
        CatalogWorkbookTemplate template,
        Expression<Func<TEntity, TProjection>> allFields,
        Func<TProjection, WorkbookField, ExportValue> value,
        [EnumeratorCancellation] CancellationToken ct)
    {
        var selected = template.Columns.Select(column => column.Field.ToString()).ToHashSet(StringComparer.Ordinal);
        var fullProjection = (MemberInitExpression)allFields.Body;
        var projection = fullProjection.Update(fullProjection.NewExpression,
            fullProjection.Bindings.Where(binding => selected.Contains(binding.Member.Name)));
        var mapped = Expression.Lambda<Func<TEntity, TProjection>>(projection, allFields.Parameters);
        await using var enumerator = ordered.Select(mapped).AsAsyncEnumerable().GetAsyncEnumerator(ct);
        while (await SqlServerUnitOfWork.MapAsync(() => enumerator.MoveNextAsync().AsTask(), ct))
        {
            ct.ThrowIfCancellationRequested();
            var row = enumerator.Current;
            yield return template.Columns.Select(column => value(row, column.Field)).ToArray();
        }
    }
}
