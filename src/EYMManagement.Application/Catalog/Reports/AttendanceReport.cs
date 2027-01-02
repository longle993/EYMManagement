using System.Globalization;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public sealed record AttendanceReportQuery(Guid? AcademicYearId, string? FromDate, string? ToDate,
    Guid? DivisionId, Guid? ClassroomId, string? Q, string? Tab, int? Page, int? PageSize);

public sealed record AttendanceReportSummary(long TotalCatechists, long TotalLessons, long Present, long OnTime,
    long Late, long Absent, long Excused, long Unexcused, long RateNumerator, long RateDenominator)
{
    public double? AttendanceRate => RateDenominator == 0 ? null : (double)RateNumerator / RateDenominator;
}

public sealed record AttendanceReportRow(
    Guid? CatechistId = null, string? CatechistName = null, Guid? ScheduleId = null, string? ScheduleName = null,
    DateOnly? LessonDate = null, TimeOnly? StartTime = null, TimeOnly? EndTime = null, DateTime? CheckedInAt = null,
    string? Status = null, long? MinutesLate = null, long? Expected = null, long? TotalLessons = null,
    long? Present = null, long? OnTime = null, long? Late = null, long? Absent = null, long? Excused = null,
    long? Unexcused = null, long? RateNumerator = null, long? RateDenominator = null,
    IReadOnlyList<string>? ClassroomLabels = null, IReadOnlyList<string>? DivisionLabels = null)
{
    public double? AttendanceRate => RateDenominator is > 0 ? (double?)RateNumerator / RateDenominator : null;
}

public sealed record AttendanceReportOption(Guid Id, string Name, Guid? DivisionId = null);
public sealed record AttendanceReportOptions(IReadOnlyList<AcademicYearDto> AcademicYears,
    IReadOnlyList<AttendanceReportOption> Divisions, IReadOnlyList<AttendanceReportOption> Classrooms);
public sealed record AttendanceReportDto(Guid AcademicYearId, string? AcademicYearName, DateOnly FromDate, DateOnly? ToDate,
    string Tab, int Page, int PageSize, long TotalCount, AttendanceReportSummary Summary,
    IReadOnlyList<AttendanceReportRow> Items, AttendanceReportOptions FilterOptions);

public sealed record AttendanceReportScope(Guid AcademicYearId, string? AcademicYearName, DateOnly FromDate, DateOnly? ToDate,
    DateTime Now, Guid? DivisionId, Guid? ClassroomId, string? Search, bool ShowClassrooms, bool ShowDivisions)
{
    public bool HasPersonFilter => DivisionId is not null || ClassroomId is not null || Search is not null;
}

public sealed record AttendanceReportData(AttendanceReportSummary Summary, long TotalCount,
    IReadOnlyList<AttendanceReportRow> Items, IReadOnlyList<AttendanceReportRow> Catechists,
    IReadOnlyList<AttendanceReportRow> Lessons, IReadOnlyList<AttendanceReportRow> Details);

public sealed record AttendanceReportGrants(bool Core, bool AcademicYears, bool Classrooms, bool Divisions);
public sealed record DashboardProjection(string Kind, string? Grouping);

public interface IAttendanceReportReader
{
    Task<AttendanceReportOptions> OptionsAsync(AttendanceReportScope scope, IReadOnlyList<AcademicYearDto> years, CancellationToken ct);
    Task<AttendanceReportData> ReadAsync(AttendanceReportScope scope, string tab, CatalogPage page, bool export, CancellationToken ct);
    Task<IReadOnlyDictionary<DashboardProjection, object>> ReadWidgetsAsync(AttendanceReportScope scope,
        bool includeUpcoming, IReadOnlyList<DashboardProjection> projections, CancellationToken ct);
}

public interface IAttendanceReportWorkbookWriter
{
    Task WriteAsync(AttendanceReportScope scope, AttendanceReportData data, Stream destination, CancellationToken ct);
}

