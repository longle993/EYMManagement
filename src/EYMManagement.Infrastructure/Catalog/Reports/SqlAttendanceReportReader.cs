using System.Data;
using System.Text.Json;
using EYMManagement.Application.Catalog;
using EYMManagement.Application.Dashboards;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Catalog.CatechistAttendance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Reports;

internal sealed class SqlAttendanceReportReader(CatalogDbContext db) : IAttendanceReportReader
{
    private const string Counts = """
        COUNT_BIG(CASE WHEN FirstCheckIn IS NOT NULL THEN 1 END) AS Present,
        COUNT_BIG(CASE WHEN Status = 'on-time' THEN 1 END) AS OnTime,
        COUNT_BIG(CASE WHEN Status = 'late' THEN 1 END) AS Late,
        COUNT_BIG(CASE WHEN Status IN ('excused', 'unexcused') THEN 1 END) AS Absent,
        COUNT_BIG(CASE WHEN Status = 'excused' THEN 1 END) AS Excused,
        COUNT_BIG(CASE WHEN Status = 'unexcused' THEN 1 END) AS Unexcused,
        COUNT_BIG(CASE WHEN IsExpected = 1 AND Completed = 1 AND FirstCheckIn IS NOT NULL THEN 1 END) AS RateNumerator,
        COUNT_BIG(CASE WHEN IsExpected = 1 AND Completed = 1 AND (Status IS NULL OR Status <> 'excused') THEN 1 END) AS RateDenominator
        """;

    private const string EmptySource = """
        SELECT CAST(NULL AS uniqueidentifier) Id, CAST(NULL AS uniqueidentifier) CatechistId,
            CAST(NULL AS uniqueidentifier) ScheduleId, CAST(NULL AS date) LessonDate,
            CAST(NULL AS datetime2(7)) CheckedInAt WHERE 1 = 0
        """;

    public async Task<AttendanceReportOptions> OptionsAsync(AttendanceReportScope scope,
        IReadOnlyList<AcademicYearDto> years, CancellationToken ct)
    {
        if (!scope.ShowClassrooms && !scope.ShowDivisions)
            return new(years, [], []);

        var current = from room in db.Set<Classroom>()
                      join division in db.Set<Division>() on room.DivisionId equals division.Id
                      where room.AcademicYearId == scope.AcademicYearId
                      select new { ClassroomId = room.Id, ClassroomLabel = room.Name, DivisionId = division.Id, DivisionLabel = division.Name };
        var historical = from membership in db.Set<RosterMembership>()
                         join roster in db.Set<OccurrenceRoster>()
                            on new { membership.ScheduleId, membership.LessonDate } equals new { roster.ScheduleId, roster.LessonDate }
                         where roster.AcademicYearId == scope.AcademicYearId
                         select new { membership.ClassroomId, membership.ClassroomLabel, membership.DivisionId, membership.DivisionLabel };
        var catalog = await current.ToListAsync(ct);
        var saved = await historical.Distinct().ToListAsync(ct);
        var choices = catalog.Concat(saved).ToArray();

        var classrooms = scope.ShowClassrooms
            ? choices.Where(x => scope.DivisionId == null || x.DivisionId == scope.DivisionId)
                .GroupBy(x => x.ClassroomId).Select(g => g.First())
                .Select(x => new AttendanceReportOption(x.ClassroomId, x.ClassroomLabel, scope.ShowDivisions ? x.DivisionId : null))
                .OrderBy(x => x.Name, StringComparer.Ordinal).ThenBy(x => x.Id).ToArray()
            : [];
        var divisions = scope.ShowDivisions
            ? choices.GroupBy(x => x.DivisionId).Select(g => g.First())
                .Select(x => new AttendanceReportOption(x.DivisionId, x.DivisionLabel))
                .OrderBy(x => x.Name, StringComparer.Ordinal).ThenBy(x => x.Id).ToArray()
            : [];
        return new(years, divisions, classrooms);
    }

