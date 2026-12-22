using System.Net;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.Data.SqlClient;
using static EYMManagement.Api.LessonScheduling.Tests.LessonSchedulingFixture;

namespace EYMManagement.Api.LessonScheduling.Tests;

public sealed class LessonScheduleConcurrencyTests
{
    [Fact]
    public async Task Conflicts_report_the_stored_interval_and_leave_create_and_update_atomic()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var first = await fixture.UserAsync("first-owner", Actions);
        var second = await fixture.UserAsync("second-owner", Actions);
        var reserved = Rule(start: "2026-12-20", end: "2026-12-27");
        reserved["earlyAttendanceMinutes"] = 60;
        reserved["lateAttendanceMinutes"] = 60;
        await CreateDetailAsync(first, reserved);
        var candidates = new[]
        {
            ("08:00:00", "11:00:00"), ("07:00:00", "09:00:00"), ("10:00:00", "12:00:00"),
            ("09:00:00", "10:00:00"), ("07:00:00", "12:00:00")
        }.Select(window => Rule("Competing multi-date", end: "2026-12-27",
            begins: window.Item1, finishes: window.Item2)).ToArray();
        foreach (var conflict in candidates)
        {
            AssertConflict(await ExpectProblemAsync(await CreateAsync(second, conflict), HttpStatusCode.Conflict,
                "lesson_schedule_overlap"), "2026-12-20");
        }
        using var db = fixture.OpenSql();
        Assert.Equal(1, fixture.Count(db, "schedules"));
        Assert.Equal(2, fixture.Count(db, "lessons"));

