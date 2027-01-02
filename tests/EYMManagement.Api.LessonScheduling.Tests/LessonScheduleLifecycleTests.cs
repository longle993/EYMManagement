using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.Data.SqlClient;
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

        fixture.Clock.SetVietnam("2026-12-06T00:00:00.0000001");
        await ExpectProblemAsync(await CreateAsync(caller, proposedNow), HttpStatusCode.BadRequest, "validation_failed");
        Assert.True(JsonElement.DeepEquals(updated, await GetDetailAsync(caller, id)));
        Assert.True(JsonElement.DeepEquals(future, await GetDetailAsync(caller, Id(future))));
    }

    [Theory]
    [InlineData("2026-12-06T07:59:59", true)]
    [InlineData("2026-12-06T08:30:00", true)]
    [InlineData("2026-12-09T12:00:00", true)]
    [InlineData("2026-12-13T10:29:59.9999999", true)]
    [InlineData("2026-12-13T10:30:00", false)]
    [InlineData("2026-12-13T10:30:00.0000001", false)]
    public async Task Cancellation_uses_the_overridden_end_of_the_last_persisted_occurrence(
        string localTime, bool allowed)
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("last-occurrence-editor", Actions);
        var id = Id(await CreateDetailAsync(caller, Rule(end: "2026-12-15")));
        var original = await ExpectJsonAsync(caller.PutAsJsonAsync(
            $"{Item(id)}/lessons/2026-12-13", new { startTime = "08:00:00", endTime = "10:30:00" }),
            HttpStatusCode.OK);
        Assert.Equal(new[] { "2026-12-06", "2026-12-13" }, Dates(original));

        fixture.Clock.SetVietnam(localTime);
        await CatalogApiFactory.AuthenticateAsync(caller, "last-occurrence-editor");
        if (allowed)
        {
            using var response = await CancelAsync(caller, id);
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            var cancelled = await GetDetailAsync(caller, id);
            Assert.Equal("cancelled", cancelled.GetProperty("status").GetString());
            Assert.True(JsonElement.DeepEquals(original.GetProperty("lessons"), cancelled.GetProperty("lessons")));
        }
        else
        {
            await ExpectProblemAsync(await CancelAsync(caller, id), HttpStatusCode.Conflict, "lesson_schedule_ended");
            Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(caller, id)));
        }
    }

    [Fact]
    public async Task Cancellation_rolls_back_if_the_final_occurrence_ends_before_commit()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("commit-cutoff-canceller", Actions);
        var original = await CreateDetailAsync(caller, Rule());
        var id = Id(original);

        using var observer = fixture.OpenSql();
        using var blocker = fixture.OpenSql();
        var blockingSession = CatalogSql.GetSessionId(blocker);
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        using var hold = blocker.CreateCommand();
        hold.Transaction = transaction;
        // The update lock permits the cancellation read and blocks the save.
        hold.CommandText = "SELECT Id FROM dbo.LessonSchedules WITH (UPDLOCK, HOLDLOCK) WHERE Id = @id;";
        hold.Parameters.AddWithValue("@id", id);
        Assert.Equal(id, await hold.ExecuteScalarAsync());

        var pending = CancelAsync(caller, id);
        try
        {
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, blockingSession,
                fixture.Factory.CatalogDatabaseName, TimeSpan.FromSeconds(5));
            fixture.Clock.SetVietnam("2026-12-06T11:00:00");
        }
        finally
        {
            await transaction.RollbackAsync();
        }

        await ExpectProblemAsync(await pending.WaitAsync(TimeSpan.FromSeconds(20)),
            HttpStatusCode.Conflict, "lesson_schedule_ended");
        await CatalogApiFactory.AuthenticateAsync(caller, "commit-cutoff-canceller");
        Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(caller, id)));
    }

    [Fact]
    public async Task Cancellation_deadline_is_projected_only_for_authorized_active_schedules_with_occurrences()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("deadline-reader", Actions);
        var viewer = await fixture.UserAsync("deadline-viewer", ["VIEW"]);
        var id = Id(await CreateDetailAsync(caller, Rule(end: "2026-12-15")));
        await ExpectJsonAsync(caller.PutAsJsonAsync(
            $"{Item(id)}/lessons/2026-12-13", new { startTime = "08:00:00", endTime = "10:30:00" }),
            HttpStatusCode.OK);
        await ExpectProblemAsync(await CancelAsync(viewer, id), HttpStatusCode.Forbidden, "forbidden");
        await ExpectProblemAsync(await CancelAsync(caller, Guid.NewGuid()), HttpStatusCode.NotFound, "resource_not_found");

        var empty = Id(await CreateDetailAsync(caller, Rule(start: "2026-12-20", end: "2026-12-20")));
        using (var sql = fixture.OpenSql())
        using (var delete = sql.CreateCommand())
        {
            delete.CommandText = "DELETE dbo.LessonScheduleLessons WHERE ScheduleId = @id;";
            delete.Parameters.AddWithValue("@id", empty);
            Assert.Equal(1, await delete.ExecuteNonQueryAsync());
        }

        Assert.Equal(DateTimeOffset.Parse("2026-12-13T10:30:00+07:00"),
            (await ListRow(caller, id)).GetProperty("cancellationDeadline").GetDateTimeOffset());
        Assert.Equal(JsonValueKind.Null, (await ListRow(viewer, id)).GetProperty("cancellationDeadline").ValueKind);
        Assert.Equal(JsonValueKind.Null, (await ListRow(caller, empty)).GetProperty("cancellationDeadline").ValueKind);

        using var response = await CancelAsync(caller, id);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await ListRow(caller, id)).GetProperty("cancellationDeadline").ValueKind);

        async Task<JsonElement> ListRow(HttpClient reader, Guid schedule)
        {
            var page = await ExpectJsonAsync(reader.GetAsync(SchedulePath), HttpStatusCode.OK);
            return Assert.Single(page.GetProperty("items").EnumerateArray(), item => Id(item) == schedule);
        }
    }

}
