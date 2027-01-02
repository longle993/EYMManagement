using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class ReportConcurrencyTests
{
    [Fact]
    public async Task Assignment_waiting_past_opening_preserves_first_roster_and_updates_only_future_rosters()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var division = await fixture.DivisionAsync("Clock cutoff division");
        var classroom = await fixture.ClassroomAsync(year, division, "LOCK", "Clock cutoff class");
        var person = await fixture.CatechistAsync("InitiallyAssigned");
        await fixture.AssignAsync(year, classroom, person);
        var schedule = await fixture.SaveAsync(Rule("Wait over cutoff", to: "2026-12-13", roster: Roster(year)));
        await ReplyAsync(fixture.Admin.PutAsJsonAsync($"{Schedules}/{schedule:D}/lessons/{DefaultLesson}",
            new { startTime = "07:30:00", endTime = "10:30:00" }), HttpStatusCode.OK);
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        await fixture.AtAsync("2026-12-06T07:14:59");

        using var blocker = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var blockingSessionId = CatalogSql.GetSessionId(blocker);
        using var gate = blocker.BeginTransaction();
        Assert.True(CatalogSql.RequestWriterGate(blocker, gate) >= 0);
        var removal = fixture.Admin.DeleteAsync($"{Assignments(year)}/{classroom:D}/{person:D}");
        try
        {
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, blockingSessionId,
                fixture.Factory.CatalogDatabaseName, TimeSpan.FromSeconds(3));
            fixture.Clock.Set("2026-12-06T07:15:00");
        }
        finally
        {
            await gate.RollbackAsync();
        }
        await ReplyAsync(removal.WaitAsync(TimeSpan.FromSeconds(15)), HttpStatusCode.NoContent);
        var reopen = Rule("Wait over cutoff", to: "2026-12-13");
        reopen["earlyAttendanceMinutes"] = 0;
        await ReplyAsync(fixture.Admin.PutAsJsonAsync($"{Schedules}/{schedule:D}", reopen), HttpStatusCode.Conflict);
        await fixture.AtAsync("2026-12-13T12:00:00");
        var result = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        var row = Assert.Single(Items(result));
        Assert.Equal(DefaultLesson, Date(row));
        Assert.Equal("unexcused", Status(row));
        Assert.Equal(person, row.GetProperty("catechistId").GetGuid());
        Assert.Equal(2, Count(result.GetProperty("summary"), "totalLessons"));
    }

    [Fact]
    public async Task Registered_storage_failure_cannot_silently_replace_attendance_with_absence()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("StoragePerson");
        var roster = Roster(year, "catechists", [person]);
        var december = await fixture.SaveAsync(Rule("December lesson", roster: roster));
        await fixture.SaveAsync(Rule("January lesson without a provisioned month", "2027-01-03", roster: roster));
        await fixture.AtAsync("2027-01-03T12:00:00");
        await fixture.CheckInAsync(person, december, "2026-12-06T08:00:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));

        var report = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        Assert.Equal(1, Count(report.GetProperty("summary"), "present"));
        Assert.Equal(1, Count(report.GetProperty("summary"), "absent"));
        using var sql = fixture.OpenSql();
        await RunSqlAsync(sql, "UPDATE dbo.AttendanceMonths SET DdlVersion = 99 WHERE Month = '202612'");
        using (var corrupt = await fixture.Admin.GetAsync(Report))
            await AssertStorageFailureAsync(corrupt);
        await RunSqlAsync(sql, "UPDATE dbo.AttendanceMonths SET DdlVersion = 1 WHERE Month = '202612'");
        await RunSqlAsync(sql, "CREATE SCHEMA [202701] AUTHORIZATION [dbo]");
        using var orphan = await fixture.Admin.GetAsync(Report);
        await AssertStorageFailureAsync(orphan);
    }

    [Fact]
    public async Task A_read_racing_first_month_registration_keeps_summary_and_details_from_one_committed_fact_set()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Snapshot person");
        var roster = Roster(year, "catechists", [person]);
        var december = await fixture.SaveAsync(Rule("December fixture", roster: roster));
        var january = await fixture.SaveAsync(Rule("January fixture", "2027-01-03", roster: roster));
        await fixture.AtAsync("2027-01-03T12:00:00");
        var earliest = await fixture.CheckInAsync(person, december, "2026-12-06T08:00:59");
        await fixture.CheckInAsync(person, december, "2026-12-06T08:04:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        const string query = Report + "?tab=details";
        var before = await JsonAsync(fixture.Admin.GetAsync(query));
        AssertSnapshot(before, december, january);
        Assert.Equal(1, Count(before.GetProperty("summary"), "present"));

        var reads = Enumerable.Range(0, 5).Select(_ => fixture.Admin.GetAsync(query)).ToArray();
        var creation = fixture.CheckInAsync(person, january, "2027-01-03T08:04:00");
        var delete = ReplyAsync(fixture.Admin.DeleteAsync(earliest), HttpStatusCode.NoContent);
        foreach (var pending in reads)
            AssertSnapshot(await JsonAsync(pending), december, january);
        await Task.WhenAll(creation, delete);

        var after = await JsonAsync(fixture.Admin.GetAsync(query));
        AssertSnapshot(after, december, january);
        Assert.Equal(2, Count(after.GetProperty("summary"), "present"));
        Assert.Equal(2, Count(after.GetProperty("summary"), "late"));
    }

    private static async Task AssertStorageFailureAsync(HttpResponseMessage response)
    {
        Assert.Contains(response.StatusCode, new[] { HttpStatusCode.InternalServerError, HttpStatusCode.ServiceUnavailable });
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var failure = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("TableObjectId", failure, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("CatechistAttendance]", failure, StringComparison.OrdinalIgnoreCase);
    }

    private static void AssertSnapshot(JsonElement report, Guid december, Guid january)
    {
        var rows = Items(report);
        Assert.Equal(2, rows.Length);
        var dec = Assert.Single(rows, row => ReportTests.ScheduleId(row) == december);
        var jan = Assert.Single(rows, row => ReportTests.ScheduleId(row) == january);
        Assert.Contains(Status(dec), new[] { "on-time", "late" });
        Assert.Contains(Status(jan), new[] { "late", "unexcused" });
        var summary = report.GetProperty("summary");
        Assert.Equal(rows.Count(row => Status(row) is "on-time" or "late"), Count(summary, "present"));
        Assert.Equal(rows.Count(row => Status(row) == "late"), Count(summary, "late"));
        Assert.Equal(rows.Count(row => Status(row) == "unexcused"), Count(summary, "absent"));
    }
}
