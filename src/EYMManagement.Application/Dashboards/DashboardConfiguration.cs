using System.Globalization;
using System.Text.Json;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;

namespace EYMManagement.Application.Dashboards;

public sealed record DashboardWidgetOptions(Guid? ClassroomId = null, Guid? DivisionId = null,
    string? GroupBy = null, string? Interval = null);
public sealed record DashboardWidgetBody(string Kind, string Size, DashboardWidgetOptions? Options = null);
public sealed record DashboardLayoutBody(string Name, bool Enabled, Guid[] RoleIds, DashboardWidgetBody[] Widgets,
    long? ExpectedVersion = null);
public sealed record DashboardLayoutDto(Guid Id, string Name, bool Enabled, long Version, Guid[] RoleIds,
    DashboardWidgetBody[] Widgets);
public sealed record DashboardArrangementBody(long? ExpectedVersion, Guid[] OrderedLayoutIds, Guid? DefaultLayoutId);
public sealed record DashboardArrangementDto(long Version, Guid[] OrderedLayoutIds, Guid? DefaultLayoutId);
public sealed record DashboardSelectionBody(Guid LayoutId);
public sealed record DashboardLayoutChoice(Guid Id, string Name);
public sealed record DashboardEligibleDto(DashboardLayoutChoice[] Items, Guid? ActiveLayoutId);
public sealed record DashboardWidgetDto(int Position, string Kind, string Size, JsonElement Data, string? ReportPath);
public sealed record DashboardWidgetsDto(DashboardWidgetDto[] Items);
public sealed record DashboardSeriesPoint(Guid? GroupId, string? Label, DateOnly? BucketStart, long Present, long OnTime,
    long Late, long Absent, long Excused, long Unexcused, long RateNumerator, long RateDenominator)
{
    public double? AttendanceRate => RateDenominator == 0 ? null : (double)RateNumerator / RateDenominator;
}

public interface IDashboardStore
{
    Task<DashboardLayoutDto[]> ListAsync(CancellationToken ct);
    Task<DashboardLayoutDto> GetAsync(Guid id, CancellationToken ct);
    Task<DashboardLayoutDto> SaveLayoutAsync(Guid? id, DashboardLayoutBody body, CancellationToken ct);
    Task<DashboardArrangementDto> ReadArrangementAsync(CancellationToken ct);
    Task<DashboardArrangementDto> ArrangeAsync(DashboardArrangementBody body, CancellationToken ct);
    Task<DashboardEligibleDto> ReadEligibleAsync(Guid accountId, CancellationToken ct);
    Task<DashboardLayoutDto> ReadEligibleLayoutAsync(Guid accountId, Guid layoutId, CancellationToken ct);
    Task<bool> SelectAsync(Guid accountId, Guid layoutId, CancellationToken ct);
}

