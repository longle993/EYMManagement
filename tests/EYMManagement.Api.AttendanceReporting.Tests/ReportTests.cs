using System.Globalization;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using System.Text.Json;
using System.Xml.Linq;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class ReportTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Cancelling_an_in_progress_export_releases_the_workbook_and_allows_a_retry(bool attendanceReport)
    {
        var workspace = Directory.CreateTempSubdirectory("eym-attendance-export-tests-");
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        using var disconnect = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token);
        var staged = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var writeObserved = 0;
        try
        {
            await using var fixture = new ReportingFixture(configureServices: services =>
            {
                // The existing workspace probe pauses a real file write so cancellation does not depend on timing.
                var type = typeof(CatalogDbContext).Assembly.GetType(
                    "EYMManagement.Infrastructure.Catalog.Children.Workbook.WorkbookWorkspace+ProbeOptions", throwOnError: true)!;
                Action<string, Stream?, long, byte[]?, CancellationToken> observe = (point, _, _, _, operation) =>
                {
                    if (point != "stage-before-write" || Interlocked.Exchange(ref writeObserved, 1) != 0)
                        return;
                    staged.TrySetResult();
                    WaitHandle.WaitAny([operation.WaitHandle, deadline.Token.WaitHandle]);
                    operation.ThrowIfCancellationRequested();
                    deadline.Token.ThrowIfCancellationRequested();
                };
                var options = Activator.CreateInstance(type, BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance,
                    null, [workspace.FullName, 5L * 1024 * 1024, 20L * 1024 * 1024, 40L * 1024 * 1024, 16, observe], null)!;
                services.AddSingleton(type, options);
            });
            await fixture.StartAsync();
            var person = await fixture.CatechistAsync("ExportCancellation");
            string export;
            if (attendanceReport)
            {
                await fixture.YearAsync();
                var lesson = await fixture.SaveAsync(Rule("Export cancellation fixture"));
                await fixture.AtAsync("2026-12-06T12:00:00");
                await fixture.CheckInAsync(person, lesson, "2026-12-06T08:00:00");
                await fixture.GrantAdminAsync(("REPORT", "VIEW"), ("REPORT", "EXPORT"));
                export = Report + "/export";
            }
            else
            {
                await fixture.GrantAdminAsync(("CATECHIST", "EXPORT"));
                const string inventoryPath = "/api/catalog/catechists/export/templates";
                var templates = Items(await JsonAsync(fixture.Admin.GetAsync(inventoryPath)));
                var template = Assert.Single(templates, item => item.GetProperty("isDefault").GetBoolean())
                    .GetProperty("id").GetString();
                export = $"{inventoryPath}/{template}/workbook";
            }

            var request = fixture.Admin.GetAsync(export, HttpCompletionOption.ResponseHeadersRead, disconnect.Token);
            var first = await Task.WhenAny(request, staged.Task).WaitAsync(deadline.Token);
            if (first == request)
            {
                using var unexpected = await request;
                await AssertStatusAsync(unexpected, HttpStatusCode.OK);
                Assert.Fail("The response was offered before a workbook stage could be observed.");
            }
            Assert.Single(workspace.EnumerateFiles("*.stage"));
            disconnect.Cancel();
            await Assert.ThrowsAnyAsync<OperationCanceledException>(async () =>
            {
                using var response = await request;
            });
            while (workspace.EnumerateFiles("*.stage").Any())
                await Task.Delay(TimeSpan.FromMilliseconds(25), deadline.Token);

            var staging = fixture.Host.Services.GetRequiredService<IWorkbookFiles>();
            await using (var firstSlot = await staging.BeginAsync(deadline.Token, CancellationToken.None))
            await using (var secondSlot = await staging.BeginAsync(deadline.Token, CancellationToken.None))
                Assert.Empty(workspace.EnumerateFiles("*.stage"));
            using var retry = await fixture.Admin.GetAsync(export, deadline.Token);
            await AssertStatusAsync(retry, HttpStatusCode.OK);
            using var workbook = new ZipArchive(await retry.Content.ReadAsStreamAsync(deadline.Token));
            Assert.Equal(attendanceReport ? 3 : 1, SheetRows(workbook).Length);
            while (workspace.EnumerateFiles("*.stage").Any())
                await Task.Delay(TimeSpan.FromMilliseconds(25), deadline.Token);
        }
        finally
        {
            workspace.Delete(recursive: true);
        }
    }

    [Fact]
    public async Task Report_is_authenticated_and_requires_current_core_and_operation_grants()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        using var anonymous = CatalogApiFactory.OpenClient(fixture.Host);
        await ReplyAsync(anonymous.GetAsync(Report), HttpStatusCode.Unauthorized);
        await ReplyAsync(fixture.Admin.GetAsync(Report), HttpStatusCode.Forbidden);

        var year = await fixture.YearAsync();
        var older = await fixture.YearAsync("Prior year", "2025-09-01", "2026-05-31", false);
        var role = await fixture.RoleAsync("Core report", [.. CoreRead, ("REPORT", "VIEW"), ("REPORT", "EXPORT")]);
        using var viewer = await fixture.UserAsync("core-report", role);
        await fixture.AtAsync("2026-12-06T12:00:00", (viewer, "core-report"));
        var result = await JsonAsync(viewer.GetAsync(Report));
        var explicitCurrent = await JsonAsync(viewer.GetAsync($"{Report}?academicYearId={year:D}"));
        Assert.True(JsonElement.DeepEquals(result, explicitCurrent));
        Assert.Equal(year, result.GetProperty("academicYearId").GetGuid());
        Assert.Equal(YearStart, result.GetProperty("fromDate").GetString());
        Assert.Equal(DefaultLesson, result.GetProperty("toDate").GetString());
        await ReplyAsync(viewer.GetAsync($"{Report}?academicYearId={older:D}"), HttpStatusCode.NotFound);
        await ReplyAsync(viewer.GetAsync($"{Report}?classroomId={Guid.NewGuid():D}"), HttpStatusCode.Forbidden);
        await ReplyAsync(viewer.GetAsync($"{Report}/export"), HttpStatusCode.Forbidden);

        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(role, "CATECHIST", "VIEW")),
            HttpStatusCode.NoContent);
        await ReplyAsync(viewer.GetAsync(Report), HttpStatusCode.Forbidden);
    }

    [Theory]
    [InlineData("CLASS", true, false)]
    [InlineData("DIVISION", false, true)]
    [InlineData("CATECHIST_ASSIGNMENT", true, true)]
    public async Task Report_cohort_filters_and_labels_require_current_source_grants(
        string revokedFunction, bool hideClassroom, bool hideDivision)
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        const string classroomLabel = "Protected report cohort classroom";
        const string divisionLabel = "Protected report cohort division";
        var division = await fixture.DivisionAsync(divisionLabel);
        var classroom = await fixture.ClassroomAsync(year, division, "PROTECTED", classroomLabel);
        var person = await fixture.CatechistAsync("CohortAccessPerson");
        await fixture.AssignAsync(year, classroom, person);
        await fixture.SaveAsync(Rule("Cohort access lesson", roster: Roster(year)));
        var role = await fixture.RoleAsync("Cohort report reader",
            [.. CoreRead, .. CohortRead, ("ACADEMIC_YEAR", "VIEW"), ("REPORT", "VIEW")]);
        using var viewer = await fixture.UserAsync("cohort-report", role);
        await fixture.AtAsync("2026-12-06T12:00:00", (viewer, "cohort-report"));

        const string details = Report + "?tab=details";
        var classFilter = $"{details}&classroomId={classroom:D}";
        var divisionFilter = $"{details}&divisionId={division:D}";
        var before = Assert.Single(Items(await JsonAsync(viewer.GetAsync(details))));
        Assert.Contains(classroomLabel, before.GetRawText());
        Assert.Contains(divisionLabel, before.GetRawText());
        await ReplyAsync(viewer.GetAsync(classFilter), HttpStatusCode.OK);
        await ReplyAsync(viewer.GetAsync(divisionFilter), HttpStatusCode.OK);

        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(role, revokedFunction, "VIEW")),
            HttpStatusCode.NoContent);
        var report = await JsonAsync(viewer.GetAsync(details));
        var row = Assert.Single(Items(report));
        Assert.Equal(person, row.GetProperty("catechistId").GetGuid());
        if (hideClassroom)
        {
            Assert.DoesNotContain(classroomLabel, report.GetRawText());
            Assert.DoesNotContain(classroom.ToString("D"), report.GetRawText(), StringComparison.OrdinalIgnoreCase);
        }
        if (hideDivision)
        {
            Assert.DoesNotContain(divisionLabel, report.GetRawText());
            Assert.DoesNotContain(division.ToString("D"), report.GetRawText(), StringComparison.OrdinalIgnoreCase);
        }
        await ReplyAsync(viewer.GetAsync(classFilter), hideClassroom ? HttpStatusCode.Forbidden : HttpStatusCode.OK);
        await ReplyAsync(viewer.GetAsync(divisionFilter), hideDivision ? HttpStatusCode.Forbidden : HttpStatusCode.OK);
    }

    [Theory]
    [InlineData("2027-06-01T12:00:00", YearStart, YearEnd)]
    [InlineData("2026-08-01T12:00:00", YearStart, null)]
    public async Task The_past_year_uses_all_dates_and_future_year_has_no_results(string now, string from, string? to)
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        await fixture.AtAsync(now);
        var result = await JsonAsync(fixture.Admin.GetAsync(Report));
        Assert.Equal(year, result.GetProperty("academicYearId").GetGuid());
        Assert.Equal(from, result.GetProperty("fromDate").GetString());
        if (to is not null) Assert.Equal(to, result.GetProperty("toDate").GetString());
        Assert.Empty(Items(result));
        Assert.Equal(0, Count(result.GetProperty("summary"), "totalLessons"));
    }

    [Fact]
    public async Task With_no_designated_year_an_authorized_explicit_year_still_resolves_and_bad_dates_are_rejected()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync(isCurrent: false);
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        await fixture.AtAsync("2026-12-31T00:00:00");

        var missing = await JsonAsync(fixture.Admin.GetAsync(Report), HttpStatusCode.NotFound);
        Assert.Equal("current_academic_year_not_selected", missing.GetProperty("code").GetString());
        Assert.Equal(year, (await JsonAsync(fixture.Admin.GetAsync($"{Report}?academicYearId={year:D}")))
            .GetProperty("academicYearId").GetGuid());
        foreach (var dates in new[]
        {
            "fromDate=2026-12-06T00%3A00%3A00", "fromDate=2026-08-31", "toDate=2027-06-01",
            "fromDate=2026-12-20&toDate=2026-12-19"
        })
            await ReplyAsync(fixture.Admin.GetAsync($"{Report}?academicYearId={year:D}&{dates}"), HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Earliest_checkin_wins_and_correction_updates_report_and_dashboard_together()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        await fixture.YearAsync();
        var person = await fixture.CatechistAsync("First");
        var boundary = await fixture.CatechistAsync("MinuteBoundary");
        var schedule = await fixture.SaveAsync(Rule("Start minute"));
        await fixture.GrantAdminAsync(("QR_ATTENDANCE", "SCAN"));
        await fixture.AtAsync("2026-12-06T08:05:00");
        var token = SeedQrToken(fixture, person);
        var receipt = await JsonAsync(fixture.Admin.PostAsJsonAsync(
            $"/api/catalog/qr-attendance/lessons/{schedule:D}/{DefaultLesson}/scan", new { token }));
        Assert.Equal(DateTimeOffset.Parse("2026-12-06T08:05:00+07:00", System.Globalization.CultureInfo.InvariantCulture),
            receipt.GetProperty("checkedInAt").GetDateTimeOffset());
        await fixture.AtAsync("2026-12-06T12:00:00");
        var earlier = await fixture.CheckInAsync(person, schedule, "2026-12-06T08:00:59");
        await fixture.CheckInAsync(boundary, schedule, "2026-12-06T08:01:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        var role = await fixture.RoleAsync("Check-in correction dashboard", [.. CoreRead, ("DASHBOARD", "VIEW")]);
        using var viewer = await fixture.UserAsync("correction-dashboard", role);
        var layout = await DashboardTests.CreateLayoutAsync(fixture.Admin, "Corrected attendance", [role], widgets:
        [
            new { kind = "statistics", size = "half" },
            new { kind = "late-and-absent", size = "half" }
        ]);
        await DashboardTests.ArrangeAsync(fixture.Admin, layout, [layout]);
        var widgetsPath = $"{Dashboard}/layouts/{layout:D}/widgets";

        var before = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        Assert.Equal(2, Items(before).Length);
        AssertDetail(before, person, "on-time", 0);
        AssertDetail(before, boundary, "late", 1);
        var beforeLate = await AssertWidgetCountsAsync(before, 1, 1);
        AssertLate(Assert.Single(beforeLate), boundary, 1);
        await ReplyAsync(fixture.Admin.DeleteAsync(earlier), HttpStatusCode.NoContent);
        var after = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        AssertDetail(after, person, "late", 5);
        var afterLate = await AssertWidgetCountsAsync(after, 0, 2);
        Assert.Equal(2, afterLate.Length);
        AssertLate(Assert.Single(afterLate, row => row.GetProperty("catechistId").GetGuid() == person), person, 5);
        AssertLate(Assert.Single(afterLate, row => row.GetProperty("catechistId").GetGuid() == boundary), boundary, 1);

        async Task<JsonElement[]> AssertWidgetCountsAsync(JsonElement report, int onTime, int late)
        {
            var widgets = Items(await JsonAsync(viewer.GetAsync(widgetsPath)));
            var stats = Assert.Single(widgets, item => item.GetProperty("kind").GetString() == "statistics").GetProperty("data");
            var summary = report.GetProperty("summary");
            foreach (var (metric, expected) in new[] { ("present", 2), ("onTime", onTime), ("late", late) })
            {
                Assert.Equal(expected, Count(summary, metric));
                Assert.Equal(expected, Count(stats, metric));
            }

            return Assert.Single(widgets, item => item.GetProperty("kind").GetString() == "late-and-absent")
                .GetProperty("data").EnumerateArray().ToArray();
        }

        static void AssertLate(JsonElement row, Guid catechist, int minutes)
        {
            Assert.Equal(catechist, row.GetProperty("catechistId").GetGuid());
            Assert.Equal("late", Status(row));
            Assert.Equal(minutes, Count(row, "minutesLate"));
        }
    }

    [Fact]
    public async Task Ongoing_cancelled_completed_and_legacy_lessons_have_distinct_attendance_rules()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Visible");
        var absent = await fixture.CatechistAsync("Expected");
        var roster = Roster(year, "catechists", [person, absent]);
        var legacy = await fixture.SaveAsync(Rule("Legacy actual", "2026-11-29"));
        var completed = await fixture.SaveAsync(Rule("Completed no scans", startTime: "06:00:00", endTime: "07:00:00", roster: roster));
        var empty = await fixture.SaveAsync(Rule("Empty legacy", startTime: "05:00:00", endTime: "06:00:00"));
        var ongoing = await fixture.SaveAsync(Rule("Ongoing", roster: roster));
        var cancelled = await fixture.SaveAsync(Rule("Cancelled", roster: roster, startTime: "13:00:00", endTime: "14:00:00"));
        await ReplyAsync(fixture.Admin.PostAsync($"{Schedules}/{cancelled:D}/cancel", null), HttpStatusCode.NoContent);
        await fixture.SaveAsync(Rule("Future", "2026-12-13", roster: roster));
        await fixture.AtAsync("2026-12-06T09:00:00");
        await fixture.CheckInAsync(person, legacy, "2026-11-29T08:00:00");
        await fixture.CheckInAsync(person, ongoing, "2026-12-06T08:04:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        var report = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details&toDate=2026-12-13"));

        Assert.Equal(4, Count(report.GetProperty("summary"), "totalLessons"));
        Assert.Equal(2, Count(report.GetProperty("summary"), "totalCatechists"));
        Assert.Equal(4, Items(report).Length);
        Assert.Equal("on-time", Status(Assert.Single(Items(report), row => ScheduleId(row) == legacy)));
        Assert.Equal("late", Status(Assert.Single(Items(report), row => ScheduleId(row) == ongoing)));
        Assert.Equal(2, Items(report).Count(row => ScheduleId(row) == completed && Status(row) == "unexcused"));
        Assert.DoesNotContain(Items(report), row => ScheduleId(row) == empty);
        await fixture.AtAsync("2026-12-06T11:00:00");
        var ended = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        Assert.Contains(Items(ended), row => ScheduleId(row) == ongoing && Status(row) == "unexcused"
            && row.GetProperty("catechistId").GetGuid() == absent);
    }

    [Fact]
    public async Task Weighted_rates_and_filters_count_each_matching_person_lesson_once()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var division = await fixture.DivisionAsync("Group");
        var first = await fixture.ClassroomAsync(year, division, "C1", "Class A");
        var second = await fixture.ClassroomAsync(year, division, "C2", "Class B");
        var people = new List<Guid>();
        for (var index = 0; index < 7; index++)
            people.Add(await fixture.CatechistAsync($"Person{index}"));
        await fixture.AssignAsync(year, first, people[0]);
        await fixture.AssignAsync(year, second, people[0]);
        var offRoster = await fixture.CatechistAsync("OffRoster");
        var lessonA = await fixture.SaveAsync(Rule("First", roster: Roster(year, "catechists", [.. people.Take(4)])));
        var lessonB = await fixture.SaveAsync(Rule("Second", "2026-12-13", roster: Roster(year, "catechists", [.. people])));
        await fixture.AtAsync("2026-12-13T12:00:00");
        await fixture.GrantAdminAsync(("CATECHIST_ATTENDANCE_LEAVE", "CREATE"), ("REPORT", "VIEW"));
        await JsonAsync(fixture.Admin.PutAsJsonAsync(Leave(lessonA, people[2]),
            new { expectedVersion = 0, reason = "Private fixture reason" }), HttpStatusCode.Created);
        foreach (var person in new[] { people[0], people[1], offRoster })
            await fixture.CheckInAsync(person, lessonA, "2026-12-06T08:00:00");
        foreach (var person in people)
            await fixture.CheckInAsync(person, lessonB, "2026-12-13T08:00:00");

        var summary = (await JsonAsync(fixture.Admin.GetAsync($"{Report}?toDate={DefaultLesson}"))).GetProperty("summary");
        Assert.Equal(3, Count(summary, "present"));
        Assert.Equal(2, Count(summary, "absent"));
        CheckRate(summary, 2, 3);
        var combined = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        CheckRate(combined.GetProperty("summary"), 9, 10);
        Assert.Contains(Items(combined), row => row.GetProperty("catechistId").GetGuid() == offRoster);
        foreach (var filter in new[] { $"classroomId={first:D}", $"classroomId={second:D}", $"divisionId={division:D}" })
        {
            var filtered = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details&{filter}"));
            var rows = Items(filtered);
            Assert.Equal(2, rows.Length);
            Assert.All(rows, row => Assert.Equal(people[0], row.GetProperty("catechistId").GetGuid()));
        }
        var name = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details&q=%20offroster%20"));
        Assert.Equal(offRoster, Assert.Single(Items(name)).GetProperty("catechistId").GetGuid());
        Assert.Null(name.GetProperty("summary").GetProperty("attendanceRate").GetDoubleOrNull());
    }

    [Fact]
    public async Task Export_contains_rows_beyond_the_first_page_and_keeps_text_literal_in_all_three_sheets()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        await fixture.YearAsync("Export fixture academic year");
        var first = await fixture.CatechistAsync("ExportPerson One");
        var second = await fixture.CatechistAsync("ExportPerson Two");
        var lesson = await fixture.SaveAsync(Rule("=FixtureLesson"));
        await fixture.AtAsync("2026-12-07T12:00:00");
        await fixture.CheckInAsync(first, lesson, "2026-12-06T08:00:00");
        await fixture.CheckInAsync(second, lesson, "2026-12-06T08:04:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"), ("REPORT", "EXPORT"));

        var filtered = $"{Report}?fromDate={DefaultLesson}&toDate={DefaultLesson}&q=ExportPerson";
        var page = await JsonAsync(fixture.Admin.GetAsync(filtered + "&pageSize=1&tab=details"));
        Assert.Single(Items(page));
        Assert.Equal(2, Count(page, "totalCount"));
        var secondPage = await JsonAsync(fixture.Admin.GetAsync(filtered + "&pageSize=1&page=2&tab=details"));
        Assert.NotEqual(Name(Items(page)[0]), Name(Assert.Single(Items(secondPage))));

        using var workbookResponse = await fixture.Admin.GetAsync(filtered.Replace("?", "/export?", StringComparison.Ordinal));
        await AssertStatusAsync(workbookResponse, HttpStatusCode.OK);
        Assert.True(workbookResponse.Headers.CacheControl?.NoStore);
        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            workbookResponse.Content.Headers.ContentType?.MediaType);
        using var workbook = new ZipArchive(await workbookResponse.Content.ReadAsStreamAsync());
        var sheets = SheetRows(workbook);
        Assert.Equal(3, sheets.Length);
        foreach (var sheet in sheets)
        {
            var cells = sheet.SelectMany(row => row).ToArray();
            Assert.Contains(cells, cell => cell.Contains("Export fixture academic year", StringComparison.Ordinal));
            Assert.Contains(cells, cell => cell.Contains("Báo cáo", StringComparison.OrdinalIgnoreCase)
                || cell.Contains("Report", StringComparison.OrdinalIgnoreCase));
            Assert.Contains(cells, cell => IsDate(cell, new DateTime(2026, 12, 6)));
            Assert.Contains(cells, cell => IsDate(cell, new DateTime(2026, 12, 7)));
        }
        Assert.Equal(2, sheets.Count(sheet => sheet.Count(row =>
            row.Any(cell => cell.Contains("ExportPerson ", StringComparison.Ordinal))) == 2));
        Assert.Contains(sheets.SelectMany(sheet => sheet).SelectMany(row => row), cell => cell == "=FixtureLesson");
        using var empty = await fixture.Admin.GetAsync($"{Report}/export?q=NoSuchCatechist");
        Assert.Contains(empty.StatusCode, new[] { HttpStatusCode.NoContent, HttpStatusCode.NotFound, HttpStatusCode.UnprocessableEntity });
        Assert.NotEqual("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", empty.Content.Headers.ContentType?.MediaType);

        static bool IsDate(string cell, DateTime date) =>
            cell.Contains(date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), StringComparison.Ordinal)
            || cell.Contains(date.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture), StringComparison.Ordinal)
            || (double.TryParse(cell, NumberStyles.Float, CultureInfo.InvariantCulture, out var day)
                && day >= date.ToOADate() && day < date.AddDays(1).ToOADate());
    }

    private static string SeedQrToken(ReportingFixture fixture, Guid catechist)
    {
        var secret = RandomNumberGenerator.GetBytes(QrToken.SecretByteLength);
        using var sql = fixture.OpenSql();
        using var command = sql.CreateCommand();
        command.CommandText = """
            INSERT dbo.CatechistQrCodes
                (CatechistId, TokenDigest, ProtectedPayload, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@catechist, @digest, 0x01, SYSUTCDATETIME(), SYSUTCDATETIME(), N'fixture', N'fixture')
            """;
        command.Parameters.AddWithValue("@catechist", catechist);
        command.Parameters.AddWithValue("@digest", SHA256.HashData(secret));
        Assert.Equal(1, command.ExecuteNonQuery());
        return QrToken.Format(secret);
    }

    internal static string[][][] SheetRows(ZipArchive zip)
    {
        XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        string[] strings = zip.GetEntry("xl/sharedStrings.xml") is { } shared
            ? Read(shared).Descendants(ns + "si").Select(item => string.Concat(item.Descendants(ns + "t").Select(text => text.Value))).ToArray()
            : [];
        return zip.Entries.Where(entry => entry.FullName.StartsWith("xl/worksheets/sheet", StringComparison.Ordinal))
            .OrderBy(entry => entry.FullName, StringComparer.Ordinal).Select(entry =>
            {
                var document = Read(entry);
                Assert.Empty(document.Descendants(ns + "f"));
                return document.Descendants(ns + "row").Select(row => row.Elements(ns + "c").Select(cell =>
                {
                    var value = cell.Element(ns + "v")?.Value;
                    return (string?)cell.Attribute("t") == "s"
                        ? strings[int.Parse(value!, System.Globalization.CultureInfo.InvariantCulture)]
                        : value ?? string.Concat(cell.Descendants(ns + "t").Select(text => text.Value));
                }).ToArray()).ToArray();
            }).ToArray();

        static XDocument Read(ZipArchiveEntry entry)
        {
            using var stream = entry.Open();
            return XDocument.Load(stream);
        }
    }

    internal static void CheckRate(JsonElement summary, long numerator, long denominator)
    {
        Assert.Equal(numerator, Count(summary, "rateNumerator"));
        Assert.Equal(denominator, Count(summary, "rateDenominator"));
        Assert.Equal((double)numerator / denominator, summary.GetProperty("attendanceRate").GetDouble(), precision: 5);
    }

    internal static void AssertDetail(JsonElement report, Guid catechist, string status, int lateMinutes)
    {
        var row = Assert.Single(Items(report), row => row.GetProperty("catechistId").GetGuid() == catechist);
        Assert.Equal(status, Status(row));
        Assert.Equal(lateMinutes, Count(row, "minutesLate"));
    }

    internal static Guid ScheduleId(JsonElement row) => row.GetProperty("scheduleId").GetGuid();
}

internal static class ReportJsonExtensions
{
    internal static double? GetDoubleOrNull(this JsonElement value) =>
        value.ValueKind == JsonValueKind.Null ? null : value.GetDouble();
}
