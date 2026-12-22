using System.Net;
using System.Text.Json;
using static EYMManagement.Api.LessonScheduling.Tests.LessonSchedulingFixture;

namespace EYMManagement.Api.LessonScheduling.Tests;

public sealed class LessonScheduleLifecycleTests
{
    [Fact]
    public async Task Update_preserves_identity_and_metadata_only_leaves_detail_rows_untouched()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("lesson-editor", Actions);
        var rule = Rule(end: "2026-12-20");
        rule["note"] = "Original note";
        rule["earlyAttendanceMinutes"] = long.MaxValue;
        rule["lateAttendanceMinutes"] = 10L;
        var id = Id(await CreateDetailAsync(caller, rule));

        using var db = fixture.OpenSql();
        using var command = db.CreateCommand();
        command.CommandText = "CREATE TABLE dbo.LessonFixtureChanges (Changes int NOT NULL);";
        command.ExecuteNonQuery();
        command.CommandText = """
            CREATE TRIGGER dbo.LessonFixtureObserveDetail ON dbo.LessonScheduleLessons AFTER UPDATE, DELETE AS
            BEGIN
                SET NOCOUNT ON;
                INSERT dbo.LessonFixtureChanges SELECT COUNT(*) FROM deleted;
            END
            """;
        command.ExecuteNonQuery();
        command.CommandText = """
            SELECT CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM dbo.LessonSchedules WHERE Id = @id
            """;
        command.Parameters.AddWithValue("@id", id);
        var beforeAudit = ReadAudit(command);
        fixture.Clock.SetVietnam("2026-12-05T23:59:20");
        var metadata = Rule("Metadata only", end: "2026-12-20", weekdays: ["sunday", "sunday"]);
        metadata["lateAttendanceMinutes"] = 0L;
        var edited = await ExpectJsonAsync(UpdateAsync(caller, id, metadata), HttpStatusCode.OK);
        Assert.Equal(id, Id(edited));
        Assert.Equal("Metadata only", edited.GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, edited.GetProperty("note").ValueKind);
        Assert.Equal(long.MaxValue, edited.GetProperty("earlyAttendanceMinutes").GetInt64());
        Assert.Equal(0, edited.GetProperty("lateAttendanceMinutes").GetInt64());
        Assert.Equal(new[] { "2026-12-06", "2026-12-13", "2026-12-20" }, Dates(edited));
        var afterAudit = ReadAudit(command);
        Assert.Equal(beforeAudit.Created, afterAudit.Created);
        Assert.Equal(beforeAudit.Creator, afterAudit.Creator);
        Assert.True(afterAudit.Updated > beforeAudit.Updated);
        Assert.False(string.IsNullOrWhiteSpace(afterAudit.Editor));
        command.CommandText = "SELECT COALESCE(SUM(Changes), 0) FROM dbo.LessonFixtureChanges";
        Assert.Equal(0, command.ExecuteScalar());

        var replacement = Rule("Replacement", "2026-12-07", "2026-12-14",
            "09:00:00", "10:00:00", ["monday"]);
        var updated = await ExpectJsonAsync(UpdateAsync(caller, id, replacement), HttpStatusCode.OK);
        Assert.Equal(id, Id(updated));
        Assert.Equal(new[] { "2026-12-07", "2026-12-14" }, Dates(updated));
        Assert.All(updated.GetProperty("lessons").EnumerateArray(),
            lesson => Assert.Equal("09:00:00", lesson.GetProperty("startTime").GetString()));
        Assert.Equal(2, fixture.Count(db, "lessons"));
        Assert.Equal(3, command.ExecuteScalar());
        Assert.True(JsonElement.DeepEquals(updated, await GetDetailAsync(caller, id)));