    public Task<AttendanceReportData> ReadAsync(AttendanceReportScope scope, string tab, CatalogPage page,
        bool export, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => ReadCoreAsync(scope, tab, page, export, ct), ct);

    private async Task<AttendanceReportData> ReadCoreAsync(AttendanceReportScope scope, string tab, CatalogPage page,
        bool export, CancellationToken ct)
    {
        if (scope.ToDate is null)
            return new(EmptySummary, 0, [], [], [], []);

        return await WithFactsAsync(scope, includeUpcoming: false, includeGroups: false, async (storage, token) =>
        {
            var summary = await SummaryAsync(storage, token);
            if (export)
            {
                var catechists = await RowsAsync(storage, "catechists", null, token);
                var lessons = await RowsAsync(storage, "lessons", null, token);
                var details = await RowsAsync(storage, "details", null, token);
                return new AttendanceReportData(summary, details.TotalCount, [], catechists.Items, lessons.Items, details.Items);
            }
            var result = await RowsAsync(storage, tab, page, token);
            return new AttendanceReportData(summary, result.TotalCount, result.Items, [], [], []);
        }, ct);
    }

    private static readonly AttendanceReportSummary EmptySummary = new(0, 0, 0, 0, 0, 0, 0, 0, 0, 0);

    public async Task<IReadOnlyDictionary<DashboardProjection, object>> ReadWidgetsAsync(AttendanceReportScope scope,
        bool includeUpcoming, IReadOnlyList<DashboardProjection> projections, CancellationToken ct)
    {
        if (scope.ToDate is null)
            return projections.ToDictionary(x => x, x => x.Kind == "statistics" ? (object)EmptySummary : Array.Empty<object>());

        var includeGroups = projections.Any(x => x.Kind == "bars");
        return await SqlServerUnitOfWork.MapAsync(() => WithFactsAsync(scope, includeUpcoming, includeGroups, async (storage, token) =>
        {
            var values = new Dictionary<DashboardProjection, object>();
            IReadOnlyList<AttendanceReportRow>? visibleLessons = null;
            foreach (var projection in projections)
            {
                values[projection] = projection.Kind switch
                {
                    "statistics" => await SummaryAsync(storage, token),
                    "bars" or "line" => await SeriesAsync(storage, projection, token),
                    "timeline" or "calendar" => visibleLessons ??=
                        (await RowsAsync(storage, "visible-lessons", null, token)).Items,
                    "late-and-absent" => (await RowsAsync(storage, "late-and-absent", null, token)).Items,
                    _ => throw new InvalidOperationException("Unhandled dashboard projection.")
                };
            }
            return values;
        }, ct), ct);
    }

