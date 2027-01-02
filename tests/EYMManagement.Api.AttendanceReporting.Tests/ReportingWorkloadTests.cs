using System.Diagnostics;
using System.Globalization;
using System.IO.Compression;
using System.Net;
using Microsoft.Data.SqlClient;
using Xunit.Abstractions;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class ReportingWorkloadTests(ITestOutputHelper output)
{
    [Fact]
    public async Task Forty_lesson_year_returns_full_and_selective_report_workbook_and_multi_widget_results()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        await fixture.GrantAdminAsync(("REPORT", "VIEW"), ("REPORT", "EXPORT"), ("DASHBOARD", "VIEW"));
        var year = await fixture.YearAsync("Full workload year");
        var divisions = new[] { await fixture.DivisionAsync("Workload Division A"), await fixture.DivisionAsync("Workload Division B") };
        var classrooms = new List<Guid>();
        for (var index = 0; index < 4; index++)
            classrooms.Add(await fixture.ClassroomAsync(year, divisions[index / 2], $"LOAD{index}", $"Workload Class {index}"));
        var people = new List<Guid>();
        for (var index = 0; index < 200; index++)
        {
            var person = await fixture.CatechistAsync($"Load Person {index:D3}");
            people.Add(person);
            await fixture.AssignAsync(year, classrooms[index % 4], person);
        }
        var additional = await fixture.SaveAsync(Rule("Workload first lesson", "2026-09-05", weekdays: ["saturday"], roster: Roster(year)));
        var sequence = await fixture.SaveAsync(Rule("Workload Sunday lessons", "2026-09-06", YearEnd, roster: Roster(year)));
        var schedule = await JsonAsync(fixture.Admin.GetAsync($"{Schedules}/{sequence:D}"));
        var dates = schedule.GetProperty("lessons").EnumerateArray().Select(lesson => lesson.GetProperty("date").GetString()!).ToArray();
        Assert.Equal(39, dates.Length);
        Assert.Equal(9, dates.Select(date => date[..7]).Distinct().Count());
        await fixture.AtAsync("2027-05-31T12:00:00");
        await fixture.CheckInAsync(people[0], additional, "2026-09-05T08:00:00");
        foreach (var date in dates)
            await fixture.CheckInAsync(people[0], sequence, date + "T08:00:00");
        var readerRole = await fixture.RoleAsync("Workload reader",
            [.. CoreRead, .. CohortRead, ("ACADEMIC_YEAR", "VIEW"), ("REPORT", "VIEW"), ("REPORT", "EXPORT"), ("DASHBOARD", "VIEW")]);
        using var viewer = await fixture.UserAsync("workload-reader", readerRole);
        var layout = await DashboardTests.CreateLayoutAsync(fixture.Admin, "Workload attendance layout", [readerRole], widgets:
        [
            new { kind = "statistics", size = "half" },
            new { kind = "bars", size = "half", options = new { groupBy = "division" } },
            new { kind = "line", size = "half", options = new { interval = "month" } },
            new { kind = "timeline", size = "half" }, new { kind = "calendar", size = "half" },
            new { kind = "late-and-absent", size = "half" }
        ]);
        await DashboardTests.ArrangeAsync(fixture.Admin, layout, [layout]);

        using var sql = fixture.OpenSql();
        await RunSqlAsync(sql, "ALTER DATABASE CURRENT SET QUERY_STORE = ON (OPERATION_MODE = READ_WRITE, QUERY_CAPTURE_MODE = ALL)");
        output.WriteLine("LocalDB {0}; {1}; 40 lessons, 200 catechists, 4 classrooms, 40 check-ins across 9 months.",
            sql.ServerVersion, Environment.OSVersion);
        foreach (var (filter, expectedPeople) in new[] { ("", 200), ($"&classroomId={classrooms[0]:D}", 50) })
        {
            var query = $"?academicYearId={year:D}&fromDate={YearStart}&toDate={YearEnd}{filter}";
            var maxExpected = expectedPeople * 40;
            var report = await MeasureAsync($"Report ({expectedPeople} people)",
                () => JsonAsync(viewer.GetAsync(Report + query + "&tab=details")));
            Assert.Equal(40, Count(report.GetProperty("summary"), "totalLessons"));
            Assert.Equal(expectedPeople, Count(report.GetProperty("summary"), "totalCatechists"));
            Assert.Equal(maxExpected, Count(report, "totalCount"));
            ReportTests.CheckRate(report.GetProperty("summary"), 40, maxExpected);

            await MeasureAsync($"Workbook ({expectedPeople} people)", async () =>
            {
                using var response = await viewer.GetAsync(Report + "/export" + query);
                await AssertStatusAsync(response, HttpStatusCode.OK);
                using var workbook = new ZipArchive(await response.Content.ReadAsStreamAsync());
                var sheets = ReportTests.SheetRows(workbook);
                Assert.Equal(3, sheets.Length);
                Assert.Equal(maxExpected, sheets.Max(sheet => sheet.Count(row =>
                    row.Any(cell => cell.Contains("Load Person ", StringComparison.Ordinal)))));
                return sheets.Length;
            });

            var widgets = await MeasureAsync($"Six widgets ({expectedPeople} people)",
                () => JsonAsync(viewer.GetAsync($"{Dashboard}/layouts/{layout:D}/widgets{query}&lessonFromDate={YearStart}&lessonToDate={YearEnd}")));
            var items = Items(widgets);
            Assert.Equal(6, items.Length);
            var stats = Assert.Single(items, item => item.GetProperty("kind").GetString() == "statistics").GetProperty("data");
            ReportTests.CheckRate(stats, 40, maxExpected);
        }

        async Task<T> MeasureAsync<T>(string name, Func<Task<T>> read)
        {
            var before = await GetSqlMetricsAsync(sql);
            var watch = Stopwatch.StartNew();
            var result = await read();
            watch.Stop();
            var after = await GetSqlMetricsAsync(sql);
            Assert.True(after.Reads > before.Reads, $"{name} must record report-related SQL reads.");
            Assert.True(after.Plans > 0, $"{name} must record query plans.");
            output.WriteLine("{0}: {1} ms, {2} logical reads, {3} captured Query Store plans.",
                name, watch.ElapsedMilliseconds, Math.Round(after.Reads - before.Reads), after.Plans);
            return result;
        }
    }

    private static async Task<(double Reads, int Plans)> GetSqlMetricsAsync(SqlConnection sql)
    {
        await RunSqlAsync(sql, "EXEC sys.sp_query_store_flush_db");
        using var command = sql.CreateCommand();
        command.CommandText = """
            SELECT COALESCE(SUM(rs.avg_logical_io_reads * rs.count_executions), 0), COUNT(DISTINCT p.plan_id)
            FROM sys.query_store_runtime_stats rs
            JOIN sys.query_store_plan p ON p.plan_id = rs.plan_id
            JOIN sys.query_store_query q ON q.query_id = p.query_id
            JOIN sys.query_store_query_text t ON t.query_text_id = q.query_text_id
            WHERE t.query_sql_text NOT LIKE '%sys.query_store_runtime_stats%'
                AND (t.query_sql_text LIKE '%LessonScheduleLessons%'
                OR t.query_sql_text LIKE '%AttendanceReferences%'
                OR t.query_sql_text LIKE '%CatechistAttendance%')
            """;
        using var reader = await command.ExecuteReaderAsync();
        Assert.True(await reader.ReadAsync());
        return (Convert.ToDouble(reader.GetValue(0), CultureInfo.InvariantCulture), reader.GetInt32(1));
    }
}
