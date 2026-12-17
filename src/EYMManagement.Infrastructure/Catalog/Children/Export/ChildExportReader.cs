using System.Linq.Expressions;
using System.Runtime.CompilerServices;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Children.Export;

internal sealed class ChildExportReader(CatalogDbContext db) : IChildExportReader
{
    public IAsyncEnumerable<ExportRow> ReadAsync(PublishedExportTemplate template, CancellationToken ct)
    {
        var selected = template.Columns.Select(column => column.Field).ToHashSet();
        var ordered = db.Set<Child>().AsNoTracking()
            .Where(child => true)
            .OrderBy(child => child.GivenName)
            .ThenBy(child => child.SurnameAndMiddleName)
            .ThenBy(child => CatalogGuidSort.Canonical(child.Id));
        return Enumerate(ordered.Select(Projection(selected)), template, ct);
    }

    private static async IAsyncEnumerable<ExportRow> Enumerate(
        IQueryable<ExportScalars> query, PublishedExportTemplate template, [EnumeratorCancellation] CancellationToken ct)
    {
        await using var enumerator = query.AsAsyncEnumerable().GetAsyncEnumerator(ct);
        while (await SqlServerUnitOfWork.MapAsync(() => enumerator.MoveNextAsync().AsTask(), ct))
        {
            ct.ThrowIfCancellationRequested();
            yield return Map(template, enumerator.Current);
        }
    }

    private static ExportRow Map(PublishedExportTemplate template, ExportScalars source) =>
        new(template.Columns.Select(column => column.Field switch
        {
            ChildExportField.ChildId => new ExportValue(source.Id?.ToString("D"), null),
            ChildExportField.SaintName => new ExportValue(source.SaintName, null),
            ChildExportField.SurnameAndMiddleName => new ExportValue(source.SurnameAndMiddleName, null),
            ChildExportField.GivenName => new ExportValue(source.GivenName, null),
            ChildExportField.DateOfBirth => new ExportValue(null, source.DateOfBirth),
            _ => new ExportValue(source.ParentPhone, null)
        }).ToArray());

    private static Expression<Func<Child, ExportScalars>> Projection(HashSet<ChildExportField> selected)
    {
        var child = Expression.Parameter(typeof(Child), "child");
        var bindings = new List<MemberBinding>();
        void Bind<T>(ChildExportField field, string property, string target)
        {
            if (!selected.Contains(field))
                return;
            var value = Expression.Property(child, property);
            Expression assigned = typeof(T) == value.Type ? value : Expression.Convert(value, typeof(T));
            bindings.Add(Expression.Bind(typeof(ExportScalars).GetProperty(target)!, assigned));
        }

        Bind<Guid?>(ChildExportField.ChildId, nameof(Child.Id), nameof(ExportScalars.Id));
        Bind<string?>(ChildExportField.SaintName, nameof(Child.SaintName), nameof(ExportScalars.SaintName));
        Bind<string?>(ChildExportField.SurnameAndMiddleName, nameof(Child.SurnameAndMiddleName), nameof(ExportScalars.SurnameAndMiddleName));
        Bind<string?>(ChildExportField.GivenName, nameof(Child.GivenName), nameof(ExportScalars.GivenName));
        Bind<DateOnly?>(ChildExportField.DateOfBirth, nameof(Child.DateOfBirth), nameof(ExportScalars.DateOfBirth));
        Bind<string?>(ChildExportField.ParentPhone, nameof(Child.ParentPhone), nameof(ExportScalars.ParentPhone));
        return Expression.Lambda<Func<Child, ExportScalars>>(
            Expression.MemberInit(Expression.New(typeof(ExportScalars)), bindings), child);
    }

    private sealed class ExportScalars
    {
        public Guid? Id { get; set; }
        public string? SaintName { get; set; }
        public string? SurnameAndMiddleName { get; set; }
        public string? GivenName { get; set; }
        public DateOnly? DateOfBirth { get; set; }
        public string? ParentPhone { get; set; }
    }
}
