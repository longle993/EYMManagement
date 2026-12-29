using System.Data;
using System.Net;
using System.Net.Http.Json;
using Microsoft.Data.SqlClient;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendancePersistenceTests;

namespace EYMManagement.Api.Tests.Acceptance.CatechistAttendance;

public sealed class AttendanceConcurrencyTests
{
    private const string ScheduleLock = "EYMManagement.Catalog.LessonSchedules.Write";
    private const string FixtureLock = "EYMManagement.Tests.Attendance.OrderedWriter";

    [Theory]
    [InlineData("cancel", true)]
    [InlineData("cancel", false)]
    [InlineData("replace", true)]
    [InlineData("replace", false)]
    [InlineData("delete", true)]
    [InlineData("delete", false)]
    public async Task Attendance_and_parent_changes_serialize_in_both_orders(string operation, bool attendanceFirst)
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2026-12-06T07:45:00");
        await using var otherHost = fixture.NewHost();
        using var other = OpenClient(otherHost);
        await AuthenticateAsync(other, BootstrapUsername);

        using var barrier = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var useTrigger = attendanceFirst || operation == "delete";
        if (useTrigger)
        {
            var (table, triggerEvent) = attendanceFirst ? ("AttendanceReferences", "INSERT") : ("Catechists", "DELETE");
            await ExecuteAsync(observer, $"""
                CREATE TRIGGER dbo.FixtureAttendanceOrder ON dbo.{table} AFTER {triggerEvent} AS
                BEGIN
                    DECLARE @result int;
                    EXEC @result = sys.sp_getapplock @Resource = N'{FixtureLock}', @LockMode = 'Shared',
                        @LockOwner = 'Transaction', @LockTimeout = 20000, @DbPrincipal = 'public';
                    IF @result < 0 THROW 51983, 'fixture order barrier failed', 1;
                END;
                """);
        }

        var gateSession = CatalogSql.GetSessionId(barrier);
        await using var transaction = (SqlTransaction)await barrier.BeginTransactionAsync();
        if (useTrigger)
        {
            await HoldGateAsync(barrier, transaction, FixtureLock);
        }
        else
        {
            using var lockSchedule = barrier.CreateCommand();
            lockSchedule.Transaction = transaction;
            lockSchedule.CommandText = "SELECT Id FROM dbo.LessonSchedules WITH (UPDLOCK, HOLDLOCK) WHERE Id = @schedule";
            lockSchedule.Parameters.Add("@schedule", SqlDbType.UniqueIdentifier).Value = schedule;
            Assert.Equal(schedule, await lockSchedule.ExecuteScalarAsync());
        }
        Task<HttpResponseMessage> first = attendanceFirst ? Create() : ChangeParent();
        var firstSession = Assert.Single(await WaitForWaitersAsync(observer, gateSession, 1, useTrigger, first));
        Task<HttpResponseMessage> second = attendanceFirst ? ChangeParent() : Create();
        await WaitForWaitersAsync(observer, firstSession, 1, operation != "delete", first, second);
        await transaction.CommitAsync();

        var changeStatus = operation == "replace" ? HttpStatusCode.OK : HttpStatusCode.NoContent;
        if (attendanceFirst)
        {
            var created = await JsonAsync(first.WaitAsync(TimeSpan.FromSeconds(30)), HttpStatusCode.Created);
            await ProblemAsync(second.WaitAsync(TimeSpan.FromSeconds(30)), HttpStatusCode.Conflict, "resource_in_use");
            var read = await JsonAsync(fixture.Admin.GetAsync($"{Attendance}/202612/{Id(created):D}"), HttpStatusCode.OK);
            Assert.Equal(catechist, read.GetProperty("catechistId").GetGuid());
            Assert.Equal(schedule, read.GetProperty("scheduleId").GetGuid());
        }
        else
        {
            await ExpectAsync(first.WaitAsync(TimeSpan.FromSeconds(30)), changeStatus);
            if (operation == "cancel")
                await ProblemAsync(second.WaitAsync(TimeSpan.FromSeconds(30)), HttpStatusCode.Conflict, "lesson_schedule_cancelled");
            else
            {
                var problem = await ProblemAsync(second.WaitAsync(TimeSpan.FromSeconds(30)), HttpStatusCode.BadRequest, "validation_failed");
                Assert.True(problem.GetProperty("errors").TryGetProperty(
                    operation == "replace" ? "lessonDate" : "catechistId", out _), problem.GetRawText());
            }
        }