public sealed class AttendanceReport(
    ICurrentActor actor, IAccessPolicyReader access, IYearReadScope scope, ICatalogRepository<AcademicYear> years,
    IAttendanceReportReader reader, TimeProvider clock)
{
    public async Task<AttendanceReportDto> ReadAsync(AttendanceReportQuery query, CancellationToken ct)
    {
        var (filter, options) = await ResolveAsync(query, export: false, ct);
        var tab = query.Tab ?? "catechists";
        if (tab is not ("catechists" or "lessons" or "details"))
            throw CatalogException.Validation("tab", "Choose catechists, lessons or details.");
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        var data = await reader.ReadAsync(filter, tab, page, export: false, ct);
        return new(filter.AcademicYearId, filter.AcademicYearName, filter.FromDate, filter.ToDate, tab, page.Number,
            page.Size, data.TotalCount, data.Summary, data.Items, options);
    }

    public async Task<(AttendanceReportScope Scope, AttendanceReportData Data)> ExportAsync(AttendanceReportQuery query, CancellationToken ct)
    {
        var (filter, _) = await ResolveAsync(query, export: true, ct);
        var data = await reader.ReadAsync(filter, "details", default, export: true, ct);
        return (filter, data);
    }

    private async Task<(AttendanceReportScope Filter, AttendanceReportOptions Options)> ResolveAsync(
        AttendanceReportQuery query, bool export, CancellationToken ct)
    {
        if (!Guid.TryParse(actor.Id, out var accountId) ||
            !await access.HasGrantAsync(accountId, CatalogFunctions.Report, CatalogActions.View, ct))
            throw new CatalogException("forbidden");

        var grants = await ReadSourceGrantsAsync(accountId, ct);
        if (!grants.Core || export && (!grants.AcademicYears ||
            !await access.HasGrantAsync(accountId, CatalogFunctions.Report, CatalogActions.Export, ct)))
            throw new CatalogException("forbidden");

        var (filter, options, _) = await ResolveSourceAsync(query, grants, includeYearChoices: !export, ct);
        return (filter, options);
    }

    internal async Task<AttendanceReportGrants> ReadSourceGrantsAsync(Guid accountId, CancellationToken ct)
    {
        var core = await Has(CatalogFunctions.CatechistAttendance) &&
            await Has(CatalogFunctions.Catechist) && await Has(CatalogFunctions.LessonSchedule);
        if (!core)
            return new(false, false, false, false);
        var yearView = await Has(CatalogFunctions.AcademicYear);
        var assignment = await Has(CatalogFunctions.CatechistAssignment);
        var classrooms = assignment && await Has(CatalogFunctions.Class);
        var divisions = assignment && await Has(CatalogFunctions.Division);
        return new(core, yearView, classrooms, divisions);

        Task<bool> Has(string function) => access.HasGrantAsync(accountId, function, CatalogActions.View, ct);
    }

    internal async Task<(AttendanceReportScope Filter, AttendanceReportOptions Options, AcademicYearDto Year)> ResolveSourceAsync(
        AttendanceReportQuery query, AttendanceReportGrants grants, bool includeYearChoices, CancellationToken ct)
    {
        if ((!grants.Classrooms && query.ClassroomId is not null) || (!grants.Divisions && query.DivisionId is not null))
            throw new CatalogException("forbidden");

        var yearView = grants.AcademicYears;
        var decision = await scope.ResolveAsync(ct);
        if (query.AcademicYearId is { } requested && !decision.Allows(requested))
            throw new CatalogException("resource_not_found");
        var year = await years.FirstOrDefaultAsync(
            year => query.AcademicYearId == null ? year.IsCurrent : year.Id == query.AcademicYearId && (yearView || year.IsCurrent),
            AcademicYearDto.Projection, ct) ?? throw new CatalogException(query.AcademicYearId is null
                ? "current_academic_year_not_selected" : "resource_not_found");

        var now = CatalogVietnamTime.Now(clock);
        var today = DateOnly.FromDateTime(now);
        var from = Parse(query.FromDate, "fromDate") ?? year.StartDate;
        var to = Parse(query.ToDate, "toDate") ?? (today < year.StartDate ? null : today < year.EndDate ? today : year.EndDate);
        if (from < year.StartDate || from > year.EndDate)
            throw CatalogException.Validation("fromDate", "The start date must be within the selected academic year.");
        if (to is { } end && (end < from || end > year.EndDate))
            throw CatalogException.Validation("toDate", "The end date must follow the start date and fit in the selected year.");
        var search = string.IsNullOrWhiteSpace(query.Q) ? null : query.Q.Trim();
        if (search?.Length > 400)
            throw CatalogException.Validation("q", "Search must contain at most 400 characters.");

        var filter = new AttendanceReportScope(year.Id, yearView ? year.Name : null, from, to, now,
            query.DivisionId, query.ClassroomId, search, grants.Classrooms, grants.Divisions);

        IReadOnlyList<AcademicYearDto> choices = [];
        if (includeYearChoices && yearView)
        {
            choices = decision is YearReadDecision.AllYears
                ? await years.ListAsync(_ => true, y => y.StartDate, y => y.EndDate, y => y.Id, AcademicYearDto.Projection, ct)
                : [year];
            choices = choices.OrderByDescending(y => y.StartDate).ThenBy(y => y.Id).ToArray();
        }
        var options = await reader.OptionsAsync(filter, choices, ct);
        if ((query.ClassroomId is { } room && options.Classrooms.All(x => x.Id != room)) ||
            (query.DivisionId is { } division && options.Divisions.All(x => x.Id != division)))
            throw new CatalogException("resource_not_found");

        return (filter, options, year);
    }

    internal static DateOnly? Parse(string? raw, string field)
    {
        if (raw is null)
            return null;
        if (DateOnly.TryParseExact(raw, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            return date;
        throw CatalogException.Validation(field, "Use the date format yyyy-MM-dd.");
    }
}
