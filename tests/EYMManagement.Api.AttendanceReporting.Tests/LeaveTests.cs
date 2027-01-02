using System.IO.Compression;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class LeaveTests
{
    [Fact]
    public async Task Leave_edits_are_versioned_audited_and_reason_access_is_independent()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Excused");
        var lesson = await fixture.SaveAsync(Rule("Leave auditing", roster: Roster(year, "catechists", [person])));
        await fixture.GrantAdminAsync(("REPORT", "VIEW"), ("REPORT", "EXPORT"));
        var writerRole = await fixture.RoleAsync("Leave writes", ("CATECHIST_ATTENDANCE_LEAVE", "CREATE"),
            ("CATECHIST_ATTENDANCE_LEAVE", "UPDATE"), ("CATECHIST_ATTENDANCE_LEAVE", "DELETE"));
        var reasonRole = await fixture.RoleAsync("Leave reasons", ("CATECHIST_ATTENDANCE_LEAVE", "VIEW"));
        using var writer = await fixture.UserAsync("leave-writer", writerRole);
        using var reasonReader = await fixture.UserAsync("leave-reason-reader", reasonRole);
        var path = Leave(lesson, person);
        const string original = "Private first reason";
        const string correctionA = "Private correction A";
        const string correctionB = "Private correction B";
        const string revocation = "Private revocation reason";

        await ReplyAsync(writer.PutAsJsonAsync(path, new { expectedVersion = 0, reason = " " }), HttpStatusCode.BadRequest);
        var first = await JsonAsync(writer.PutAsJsonAsync(path, new { expectedVersion = 0, reason = original }),
            HttpStatusCode.Created);
        var version = Count(first, "version");
        Assert.DoesNotContain(original, first.GetRawText());
        await ReplyAsync(writer.GetAsync(path + "/reason"), HttpStatusCode.Forbidden);
        await ReplyAsync(reasonReader.PutAsJsonAsync(path, new { expectedVersion = version, reason = correctionA }),
            HttpStatusCode.Forbidden);

        await fixture.AtAsync("2026-12-06T12:00:00", (writer, "leave-writer"), (reasonReader, "leave-reason-reader"));
        var attempts = await Task.WhenAll(
            writer.PutAsJsonAsync(path, new { expectedVersion = version, reason = correctionA }),
            writer.PutAsJsonAsync(path, new { expectedVersion = version, reason = correctionB }));
        try
        {
            var edited = Assert.Single(attempts, response => response.StatusCode == HttpStatusCode.OK);
            Assert.Single(attempts, response => response.StatusCode == HttpStatusCode.Conflict);
            version = Count(await edited.Content.ReadFromJsonAsync<JsonElement>(), "version");
        }
        finally
        {
            foreach (var attempt in attempts) attempt.Dispose();
        }
        using var reasonResponse = await reasonReader.GetAsync(path + "/reason");
        await AssertStatusAsync(reasonResponse, HttpStatusCode.OK);
        Assert.True(reasonResponse.Headers.CacheControl?.NoStore);
        var reason = await reasonResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains(reason.GetProperty("reason").GetString(), new[] { correctionA, correctionB });
        var history = await JsonAsync(reasonReader.GetAsync(path + "/history"));
        AssertAudit(history, fixture.Factory.AccountId("leave-writer"), original);

        var excused = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        Assert.Equal("excused", Status(Assert.Single(Items(excused))));
        Assert.Equal(0, Count(excused.GetProperty("summary"), "rateDenominator"));
        foreach (var value in new[] { original, correctionA, correctionB })
            Assert.DoesNotContain(value, excused.GetRawText());

        using (var export = await fixture.Admin.GetAsync(Report + "/export"))
        {
            await AssertStatusAsync(export, HttpStatusCode.OK);
            using var workbook = new ZipArchive(await export.Content.ReadAsStreamAsync());
            var cells = ReportTests.SheetRows(workbook).SelectMany(sheet => sheet).SelectMany(row => row).ToArray();
            foreach (var value in new[] { original, correctionA, correctionB })
                Assert.DoesNotContain(cells, cell => cell.Contains(value, StringComparison.Ordinal));
        }

        var present = await fixture.CheckInAsync(person, lesson, "2026-12-06T08:03:00");
        Assert.Equal("late", Status(Assert.Single(Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"))))));
        await ReplyAsync(fixture.Admin.DeleteAsync(present), HttpStatusCode.NoContent);
        Assert.Equal("excused", Status(Assert.Single(Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"))))));

        await RevokeAsync(writer, path, version, revocation);
        var unexcused = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        Assert.Equal("unexcused", Status(Assert.Single(Items(unexcused))));
        Assert.Equal(1, Count(unexcused.GetProperty("summary"), "rateDenominator"));
        AssertAudit(await JsonAsync(reasonReader.GetAsync(path + "/history")), fixture.Factory.AccountId("leave-writer"),
            original, revocation);
    }

    [Fact]
    public async Task Removing_and_restoring_a_future_expected_catechist_preserves_leave_history()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Restored");
        var division = await fixture.DivisionAsync("Future cohort");
        var classroom = await fixture.ClassroomAsync(year, division, "F1", "Future class");
        await fixture.AssignAsync(year, classroom, person);
        var restored = await fixture.SaveAsync(Rule("Restored active", roster: Roster(year)));
        var revoked = await fixture.SaveAsync(Rule("Restored revoked", roster: Roster(year), startTime: "13:00:00", endTime: "14:00:00"));
        await fixture.GrantAdminAsync(("REPORT", "VIEW"), ("CATECHIST_ATTENDANCE_LEAVE", "CREATE"),
            ("CATECHIST_ATTENDANCE_LEAVE", "UPDATE"), ("CATECHIST_ATTENDANCE_LEAVE", "DELETE"),
            ("CATECHIST_ATTENDANCE_LEAVE", "VIEW"));
        const string first = "First protected note";
        await JsonAsync(fixture.Admin.PutAsJsonAsync(Leave(restored, person), new { expectedVersion = 0, reason = first }),
            HttpStatusCode.Created);
        var second = await JsonAsync(fixture.Admin.PutAsJsonAsync(Leave(revoked, person),
            new { expectedVersion = 0, reason = "Second protected note" }), HttpStatusCode.Created);
        await fixture.UnassignAsync(year, classroom, person);
        await ReplyAsync(fixture.Admin.PutAsJsonAsync(Leave(revoked, person),
            new { expectedVersion = Count(second, "version"), reason = "Unavailable while removed" }), HttpStatusCode.NotFound);
        AssertAudit(await JsonAsync(fixture.Admin.GetAsync(Leave(restored, person) + "/history")),
            fixture.Factory.AccountId(CatalogApiFactory.BootstrapUsername), first);
        await RevokeAsync(fixture.Admin, Leave(revoked, person), Count(second, "version"), "Removed leave revoked");

        await fixture.AssignAsync(year, classroom, person);
        await fixture.AtAsync("2026-12-06T15:00:00");
        var details = Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details")));
        Assert.Equal("excused", Status(Assert.Single(details, row => ReportTests.ScheduleId(row) == restored)));
        Assert.Equal("unexcused", Status(Assert.Single(details, row => ReportTests.ScheduleId(row) == revoked)));
    }

    private static async Task RevokeAsync(HttpClient client, string path, long expectedVersion, string reason)
    {
        using var request = new HttpRequestMessage(HttpMethod.Delete, path)
        {
            Content = JsonContent.Create(new { expectedVersion, reason })
        };
        await ReplyAsync(client.SendAsync(request), HttpStatusCode.NoContent);
    }

    private static void AssertAudit(JsonElement history, Guid actor, params string[] reasons)
    {
        var rows = history.EnumerateArray().ToArray();
        Assert.All(rows, row =>
        {
            Assert.Equal(actor, row.GetProperty("actorId").GetGuid());
            Assert.Equal(TimeSpan.Zero, row.GetProperty("changedAt").GetDateTimeOffset().Offset);
        });
        foreach (var reason in reasons)
            Assert.Contains(rows, row => row.GetProperty("reason").GetString() == reason);
    }
}