    private async Task<T> WithFactsAsync<T>(AttendanceReportScope scope, bool includeUpcoming, bool includeGroups,
        Func<AttendanceMonthStorage, CancellationToken, Task<T>> project, CancellationToken ct)
    {
        var to = scope.ToDate!.Value;
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(30));
        var token = budget.Token;
        var storage = new AttendanceMonthStorage(db);
        try
        {
            while (true)
            {
                var sources = await FindSourcesAsync(storage, scope.FromDate, to, token);
                await db.Database.OpenConnectionAsync(token);
                try
                {
                    await using (var create = storage.Command("""
                        CREATE TABLE #AttendanceReport (
                            ScheduleId uniqueidentifier NULL, ScheduleName nvarchar(max) NULL, LessonDate date NULL,
                            StartTime time(7) NULL, EndTime time(7) NULL, Known bit NULL, Completed bit NULL,
                            CatechistId uniqueidentifier NULL, CatechistName nvarchar(max) NULL, IsExpected bit NULL,
                            FirstCheckIn datetime2(7) NULL, Status varchar(10) NULL, MinutesLate bigint NULL,
                            ClassroomLabels nvarchar(max) NULL, DivisionLabels nvarchar(max) NULL,
                            GroupMemberships nvarchar(max) NULL, StorageState int NOT NULL
                        );
                        """))
                        await create.ExecuteNonQueryAsync(token);
                    var staged = await StageAsync(storage, scope, to, sources, includeUpcoming, includeGroups, token);
                    if (staged == 1)
                        continue;
                    if (staged != 0)
                        throw new InvalidOperationException("Invalid report attendance month storage.");

                    return await project(storage, token);
                }
                finally
                {
                    await db.Database.CloseConnectionAsync();
                }
            }
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new CatalogException("storage_busy");
        }
        catch (SqlException error) when (error.Number == -2 && !ct.IsCancellationRequested)
        {
            throw new CatalogException("storage_busy", error);
        }
    }

    private static async Task<List<AttendanceMonthStorage.RegisteredMonth>> FindSourcesAsync(AttendanceMonthStorage storage,
        DateOnly from, DateOnly to, CancellationToken ct)
    {
        var result = new List<AttendanceMonthStorage.RegisteredMonth>();
        var date = new DateOnly(from.Year, from.Month, 1);
        while (true)
        {
            var month = AttendanceMonth.FromDate(date);
            if (await storage.FindExistingRegistrationAsync(month, ct) is { } source)
                result.Add(source);
            if (month.Contains(to))
                return result;
            date = date.AddMonths(1);
        }
    }

    private const string PersonMemberships = """
        SELECT m.ClassroomId, m.ClassroomLabel, m.DivisionId, m.DivisionLabel
        FROM dbo.RosterMemberships m
        WHERE p.IsExpected = 1 AND m.ScheduleId = p.ScheduleId AND m.LessonDate = p.LessonDate
            AND m.CatechistId = p.CatechistId
        UNION ALL
        SELECT room.Id, room.Name, division.Id, division.Name
        FROM dbo.CatechistAssignments a
        JOIN dbo.Classrooms room ON room.Id = a.ClassroomId AND room.AcademicYearId = @year
        JOIN dbo.Divisions division ON division.Id = room.DivisionId
        WHERE p.IsExpected = 0 AND a.CatechistId = p.CatechistId
        """;

    private static async Task<int> StageAsync(AttendanceMonthStorage storage, AttendanceReportScope scope, DateOnly to,
        List<AttendanceMonthStorage.RegisteredMonth> sources, bool includeUpcoming, bool includeGroups, CancellationToken ct)
    {
        var monthly = sources.Count == 0 ? EmptySource : string.Join("\nUNION ALL\n", sources.Select(source =>
            $"SELECT Id, CatechistId, ScheduleId, LessonDate, CheckedInAt FROM {source.Table} WHERE LessonDate BETWEEN @from AND @to"));
        var groups = includeGroups ? $"""
            (SELECT m.ClassroomId, m.ClassroomLabel, m.DivisionId, m.DivisionLabel
            FROM ({PersonMemberships}) m
            WHERE (@classroom IS NULL OR m.ClassroomId = @classroom)
                AND (@division IS NULL OR m.DivisionId = @division)
            FOR JSON PATH)
            """ : "NULL";
        await using var command = storage.Command($"""
            ;WITH RawCheckIns AS (
                {monthly}
            ), Registered AS (
                SELECT Month, DdlVersion, SchemaId, TableObjectId FROM dbo.AttendanceMonths
                WHERE Month BETWEEN @firstMonth AND @lastMonth
            ), SourceMonths AS (
                SELECT Month, SchemaId, TableObjectId FROM OPENJSON(@sourceMonths)
                    WITH (Month char(6) '$.Month', SchemaId int '$.SchemaId', TableObjectId int '$.TableObjectId')
            ), Integrity AS (
                SELECT CASE
                    WHEN EXISTS (SELECT 1 FROM Registered WHERE DdlVersion <> @ddlVersion
                        OR COALESCE(SCHEMA_ID(Month), -1) <> SchemaId
                        OR COALESCE(OBJECT_ID(QUOTENAME(Month) + N'.[CatechistAttendance]', N'U'), -1) <> TableObjectId) THEN 2
                    WHEN EXISTS (SELECT Month FROM Registered EXCEPT SELECT Month FROM SourceMonths) THEN 1
                    WHEN EXISTS (SELECT Month, SchemaId, TableObjectId FROM SourceMonths
                        EXCEPT SELECT Month, SchemaId, TableObjectId FROM Registered) THEN 2
                    WHEN EXISTS (SELECT 1 FROM dbo.AttendanceReferences r
                        WHERE r.LessonDate BETWEEN @from AND @to
                            AND NOT EXISTS (SELECT 1 FROM RawCheckIns c WHERE c.Id = r.Id AND c.CatechistId = r.CatechistId
                                AND c.ScheduleId = r.ScheduleId AND c.LessonDate = r.LessonDate)) THEN 2
                    ELSE 0 END AS StorageState
            ), Lessons AS (
                SELECT l.ScheduleId, s.Name AS ScheduleName, l.LessonDate, l.StartTime, l.EndTime,
                    CONVERT(bit, CASE WHEN r.ScheduleId IS NULL THEN 0 ELSE 1 END) AS Known,
                    CONVERT(bit, CASE WHEN l.LessonDate < @today OR
                        (l.LessonDate = @today AND l.EndTime <= CONVERT(time(7), @now)) THEN 1 ELSE 0 END) AS Completed
                FROM dbo.LessonScheduleLessons l
                JOIN dbo.LessonSchedules s ON s.Id = l.ScheduleId
                LEFT JOIN dbo.OccurrenceRosters r ON r.ScheduleId = l.ScheduleId AND r.LessonDate = l.LessonDate
                WHERE l.LessonDate BETWEEN @from AND @to AND s.Status = 0
                    AND (r.ScheduleId IS NULL OR r.AcademicYearId = @year)
                    AND (@includeUpcoming = 1 OR l.LessonDate < @today OR
                        (l.LessonDate = @today AND l.StartTime <= CONVERT(time(7), @now)))
            ), EarliestCheckIns AS (
                SELECT c.ScheduleId, c.LessonDate, c.CatechistId, MIN(c.CheckedInAt) AS FirstCheckIn
                FROM RawCheckIns c JOIN Lessons l ON l.ScheduleId = c.ScheduleId AND l.LessonDate = c.LessonDate
                GROUP BY c.ScheduleId, c.LessonDate, c.CatechistId
            ), People AS (
                SELECT COALESCE(c.ScheduleId, e.ScheduleId) AS ScheduleId, COALESCE(c.LessonDate, e.LessonDate) AS LessonDate,
                    COALESCE(c.CatechistId, e.CatechistId) AS CatechistId, c.FirstCheckIn, e.DisplayName,
                    CONVERT(bit, CASE WHEN e.CatechistId IS NULL THEN 0 ELSE 1 END) AS IsExpected
                FROM EarliestCheckIns c
                FULL OUTER JOIN (
                    SELECT e.ScheduleId, e.LessonDate, e.CatechistId, e.DisplayName
                    FROM dbo.ExpectedCatechists e JOIN Lessons l ON l.ScheduleId = e.ScheduleId AND l.LessonDate = e.LessonDate
                ) e ON e.ScheduleId = c.ScheduleId AND e.LessonDate = c.LessonDate AND e.CatechistId = c.CatechistId
            ), MatchingPeople AS (
                SELECT p.*, COALESCE(c.SurnameAndMiddleName + N' ' + c.GivenName, p.DisplayName) AS CatechistName
                FROM People p LEFT JOIN dbo.Catechists c ON c.Id = p.CatechistId
                WHERE (@search IS NULL OR REPLACE(REPLACE(
                    COALESCE(c.SurnameAndMiddleName + N' ' + c.GivenName, p.DisplayName), NCHAR(273), N'd'), NCHAR(272), N'D')
                    COLLATE Latin1_General_100_CI_AI LIKE @search ESCAPE N'\')
                    AND ((@classroom IS NULL AND @division IS NULL) OR EXISTS (
                        SELECT 1 FROM ({PersonMemberships}) m
                        WHERE (@classroom IS NULL OR m.ClassroomId = @classroom)
                            AND (@division IS NULL OR m.DivisionId = @division)))
            ), Facts AS (
                SELECT l.*, p.CatechistId, p.CatechistName, p.IsExpected, p.FirstCheckIn,
                    CASE WHEN p.FirstCheckIn IS NOT NULL AND minutes.AfterStart <= 0 THEN 'on-time'
                        WHEN p.FirstCheckIn IS NOT NULL THEN 'late'
                        WHEN l.Completed = 1 AND p.IsExpected = 1 AND a.Active = 1 THEN 'excused'
                        WHEN l.Completed = 1 AND p.IsExpected = 1 THEN 'unexcused' END AS Status,
                    CASE WHEN p.FirstCheckIn IS NOT NULL THEN
                        CASE WHEN minutes.AfterStart < 0 THEN CONVERT(bigint, 0) ELSE minutes.AfterStart END END AS MinutesLate,
                    CASE WHEN @showClasses = 1 AND p.CatechistId IS NOT NULL THEN (
                        SELECT DISTINCT m.ClassroomLabel AS Label FROM ({PersonMemberships}) m
                        ORDER BY Label FOR JSON PATH) END AS ClassroomLabels,
                    CASE WHEN @showDivisions = 1 AND p.CatechistId IS NOT NULL THEN (
                        SELECT DISTINCT m.DivisionLabel AS Label FROM ({PersonMemberships}) m
                        ORDER BY Label FOR JSON PATH) END AS DivisionLabels,
                    {groups} AS GroupMemberships
                FROM Lessons l LEFT JOIN MatchingPeople p ON p.ScheduleId = l.ScheduleId AND p.LessonDate = l.LessonDate
                LEFT JOIN dbo.AttendanceLeaves a ON a.ScheduleId = p.ScheduleId AND a.LessonDate = p.LessonDate
                    AND a.CatechistId = p.CatechistId
                CROSS APPLY (SELECT DATEDIFF_BIG(minute, l.StartTime, CONVERT(time(7), p.FirstCheckIn)) AS AfterStart) minutes
                WHERE @personFilter = 0 OR p.CatechistId IS NOT NULL
            )
            INSERT INTO #AttendanceReport
            SELECT f.*, i.StorageState
            FROM Integrity i LEFT JOIN Facts f ON i.StorageState = 0
            OPTION (RECOMPILE);
            SELECT TOP (1) StorageState FROM #AttendanceReport;
            """,
            Param("@year", SqlDbType.UniqueIdentifier, scope.AcademicYearId),
            Param("@from", SqlDbType.Date, scope.FromDate), Param("@to", SqlDbType.Date, to),
            Param("@now", SqlDbType.DateTime2, scope.Now), Param("@today", SqlDbType.Date, DateOnly.FromDateTime(scope.Now)),
            Param("@includeUpcoming", SqlDbType.Bit, includeUpcoming),
            Param("@firstMonth", SqlDbType.Char, AttendanceMonth.FromDate(scope.FromDate).ToString(), 6),
            Param("@lastMonth", SqlDbType.Char, AttendanceMonth.FromDate(to).ToString(), 6),
            Param("@sourceMonths", SqlDbType.NVarChar, JsonSerializer.Serialize(sources), -1),
            Param("@ddlVersion", SqlDbType.Int, AttendanceMonthStorage.DdlVersion),
            Param("@search", SqlDbType.NVarChar, SearchPattern(scope.Search), 802),
            Param("@classroom", SqlDbType.UniqueIdentifier, scope.ClassroomId),
            Param("@division", SqlDbType.UniqueIdentifier, scope.DivisionId),
            Param("@showClasses", SqlDbType.Bit, scope.ShowClassrooms),
            Param("@showDivisions", SqlDbType.Bit, scope.ShowDivisions),
            Param("@personFilter", SqlDbType.Bit, scope.HasPersonFilter));
        return (int)(await command.ExecuteScalarAsync(ct))!;
    }

    private static async Task<AttendanceReportSummary> SummaryAsync(AttendanceMonthStorage storage, CancellationToken ct)
    {
        await using var command = storage.Command($"""
            SELECT COUNT_BIG(DISTINCT CatechistId),
                (SELECT COUNT_BIG(*) FROM (SELECT ScheduleId, LessonDate
                    FROM #AttendanceReport WHERE ScheduleId IS NOT NULL GROUP BY ScheduleId, LessonDate) uniqueLessons),
                {Counts}
            FROM #AttendanceReport;
            """);
        await using var result = await command.ExecuteReaderAsync(ct);
        await result.ReadAsync(ct);
        return new(result.GetInt64(0), result.GetInt64(1), result.GetInt64(2), result.GetInt64(3), result.GetInt64(4),
            result.GetInt64(5), result.GetInt64(6), result.GetInt64(7), result.GetInt64(8), result.GetInt64(9));
    }

    private static async Task<PageFiltered<AttendanceReportRow>> RowsAsync(AttendanceMonthStorage storage, string tab,
        CatalogPage? page, CancellationToken ct)
    {
        const string DetailColumns = """
            SELECT ScheduleId, ScheduleName, LessonDate, StartTime, EndTime, CatechistId, CatechistName,
                FirstCheckIn, Status, MinutesLate, ClassroomLabels, DivisionLabels
            """;
        const string DetailOrder = "ORDER BY LessonDate DESC, StartTime, ScheduleId, CatechistName, CatechistId";
        const string LateOrAbsent = "FROM #AttendanceReport WHERE Status IN ('late', 'excused', 'unexcused')";
        var (query, countFrom, order) = tab switch
        {
            "catechists" => ($"""
                SELECT p.CatechistId, p.CatechistName, p.TotalLessons, p.Present, p.OnTime, p.Late, p.Absent, p.Excused, p.Unexcused,
                    p.RateNumerator, p.RateDenominator,
                    ({Labels("ClassroomLabels")}), ({Labels("DivisionLabels")})
                FROM (
                    SELECT CatechistId, MAX(CatechistName) AS CatechistName, COUNT_BIG(*) AS TotalLessons,
                        {Counts}
                    FROM #AttendanceReport WHERE CatechistId IS NOT NULL GROUP BY CatechistId
                ) p
                """, "FROM (SELECT DISTINCT CatechistId FROM #AttendanceReport WHERE CatechistId IS NOT NULL) p",
                "ORDER BY CatechistName, CatechistId"),
            "lessons" => ($"""
                SELECT ScheduleId, ScheduleName, LessonDate, StartTime, EndTime,
                    CASE WHEN Known = 1 THEN COUNT_BIG(CASE WHEN IsExpected = 1 THEN 1 END) END,
                    {Counts}
                FROM #AttendanceReport WHERE ScheduleId IS NOT NULL
                GROUP BY ScheduleId, ScheduleName, LessonDate, StartTime, EndTime, Known
                """, "FROM (SELECT DISTINCT ScheduleId, LessonDate FROM #AttendanceReport WHERE ScheduleId IS NOT NULL) l",
                "ORDER BY LessonDate DESC, StartTime, ScheduleId"),
            "visible-lessons" => ("""
                SELECT DISTINCT ScheduleId, ScheduleName, LessonDate, StartTime, EndTime,
                    CONVERT(char(36), ScheduleId) COLLATE Latin1_General_100_BIN2 AS ScheduleSort
                FROM #AttendanceReport WHERE ScheduleId IS NOT NULL
                """, "FROM (SELECT DISTINCT ScheduleId, LessonDate FROM #AttendanceReport WHERE ScheduleId IS NOT NULL) l",
                "ORDER BY LessonDate, StartTime, ScheduleSort"),
            "late-and-absent" => (DetailColumns + "\n" + LateOrAbsent, LateOrAbsent, DetailOrder),
            _ => (DetailColumns + "\nFROM #AttendanceReport WHERE Status IS NOT NULL",
                "FROM #AttendanceReport WHERE Status IS NOT NULL", DetailOrder)
        };

        var paging = page is null ? "" : " OFFSET @offset ROWS FETCH NEXT @size ROWS ONLY";
        await using var command = storage.Command($"SELECT COUNT_BIG(*) {countFrom};\n{query}\n{order}{paging};",
            Param("@offset", SqlDbType.Int, page?.Offset), Param("@size", SqlDbType.Int, page?.Size));
        await using var reader = await command.ExecuteReaderAsync(ct);
        await reader.ReadAsync(ct);
        var count = reader.GetInt64(0);
        if (page is null && count > 1_048_571)
            throw new CatalogException("export_capacity_exceeded");
        await reader.NextResultAsync(ct);
        var rows = new List<AttendanceReportRow>();
        while (await reader.ReadAsync(ct))
        {
            rows.Add(tab switch
            {
                "catechists" => new(CatechistId: reader.GetGuid(0), CatechistName: reader.GetString(1),
                    TotalLessons: reader.GetInt64(2), Present: reader.GetInt64(3), OnTime: reader.GetInt64(4),
                    Late: reader.GetInt64(5), Absent: reader.GetInt64(6), Excused: reader.GetInt64(7),
                    Unexcused: reader.GetInt64(8), RateNumerator: reader.GetInt64(9), RateDenominator: reader.GetInt64(10),
                    ClassroomLabels: ReadLabels(reader, 11), DivisionLabels: ReadLabels(reader, 12)),
                "lessons" => new(ScheduleId: reader.GetGuid(0), ScheduleName: reader.GetString(1),
                    LessonDate: reader.GetFieldValue<DateOnly>(2), StartTime: reader.GetFieldValue<TimeOnly>(3),
                    EndTime: reader.GetFieldValue<TimeOnly>(4), Expected: reader.IsDBNull(5) ? null : reader.GetInt64(5),
                    Present: reader.GetInt64(6), OnTime: reader.GetInt64(7), Late: reader.GetInt64(8), Absent: reader.GetInt64(9),
                    Excused: reader.GetInt64(10), Unexcused: reader.GetInt64(11),
                    RateNumerator: reader.GetInt64(12), RateDenominator: reader.GetInt64(13)),
                "visible-lessons" => new(ScheduleId: reader.GetGuid(0), ScheduleName: reader.GetString(1),
                    LessonDate: reader.GetFieldValue<DateOnly>(2), StartTime: reader.GetFieldValue<TimeOnly>(3),
                    EndTime: reader.GetFieldValue<TimeOnly>(4)),
                _ => new(ScheduleId: reader.GetGuid(0), ScheduleName: reader.GetString(1),
                    LessonDate: reader.GetFieldValue<DateOnly>(2), StartTime: reader.GetFieldValue<TimeOnly>(3),
                    EndTime: reader.GetFieldValue<TimeOnly>(4), CatechistId: reader.GetGuid(5), CatechistName: reader.GetString(6),
                    CheckedInAt: reader.IsDBNull(7) ? null : reader.GetDateTime(7), Status: reader.GetString(8),
                    MinutesLate: reader.IsDBNull(9) ? null : reader.GetInt64(9),
                    ClassroomLabels: ReadLabels(reader, 10), DivisionLabels: ReadLabels(reader, 11))
            });
        }
        return new(rows, page?.Number ?? 1, page?.Size ?? rows.Count, count);
    }

    private static async Task<IReadOnlyList<DashboardSeriesPoint>> SeriesAsync(AttendanceMonthStorage storage,
        DashboardProjection projection, CancellationToken ct)
    {
        var query = projection.Kind == "bars" ? BarQuery(projection.Grouping) : LineQuery(projection.Grouping);
        await using var command = storage.Command(query);
        await using var result = await command.ExecuteReaderAsync(ct);
        var points = new List<DashboardSeriesPoint>();
        while (await result.ReadAsync(ct))
        {
            points.Add(new(result.IsDBNull(0) ? null : result.GetGuid(0), result.IsDBNull(1) ? null : result.GetString(1),
                result.IsDBNull(2) ? null : result.GetFieldValue<DateOnly>(2), result.GetInt64(3), result.GetInt64(4),
                result.GetInt64(5), result.GetInt64(6), result.GetInt64(7), result.GetInt64(8),
                result.GetInt64(9), result.GetInt64(10)));
        }
        return points;
    }

    private static string BarQuery(string? grouping)
    {
        var (key, label) = grouping == "classroom" ? ("ClassroomId", "ClassroomLabel") : ("DivisionId", "DivisionLabel");
        return $"""
            SELECT m.GroupId, MAX(m.Label) AS Label, NULL AS BucketStart, {Counts}
            FROM #AttendanceReport p
            CROSS APPLY (
                SELECT GroupId, MAX(Label) AS Label
                FROM OPENJSON(p.GroupMemberships)
                    WITH (GroupId uniqueidentifier '$.{key}', Label nvarchar(max) '$.{label}')
                GROUP BY GroupId
            ) m
            WHERE p.CatechistId IS NOT NULL
            GROUP BY m.GroupId
            ORDER BY Label, m.GroupId;
            """;
    }

    private static string LineQuery(string? interval)
    {
        var bucket = interval switch
        {
            "week" => "DATEADD(day, -(DATEDIFF(day, CONVERT(date, '00010101', 112), LessonDate) % 7), LessonDate)",
            "month" => "DATEFROMPARTS(YEAR(LessonDate), MONTH(LessonDate), 1)",
            _ => "LessonDate"
        };
        return $"""
            SELECT NULL AS GroupId, NULL AS Label, {bucket} AS BucketStart, {Counts}
            FROM #AttendanceReport
            WHERE ScheduleId IS NOT NULL
            GROUP BY {bucket}
            HAVING COUNT_BIG(CASE WHEN CatechistId IS NOT NULL THEN 1 END) > 0
            ORDER BY BucketStart;
            """;
    }

    private static string Labels(string column) => $"""
        SELECT DISTINCT json.Label FROM #AttendanceReport r
        CROSS APPLY OPENJSON(r.{column}) WITH (Label nvarchar(max) '$.Label') json
        WHERE r.CatechistId = p.CatechistId ORDER BY json.Label FOR JSON PATH
        """;

    private static IReadOnlyList<string>? ReadLabels(SqlDataReader reader, int ordinal)
    {
        if (reader.IsDBNull(ordinal))
            return null;
        return JsonSerializer.Deserialize<LabelValue[]>(reader.GetString(ordinal))!.Select(x => x.Label).ToArray();
    }

    private static string? SearchPattern(string? value) => value is null ? null :
        "%" + value.Replace((char)273, 'd').Replace((char)272, 'D').Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal).Replace("_", "\\_", StringComparison.Ordinal)
            .Replace("[", "\\[", StringComparison.Ordinal) + "%";

    private static SqlParameter Param(string name, SqlDbType type, object? value, int size = 0) =>
        new(name, type, size) { Value = value ?? DBNull.Value };

    private sealed record LabelValue(string Label);
}