        var count = attendanceFirst ? "1" : "0";
        Assert.Equal([count], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal([count], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        if (attendanceFirst)
            Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
        Assert.Equal([attendanceFirst || operation != "delete" ? "1" : "0"],
            CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.Catechists"));
        Assert.Equal([!attendanceFirst && operation == "replace" ? "2026-12-13" : "2026-12-06"],
            CatalogSql.ReadStrings(observer, "SELECT CONVERT(varchar(10), LessonDate, 23) FROM dbo.LessonScheduleLessons"));

        Task<HttpResponseMessage> Create() => fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:42:00"));
        Task<HttpResponseMessage> ChangeParent() => operation switch
        {
            "cancel" => other.PostAsync($"{Schedule}/{schedule:D}/cancel", null),
            "replace" => other.PutAsJsonAsync($"{Schedule}/{schedule:D}", Rule("2026-12-13")),
            "delete" => other.DeleteAsync($"{FeatureTestApi.Catechists}/{catechist:D}"),
            _ => throw new InvalidOperationException($"Unexpected fixture operation {operation}.")
        };
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Independent_hosts_provision_once_and_resolve_same_second_conflicts(bool sameSecond)
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync("one");
        var otherCatechist = sameSecond ? catechist : await fixture.CatechistAsync("two");
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2026-12-06T07:45:00");
        await using var otherHost = fixture.NewHost();
        using var other = OpenClient(otherHost);
        await AuthenticateAsync(other, BootstrapUsername);

        using var barrier = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var gateSession = CatalogSql.GetSessionId(barrier);
        await using var transaction = (SqlTransaction)await barrier.BeginTransactionAsync();
        await HoldGateAsync(barrier, transaction, ScheduleLock);
        var first = fixture.Admin.PostAsJsonAsync(Attendance, CheckInBody(catechist, schedule, "2026-12-06T07:43:00.1234567"));
        var second = other.PostAsJsonAsync(Attendance, CheckInBody(otherCatechist, schedule, "2026-12-06T07:43:00.9999999"));
        await WaitForWaitersAsync(observer, gateSession, 2, true, first, second);
        await transaction.CommitAsync();

        var responses = await Task.WhenAll(first, second).WaitAsync(TimeSpan.FromSeconds(30));
        var successes = responses.Where(response => response.StatusCode == HttpStatusCode.Created).ToArray();
        Assert.Equal(sameSecond ? 1 : 2, successes.Length);
        var ids = new List<Guid>();
        foreach (var success in successes)
            ids.Add(Id(await JsonAsync(Task.FromResult(success), HttpStatusCode.Created)));
        Assert.Equal(ids.Count, ids.Distinct().Count());
        if (sameSecond)
            await ProblemAsync(Task.FromResult(Assert.Single(responses, response => response.StatusCode != HttpStatusCode.Created)),
                HttpStatusCode.Conflict, "duplicate_attendance");

        var expected = sameSecond ? "1" : "2";
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        Assert.Equal([expected], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal([expected], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
        Assert.Equal(ids.Select(id => id.ToString()).Order(StringComparer.Ordinal),
            CatalogSql.ReadStrings(observer, "SELECT LOWER(CONVERT(varchar(36), Id)) FROM dbo.AttendanceReferences").Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task Busy_month_gate_returns_retryable_503_without_provisioning_or_recording()
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2026-12-06T07:45:00");

        using var barrier = fixture.OpenSql();
        using var observer = fixture.OpenSql();
        var gateSession = CatalogSql.GetSessionId(barrier);
        await using var transaction = (SqlTransaction)await barrier.BeginTransactionAsync();
        await HoldGateAsync(barrier, transaction, "EYMManagement.Catalog.CatechistAttendance.Month.202612");
        var pending = fixture.Admin.PostAsJsonAsync(Attendance, CheckInBody(catechist, schedule, "2026-12-06T07:41:00"));
        await WaitForWaitersAsync(observer, gateSession, 1, true, pending);
        await ProblemAsync(pending.WaitAsync(TimeSpan.FromSeconds(15)), HttpStatusCode.ServiceUnavailable, "storage_busy");

        Assert.Equal(["0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM sys.schemas WHERE name = '202612'"));
        await transaction.CommitAsync();

        await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:41:00");
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
    }

    private static async Task HoldGateAsync(SqlConnection connection, SqlTransaction transaction, string resource)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = """
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock @Resource = @resource, @LockMode = 'Exclusive',
                @LockOwner = 'Transaction', @LockTimeout = 5000, @DbPrincipal = 'public';
            SELECT @result;
            """;
        command.Parameters.Add("@resource", SqlDbType.NVarChar, 255).Value = resource;
        var result = Convert.ToInt32(await command.ExecuteScalarAsync());
        Assert.True(result >= 0, $"Expected to acquire fixture lock; received {result}.");
    }

    private static async Task<List<short>> WaitForWaitersAsync(
        SqlConnection observer, short blocker, int count, bool application, params Task<HttpResponseMessage>[] pending)
    {
        var stop = DateTime.UtcNow.AddSeconds(20);
        using var query = observer.CreateCommand();
        query.CommandTimeout = 10;
        query.CommandText = application
            ? """
                SELECT DISTINCT CONVERT(smallint, waiter.request_session_id)
                FROM sys.dm_tran_locks AS granted
                JOIN sys.dm_tran_locks AS waiter ON waiter.resource_database_id = granted.resource_database_id
                    AND waiter.resource_type = granted.resource_type
                    AND waiter.resource_description = granted.resource_description
                    AND waiter.resource_associated_entity_id = granted.resource_associated_entity_id
                WHERE granted.resource_database_id = DB_ID() AND granted.resource_type = 'APPLICATION'
                    AND granted.request_session_id = @blocker AND granted.request_status = 'GRANT'
                    AND waiter.request_status = 'WAIT'
                """
            : """
                SELECT session_id FROM sys.dm_exec_requests
                WHERE database_id = DB_ID() AND wait_type LIKE 'LCK_M_%' AND blocking_session_id = @blocker
                """;
        query.Parameters.Add("@blocker", SqlDbType.SmallInt).Value = blocker;
        var observed = 0;
        while (DateTime.UtcNow < stop)
        {
            foreach (var request in pending)
            {
                if (!request.IsCompleted)
                    continue;

                using var early = await request;
                var problem = await early.Content.ReadAsStringAsync();
                Assert.Fail($"Expected a blocked request before releasing the fixture barrier. Received {early.StatusCode}: {problem}");
            }

            var sessions = new List<short>();
            await using (var rows = await query.ExecuteReaderAsync())
                while (await rows.ReadAsync())
                    sessions.Add(rows.GetInt16(0));

            if (sessions.Count >= count)
                return sessions;
            observed = Math.Max(observed, sessions.Count);
            await Task.Delay(30);
        }
        throw new TimeoutException($"Observed {observed} of {count} expected SQL waiter(s) behind session {blocker}.");
    }
}