        var original = await CreateDetailAsync(second, Rule(end: "2026-12-13"));
        var id = Id(original);
        foreach (var conflict in candidates)
        {
            AssertConflict(await ExpectProblemAsync(await UpdateAsync(second, id, conflict), HttpStatusCode.Conflict,
                "lesson_schedule_overlap"), "2026-12-20");
        }
        Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(second, id)));
        Assert.Equal(2, fixture.Count(db, "schedules"));
        Assert.Equal(4, fixture.Count(db, "lessons"));
        await CreateDetailAsync(second, Rule(start: "2026-12-20", end: "2026-12-20",
            begins: "11:00:00", finishes: "11:30:00"));
        await CreateDetailAsync(second, Rule(start: "2026-12-20", end: "2026-12-21", weekdays: ["monday"]));
        Assert.Equal(id, Id(await ExpectJsonAsync(UpdateAsync(second, id, Rule("Self-excluded", end: "2026-12-13")),
            HttpStatusCode.OK)));
    }

    [Fact]
    public async Task Independent_hosts_wait_on_the_same_writer_gate_and_only_one_overlap_commits()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var first = await fixture.UserAsync("race-first", Actions);
        await using var otherHost = fixture.CreateHost();
        var second = await fixture.UserAsync("race-second", Actions, host: otherHost);
        using var gate = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var blockingSession = CatalogSql.GetSessionId(gate);
        await using var tx = (SqlTransaction)await gate.BeginTransactionAsync();
        await HoldGateAsync(gate, tx);
        var firstWrite = CreateAsync(first, Rule("First contender"));
        await WaitForGateWaitersAsync(observer, blockingSession, fixture, 1);
        var secondWrite = CreateAsync(second, Rule("Second contender"));
        await WaitForGateWaitersAsync(observer, blockingSession, fixture, 2);
        await tx.CommitAsync();

        var replies = await Task.WhenAll(firstWrite, secondWrite).WaitAsync(TimeSpan.FromSeconds(20));
        using var winner = Assert.Single(replies, response => response.StatusCode == HttpStatusCode.Created);
        using var loser = Assert.Single(replies, response => response.StatusCode == HttpStatusCode.Conflict);
        var detail = await ExpectJsonAsync(winner, HttpStatusCode.Created);
        AssertConflict(await ExpectProblemAsync(loser, HttpStatusCode.Conflict, "lesson_schedule_overlap"), "2026-12-06");
        Assert.True(JsonElement.DeepEquals(detail, await GetDetailAsync(second, Id(detail))));
        Assert.Equal(1, fixture.Count(observer, "schedules"));
        Assert.Equal(1, fixture.Count(observer, "lessons"));
    }

    [Fact]
    public async Task A_waiter_resamples_after_the_gate_and_rejects_a_change_at_the_existing_cutoff()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        fixture.Clock.SetVietnam("2026-12-06T07:59:00");
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("gate-waiter", Actions);
        var original = await CreateDetailAsync(caller, Rule());
        var id = Id(original);
        using var gate = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var blockingSession = CatalogSql.GetSessionId(gate);
        await using var tx = (SqlTransaction)await gate.BeginTransactionAsync();
        await HoldGateAsync(gate, tx);
        var pending = UpdateAsync(caller, id, Rule("After waiting", begins: "09:00:00"));
        await WaitForBlockedAsync(observer, blockingSession, fixture, 1);
        fixture.Clock.SetVietnam("2026-12-06T08:00:00");
        await tx.CommitAsync();
        await ExpectProblemAsync(await pending.WaitAsync(TimeSpan.FromSeconds(20)), HttpStatusCode.Conflict,
            "lesson_schedule_started");
        Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(caller, id)));
        Assert.Equal(1, fixture.Count(observer, "lessons"));
    }

    [Theory]
    [InlineData("commit")]
    [InlineData("existing cutoff")]
    [InlineData("proposed cutoff")]
    [InlineData("storage busy")]
    public async Task A_paused_replacement_exposes_one_committed_version_and_respects_the_final_cutoff(string outcome)
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        fixture.Clock.SetVietnam("2026-12-06T07:59:00");
        await fixture.LoginAdminAsync();
        var writer = await fixture.UserAsync("paused-writer", Actions);
        await using var readerHost = fixture.CreateHost();
        var reader = await fixture.UserAsync("replacement-reader", ["VIEW"], host: readerHost);
        var original = await CreateDetailAsync(writer, Rule(end: "2026-12-13",
            begins: outcome == "proposed cutoff" ? "09:00:00" : "08:00:00"));
        var id = Id(original);
        using var blocker = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        using var setup = observer.CreateCommand();
        setup.CommandText = "CREATE TABLE dbo.LessonFixtureBarrier (Id int NOT NULL PRIMARY KEY, Step int NOT NULL); INSERT dbo.LessonFixtureBarrier VALUES (1, 0);";
        setup.ExecuteNonQuery();
        setup.CommandText = """
            CREATE TRIGGER dbo.LessonFixturePause ON dbo.LessonScheduleLessons AFTER DELETE AS
            BEGIN
                SET NOCOUNT ON;
                UPDATE dbo.LessonFixtureBarrier SET Step = Step + 1 WHERE Id = 1;
            END
            """;
        if (outcome == "storage busy")
            setup.CommandText = setup.CommandText.Replace("SET NOCOUNT ON;",
                "SET NOCOUNT ON; SET LOCK_TIMEOUT 0;", StringComparison.Ordinal);
        setup.ExecuteNonQuery();
        var blockingSession = CatalogSql.GetSessionId(blocker);
        await using var tx = (SqlTransaction)await blocker.BeginTransactionAsync();
        using var hold = blocker.CreateCommand();
        hold.Transaction = tx;
        hold.CommandText = "UPDATE dbo.LessonFixtureBarrier SET Step = Step + 1 WHERE Id = 1";
        await hold.ExecuteNonQueryAsync();

        var replacementRule = outcome == "proposed cutoff"
            ? Rule("Replacement", end: "2026-12-13")
            : Rule("Replacement", "2026-12-07", "2026-12-14", weekdays: ["monday"]);
        var pending = UpdateAsync(writer, id, replacementRule);
        if (outcome == "storage busy")
        {
            await ExpectProblemAsync(await pending.WaitAsync(TimeSpan.FromSeconds(20)),
                HttpStatusCode.ServiceUnavailable, "storage_busy");
            await tx.RollbackAsync();
            Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(reader, id)));
            Assert.Equal(2, fixture.Count(observer, "lessons"));
            return;
        }
        await WaitForBlockedAsync(observer, blockingSession, fixture, 1);
        Assert.True(JsonElement.DeepEquals(original,
            await GetDetailAsync(reader, id).WaitAsync(TimeSpan.FromSeconds(10))));
        var page = await ExpectJsonAsync(reader.GetAsync(SchedulePath).WaitAsync(TimeSpan.FromSeconds(10)),
            HttpStatusCode.OK);
        Assert.Equal(original.GetProperty("name").GetString(),
            Assert.Single(page.GetProperty("items").EnumerateArray()).GetProperty("name").GetString());
        if (outcome != "commit")
            fixture.Clock.SetVietnam("2026-12-06T08:00:00");
        await tx.CommitAsync();
        using var response = await pending.WaitAsync(TimeSpan.FromSeconds(20));
        if (outcome != "commit")
        {
            if (outcome == "proposed cutoff")
                await ExpectProblemAsync(response, HttpStatusCode.BadRequest, "validation_failed");
            else
                await ExpectProblemAsync(response, HttpStatusCode.Conflict, "lesson_schedule_started");
            Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(reader, id)));
        }
        else
        {
            var replacement = await ExpectJsonAsync(response, HttpStatusCode.OK);
            Assert.Equal("Replacement", replacement.GetProperty("name").GetString());
            Assert.Equal(new[] { "2026-12-07", "2026-12-14" }, Dates(replacement));
            Assert.True(JsonElement.DeepEquals(replacement, await GetDetailAsync(reader, id)));
        }
        Assert.Equal(2, fixture.Count(observer, "lessons"));
        setup.CommandText = "SELECT Step FROM dbo.LessonFixtureBarrier WHERE Id = 1";
        Assert.Equal(outcome == "commit" ? 2 : 1, setup.ExecuteScalar());
    }

    [Fact]
    public async Task An_update_waits_for_a_competing_create_then_preserves_its_original_state()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var first = await fixture.UserAsync("winning-create", Actions);
        await using var otherHost = fixture.CreateHost();
        var second = await fixture.UserAsync("competing-update", Actions, host: otherHost);
        var original = await CreateDetailAsync(second, Rule(begins: "12:00:00", finishes: "13:00:00"));
        var id = Id(original);
        using var barrier = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var blockingSession = CatalogSql.GetSessionId(barrier);
        await using var tx = (SqlTransaction)await barrier.BeginTransactionAsync();
        using var hold = barrier.CreateCommand();
        hold.Transaction = tx;
        hold.CommandText = "SELECT COUNT(*) FROM dbo.LessonScheduleLessons WITH (TABLOCKX, HOLDLOCK)";
        Assert.Equal(1, await hold.ExecuteScalarAsync());
        var winner = CreateAsync(first, Rule("Winner"));
        await WaitForBlockedAsync(observer, blockingSession, fixture, 1);
        var winnerSession = BlockedSession(observer, blockingSession);
        var loser = UpdateAsync(second, id, Rule("Losing replacement"));
        await WaitForBlockedAsync(observer, winnerSession, fixture, 1);
        await tx.CommitAsync();
        var created = await ExpectJsonAsync(winner.WaitAsync(TimeSpan.FromSeconds(20)), HttpStatusCode.Created);
        Assert.Equal("Winner", created.GetProperty("name").GetString());
        AssertConflict(await ExpectProblemAsync(await loser.WaitAsync(TimeSpan.FromSeconds(20)), HttpStatusCode.Conflict,
            "lesson_schedule_overlap"), "2026-12-06");
        Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(second, id)));
        Assert.Equal(2, fixture.Count(observer, "schedules"));
        Assert.Equal(2, fixture.Count(observer, "lessons"));
    }

    [Fact]
    public async Task An_update_queued_behind_cancellation_observes_the_cancelled_target()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var first = await fixture.UserAsync("queued-canceller", Actions);
        await using var otherHost = fixture.CreateHost();
        var second = await fixture.UserAsync("queued-editor", Actions, host: otherHost);
        var original = await CreateDetailAsync(first, Rule(end: "2026-12-13"));
        var id = Id(original);
        using var blocker = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var blockingSession = CatalogSql.GetSessionId(blocker);
        await using var tx = (SqlTransaction)await blocker.BeginTransactionAsync();
        using var hold = blocker.CreateCommand();
        hold.Transaction = tx;
        hold.CommandText = "SELECT COUNT(*) FROM dbo.LessonSchedules WITH (TABLOCKX, HOLDLOCK)";
        Assert.Equal(1, await hold.ExecuteScalarAsync());
        var cancelled = CancelAsync(first, id);
        await WaitForBlockedAsync(observer, blockingSession, fixture, 1);
        var cancellingSession = BlockedSession(observer, blockingSession);
        var queuedUpdate = UpdateAsync(second, id, Rule("Should remain cancelled"));
        await WaitForBlockedAsync(observer, cancellingSession, fixture, 1);
        await tx.CommitAsync();

        using var response = await cancelled.WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        await ExpectProblemAsync(await queuedUpdate.WaitAsync(TimeSpan.FromSeconds(20)),
            HttpStatusCode.Conflict, "lesson_schedule_cancelled");
        var detail = await GetDetailAsync(second, id);
        Assert.Equal("cancelled", detail.GetProperty("status").GetString());
        Assert.Equal(original.GetProperty("name").GetString(), detail.GetProperty("name").GetString());
        Assert.Equal(Dates(original), Dates(detail));
        Assert.Equal(2, fixture.Count(observer, "lessons"));
    }

    private static short BlockedSession(SqlConnection observer, short blocker)
    {
        using var query = observer.CreateCommand();
        query.CommandText = """
            SELECT session_id FROM sys.dm_exec_requests WHERE database_id = DB_ID() AND blocking_session_id = @session
            AND wait_type LIKE 'LCK_M_%'
            """;
        query.Parameters.AddWithValue("@session", blocker);
        var session = Convert.ToInt16(query.ExecuteScalar());
        Assert.True(session > 0);
        return session;
    }

    private static void AssertConflict(JsonElement problem, string date)
    {
        var conflict = problem.GetProperty("conflict");
        Assert.Equal(date, conflict.GetProperty("date").GetString());
        Assert.Equal("08:00:00", conflict.GetProperty("startTime").GetString());
        Assert.Equal("11:00:00", conflict.GetProperty("endTime").GetString());
        Assert.Equal(3, conflict.EnumerateObject().Count());
    }

    private static async Task WaitForGateWaitersAsync(SqlConnection observer, short owner,
        LessonSchedulingFixture fixture, int expected)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        using var query = observer.CreateCommand();
        query.CommandText = """
            SELECT COUNT(DISTINCT waiter.request_session_id)
            FROM sys.dm_tran_locks AS granted
            JOIN sys.dm_tran_locks AS waiter ON waiter.resource_database_id = granted.resource_database_id
                AND waiter.resource_type = granted.resource_type
                AND waiter.resource_description = granted.resource_description
                AND waiter.resource_associated_entity_id = granted.resource_associated_entity_id
            WHERE granted.resource_database_id = DB_ID(@database) AND granted.resource_type = 'APPLICATION'
                AND granted.request_session_id = @owner AND granted.request_status = 'GRANT'
                AND waiter.request_status = 'WAIT'
            """;
        query.Parameters.AddWithValue("@database", fixture.Factory.CatalogDatabaseName);
        query.Parameters.AddWithValue("@owner", owner);
        while (Convert.ToInt32(await query.ExecuteScalarAsync(timeout.Token)) < expected)
            await Task.Delay(30, timeout.Token);
    }

    private static async Task WaitForBlockedAsync(SqlConnection observer, short blocker,
        LessonSchedulingFixture fixture, int expected)
    {
        using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        using var query = observer.CreateCommand();
        query.CommandText = """
            SELECT COUNT(*) FROM sys.dm_exec_requests
            WHERE database_id = DB_ID(@database) AND wait_type LIKE 'LCK_M_%'
            AND blocking_session_id = @session
            """;
        query.Parameters.AddWithValue("@database", fixture.Factory.CatalogDatabaseName);
        query.Parameters.AddWithValue("@session", blocker);
        while (Convert.ToInt32(await query.ExecuteScalarAsync(stop.Token)) < expected)
            await Task.Delay(30, stop.Token);
    }
}
