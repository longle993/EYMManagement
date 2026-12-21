using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Catalog.Catechists.Export;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Classrooms.Export;

internal sealed class ClassroomWorkbookExportReader(CatalogDbContext db) : ICatalogWorkbookExportReader
{
    public IAsyncEnumerable<IReadOnlyList<ExportValue>> ReadAsync(
        CatalogWorkbookTemplate template, Guid? academicYearId, CancellationToken ct)
    {
        var rooms = db.Set<Classroom>().AsNoTracking();
        if (academicYearId is { } yearId)
            rooms = rooms.Where(room => room.AcademicYearId == yearId);

        var ordered = rooms.OrderBy(room => CatalogGuidSort.Canonical(room.AcademicYearId))
            .ThenBy(room => room.ClassCodeKey)
            .ThenBy(room => CatalogGuidSort.Canonical(room.Id));
        var years = db.Set<AcademicYear>();
        var divisions = db.Set<Division>();
        return WorkbookExportProjection.ReadAsync(ordered, template, room => new Fields
        {
            ClassroomId = room.Id,
            AcademicYearId = room.AcademicYearId,
            AcademicYearName = years.Where(year => year.Id == room.AcademicYearId).Select(year => year.Name).FirstOrDefault(),
            ClassCode = room.ClassCode,
            Name = room.Name,
            DivisionId = room.DivisionId,
            DivisionName = divisions.Where(division => division.Id == room.DivisionId)
                .Select(division => division.Name).FirstOrDefault()
        }, (source, field) => field switch
        {
            WorkbookField.ClassroomId => new(source.ClassroomId?.ToString("D"), null),
            WorkbookField.AcademicYearId => new(source.AcademicYearId?.ToString("D"), null),
            WorkbookField.AcademicYearName => new(source.AcademicYearName, null),
            WorkbookField.ClassCode => new(source.ClassCode, null),
            WorkbookField.Name => new(source.Name, null),
            WorkbookField.DivisionId => new(source.DivisionId?.ToString("D"), null),
            WorkbookField.DivisionName => new(source.DivisionName, null),
            _ => throw new InvalidOperationException("Unsupported Classroom export field.")
        }, ct);
    }

    private sealed class Fields
    {
        public Guid? ClassroomId { get; init; }
        public Guid? AcademicYearId { get; init; }
        public string? AcademicYearName { get; init; }
        public string? ClassCode { get; init; }
        public string? Name { get; init; }
        public Guid? DivisionId { get; init; }
        public string? DivisionName { get; init; }
    }
}