        static (DateTime Created, DateTime Updated, string Creator, string Editor) ReadAudit(
            Microsoft.Data.SqlClient.SqlCommand command)
        {
            using var row = command.ExecuteReader();
            Assert.True(row.Read());
            return (row.GetDateTime(0), row.GetDateTime(1), row.GetString(2), row.GetString(3));
        }
    }

    [Fact]
    public async Task Cancel_retains_both_versions_in_list_and_detail_and_frees_the_times()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("lesson-canceller", Actions);
        var recurring = Rule(end: "2026-12-13");
        var original = await CreateDetailAsync(caller, recurring);
        var originalId = Id(original);
        using var cancelled = await CancelAsync(caller, originalId);
        Assert.Equal(HttpStatusCode.NoContent, cancelled.StatusCode);
        var reused = await CreateDetailAsync(caller, recurring);
        var reusedId = Id(reused);
        Assert.NotEqual(originalId, reusedId);
        var earlier = Id(await CreateDetailAsync(caller, Rule(begins: "07:00:00", finishes: "08:00:00")));
        var detail = await GetDetailAsync(caller, originalId);
        Assert.Equal("cancelled", detail.GetProperty("status").GetString());
        Assert.Equal(Dates(original), Dates(detail));
        Assert.Equal(original.GetProperty("name").GetString(), detail.GetProperty("name").GetString());

        var ordered = new[] { Guid.Empty, originalId, reusedId };
        using var db = fixture.OpenSql();
        var expected = EYMManagement.Api.Tests.Acceptance.CatalogSql.ReadStrings(db,
            "SELECT CONVERT(varchar(36), Id) FROM dbo.LessonSchedules ORDER BY StartDate, StartTime, Id")
            .Select(Guid.Parse).ToArray();
        Assert.Equal(earlier, expected[0]);
        Assert.Contains(ordered[1], expected);
        Assert.Contains(ordered[2], expected);
        for (var page = 1; page <= 4; page++)
        {
            var result = await ExpectJsonAsync(caller.GetAsync($"{SchedulePath}?page={page}&pageSize=1"), HttpStatusCode.OK);
            Assert.Equal(3, result.GetProperty("totalCount").GetInt32());
            Assert.Equal(page, result.GetProperty("page").GetInt32());
            Assert.Equal(1, result.GetProperty("pageSize").GetInt32());
            var items = result.GetProperty("items").EnumerateArray();
            if (page == 4)
            {
                Assert.Empty(items);
                continue;
            }
            var item = Assert.Single(items);
            Assert.Equal(expected[page - 1], Id(item));
            Assert.Equal(Id(item) == originalId ? "cancelled" : "active", item.GetProperty("status").GetString());
        }
        await ExpectProblemAsync(await caller.GetAsync($"{SchedulePath}?page=2147483647&pageSize=100"),
            HttpStatusCode.BadRequest);
        await ExpectProblemAsync(await UpdateAsync(caller, originalId, recurring),
            HttpStatusCode.Conflict, "lesson_schedule_cancelled");
        fixture.Clock.SetVietnam("2026-12-06T08:00:00");
        await CatalogReauthenticate(caller);
        await ExpectProblemAsync(await CancelAsync(caller, originalId), HttpStatusCode.Conflict, "lesson_schedule_cancelled");
        Assert.True(JsonElement.DeepEquals(detail, await GetDetailAsync(caller, originalId)));

        static Task CatalogReauthenticate(HttpClient caller) =>
            EYMManagement.Api.Tests.Acceptance.CatalogApiFactory.AuthenticateAsync(caller, "lesson-canceller");
    }

    [Fact]
    public async Task Existing_and_proposed_first_starts_use_strict_Vietnam_time_with_full_precision()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("lesson-cutoff", Actions);
        var midnight = Rule(begins: "00:00:00", finishes: "00:30:00", end: "2026-12-13");
        midnight["earlyAttendanceMinutes"] = 45;
        var id = Id(await CreateDetailAsync(caller, midnight));
        var future = await CreateDetailAsync(caller, Rule(begins: "01:00:00", finishes: "02:00:00"));
        fixture.Clock.SetVietnam("2026-12-05T23:59:59.9999999");
        midnight["name"] = "Last eligible tick";
        var updated = await ExpectJsonAsync(UpdateAsync(caller, id, midnight), HttpStatusCode.OK);
        Assert.Equal("Last eligible tick", updated.GetProperty("name").GetString());

        fixture.Clock.SetVietnam("2026-12-06T00:00:00");
        var proposedNow = Rule(begins: "00:00:00", finishes: "00:40:00");
        await ExpectProblemAsync(await CreateAsync(caller, proposedNow), HttpStatusCode.BadRequest, "validation_failed");
        await ExpectProblemAsync(await UpdateAsync(caller, Id(future), proposedNow), HttpStatusCode.BadRequest, "validation_failed");
        await ExpectProblemAsync(await UpdateAsync(caller, id, Rule()), HttpStatusCode.Conflict, "lesson_schedule_started");
        await ExpectProblemAsync(await CancelAsync(caller, id), HttpStatusCode.Conflict, "lesson_schedule_started");

        fixture.Clock.SetVietnam("2026-12-06T00:00:00.0000001");
        await ExpectProblemAsync(await CreateAsync(caller, proposedNow), HttpStatusCode.BadRequest, "validation_failed");
        await ExpectProblemAsync(await CancelAsync(caller, id), HttpStatusCode.Conflict, "lesson_schedule_started");
        Assert.True(JsonElement.DeepEquals(updated, await GetDetailAsync(caller, id)));
        Assert.True(JsonElement.DeepEquals(future, await GetDetailAsync(caller, Id(future))));
    }
}