public sealed class DashboardConfiguration(ICurrentActor actor, IAccessPolicyReader access, IDashboardStore store,
    AttendanceReport report, IAttendanceReportReader reader)
{
    private static readonly JsonSerializerOptions WidgetJson = new(JsonSerializerDefaults.Web);
    private static readonly HashSet<string> Kinds = ["statistics", "bars", "line", "timeline", "calendar", "late-and-absent"];

    public async Task<DashboardLayoutDto[]> ListAsync(CancellationToken ct)
    {
        await RequireAdministratorAsync(ct);
        return await store.ListAsync(ct);
    }

    public async Task<DashboardLayoutDto> GetAsync(Guid id, CancellationToken ct)
    {
        await RequireAdministratorAsync(ct);
        return await store.GetAsync(id, ct);
    }

    public async Task<DashboardLayoutDto> SaveLayoutAsync(Guid? id, DashboardLayoutBody body, CancellationToken ct)
    {
        await RequireAdministratorAsync(ct);
        if (string.IsNullOrWhiteSpace(body.Name) || body.Name.Trim().Length > 160)
            throw CatalogException.Validation("name", "Enter a layout name of at most 160 characters.");
        if (id is not null && body.ExpectedVersion is not > 0)
            throw CatalogException.Validation("expectedVersion", "Supply the layout version.");
        if (body.RoleIds is null || body.RoleIds.Length > 256 || body.RoleIds.Distinct().Count() != body.RoleIds.Length)
            throw CatalogException.Validation("roleIds", "Choose up to 256 distinct roles.");
        if (body.Widgets is null || body.Widgets.Length > 32 || body.Widgets.Any(widget => !Valid(widget)))
            throw CatalogException.Validation("widgets", "Choose up to 32 supported widgets with valid sizes and options.");
        return await store.SaveLayoutAsync(id, body, ct);
    }

    public async Task<DashboardArrangementDto> ReadArrangementAsync(CancellationToken ct)
    {
        await RequireAdministratorAsync(ct);
        return await store.ReadArrangementAsync(ct);
    }

    public async Task<DashboardArrangementDto> ArrangeAsync(DashboardArrangementBody body, CancellationToken ct)
    {
        await RequireAdministratorAsync(ct);
        if (body.ExpectedVersion is null or < 0)
            throw CatalogException.Validation("expectedVersion", "Supply the arrangement version.");
        if (body.OrderedLayoutIds is null || body.OrderedLayoutIds.Distinct().Count() != body.OrderedLayoutIds.Length)
            throw CatalogException.Validation("orderedLayoutIds", "Choose distinct layouts in display order.");
        if (body.DefaultLayoutId is { } id && !body.OrderedLayoutIds.Contains(id))
            throw CatalogException.Validation("defaultLayoutId", "Choose a default from the arranged layouts.");
        return await store.ArrangeAsync(body, ct);
    }

    public async Task<DashboardEligibleDto> ReadEligibleAsync(CancellationToken ct) =>
        await store.ReadEligibleAsync(await RequireDashboardAsync(ct), ct);

    public async Task SelectAsync(DashboardSelectionBody body, CancellationToken ct)
    {
        var accountId = await RequireDashboardAsync(ct);
        if (body.LayoutId == Guid.Empty)
            throw CatalogException.Validation("layoutId", "Choose a layout.");
        if (!await store.SelectAsync(accountId, body.LayoutId, ct))
            throw new CatalogException("resource_not_found");
    }

    public async Task<DashboardWidgetsDto> ReadWidgetsAsync(Guid layoutId, AttendanceReportQuery query,
        string? lessonFromDate, string? lessonToDate, CancellationToken ct)
    {
        var accountId = await RequireDashboardAsync(ct);
        var layout = await store.ReadEligibleLayoutAsync(accountId, layoutId, ct);
        var grants = await report.ReadSourceGrantsAsync(accountId, ct);
        if (!grants.Core)
            throw new CatalogException("forbidden");
        var (filter, options, year) = await report.ResolveSourceAsync(query, grants, includeYearChoices: false, ct);
        var reportAllowed = await access.HasGrantAsync(accountId, CatalogFunctions.Report, CatalogActions.View, ct);
        var visibleFrom = AttendanceReport.Parse(lessonFromDate, "lessonFromDate") ?? filter.FromDate;
        var visibleTo = AttendanceReport.Parse(lessonToDate, "lessonToDate")
            ?? (query.ToDate is null ? year.EndDate : filter.ToDate!.Value);
        if (visibleFrom < year.StartDate || visibleTo > year.EndDate || visibleFrom > visibleTo)
            throw CatalogException.Validation("lessonToDate", "Choose a visible lesson interval within the selected academic year.");

        var projections = new List<(int Position, DashboardWidgetBody Widget, AttendanceReportScope Scope, bool Upcoming)>();
        for (var index = 0; index < layout.Widgets.Length; index++)
        {
            var widget = layout.Widgets[index];
            var settings = widget.Options;
            if (((settings?.ClassroomId is not null || settings?.GroupBy == "classroom") && !grants.Classrooms) ||
                ((settings?.DivisionId is not null || settings?.GroupBy == "division") && !grants.Divisions))
                continue;
            if ((settings?.ClassroomId is { } room && options.Classrooms.All(x => x.Id != room)) ||
                (settings?.DivisionId is { } division && options.Divisions.All(x => x.Id != division)) ||
                (settings?.ClassroomId is { } widgetRoom && filter.ClassroomId is { } currentRoom && widgetRoom != currentRoom) ||
                (settings?.DivisionId is { } widgetDivision && filter.DivisionId is { } currentDivision && widgetDivision != currentDivision))
                continue;

            var upcoming = widget.Kind is "timeline" or "calendar";
            var scope = filter with
            {
                ClassroomId = filter.ClassroomId ?? settings?.ClassroomId,
                DivisionId = filter.DivisionId ?? settings?.DivisionId,
                FromDate = upcoming ? visibleFrom : filter.FromDate,
                ToDate = upcoming ? visibleTo : filter.ToDate
            };
            projections.Add((index, widget, scope, upcoming));
        }

        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(30));
        var result = new List<DashboardWidgetDto>(projections.Count);
        try
        {
            foreach (var group in projections.GroupBy(x => (x.Scope, x.Upcoming)))
            {
                var requests = group.Select(x => new DashboardProjection(x.Widget.Kind,
                    x.Widget.Options?.GroupBy ?? x.Widget.Options?.Interval)).ToArray();
                var values = await reader.ReadWidgetsAsync(group.Key.Scope, group.Key.Upcoming,
                    requests.Distinct().ToArray(), budget.Token);
                var path = reportAllowed ? ReportPath(group.Key.Scope) : null;
                foreach (var (item, request) in group.Zip(requests))
                    result.Add(new(item.Position, item.Widget.Kind, item.Widget.Size,
                        JsonSerializer.SerializeToElement(values[request], WidgetJson), path));
            }
            budget.Token.ThrowIfCancellationRequested();
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new CatalogException("storage_busy");
        }
        return new(result.OrderBy(x => x.Position).ToArray());
    }

    private async Task RequireAdministratorAsync(CancellationToken ct)
    {
        if (!await access.IsAdministratorAsync(AccountId(), ct))
            throw new CatalogException("forbidden");
    }

    private async Task<Guid> RequireDashboardAsync(CancellationToken ct)
    {
        var accountId = AccountId();
        if (!await access.HasGrantAsync(accountId, CatalogFunctions.Dashboard, CatalogActions.View, ct))
            throw new CatalogException("forbidden");
        return accountId;
    }

    private Guid AccountId() => Guid.TryParse(actor.Id, out var id) ? id : throw new CatalogException("forbidden");

    private static bool Valid(DashboardWidgetBody? widget)
    {
        if (widget is null || !Kinds.Contains(widget.Kind) || widget.Size is not ("half" or "full"))
            return false;
        var options = widget.Options;
        return options?.ClassroomId != Guid.Empty && options?.DivisionId != Guid.Empty &&
            (widget.Kind == "bars" ? options?.GroupBy is "classroom" or "division" : options?.GroupBy is null) &&
            (widget.Kind == "line" ? options?.Interval is "day" or "week" or "month" : options?.Interval is null);
    }

    private static string ReportPath(AttendanceReportScope scope)
    {
        var filters = new (string Name, string? Value)[]
        {
            ("academicYearId", scope.AcademicYearId.ToString("D")),
            ("fromDate", scope.FromDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)),
            ("toDate", scope.ToDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)),
            ("classroomId", scope.ClassroomId?.ToString("D")),
            ("divisionId", scope.DivisionId?.ToString("D")),
            ("q", scope.Search)
        };
        return "/reports/catechist-attendance?" + string.Join("&", filters
            .Where(x => x.Value is not null).Select(x => x.Name + "=" + Uri.EscapeDataString(x.Value!)));
    }
}
