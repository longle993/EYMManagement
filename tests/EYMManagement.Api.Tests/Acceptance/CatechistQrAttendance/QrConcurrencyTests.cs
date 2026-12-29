using System.Data;
using System.Net;
using System.Net.Http.Json;
using Microsoft.Data.SqlClient;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;
using static EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance.QrFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance;

public sealed class QrConcurrencyTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Reissue_and_scan_recheck_which_code_is_current_in_both_commit_orders(bool scanFirst)
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE", "REISSUE");
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        var person = await qr.CatechistAsync("Luân");
        var schedule = await qr.ScheduleAsync();
        var token = await qr.SeedScanTokenAsync(person);
        qr.Clock.SetVietnam($"{Date}T07:59:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("replacement-race-scanner", "QR_ATTENDANCE", "SCAN");
        using var observer = OpenCatalogConnection(qr.Factory);
        using var blocker = OpenCatalogConnection(qr.Factory);
        if (!scanFirst)
        {
            using var trigger = observer.CreateCommand();
            trigger.CommandText = """
                CREATE TRIGGER dbo.TR_QrTestHoldReplacement ON dbo.CatechistQrCodes AFTER UPDATE AS
                BEGIN
                    SET NOCOUNT ON;
                    DECLARE @status int;
                    EXEC @status = sys.sp_getapplock @Resource=N'EYM.QrTest.Replacement', @LockMode='Shared',
                        @LockOwner='Transaction', @LockTimeout=10000, @DbPrincipal='public';
                    IF @status < 0 THROW 50801, 'Test fixture replacement gate timed out', 1;
                END
                """;
            await trigger.ExecuteNonQueryAsync();
        }
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        await HoldGateAsync(blocker, transaction, scanFirst
            ? "EYMManagement.Catalog.CatechistAttendance.Month.202612"
            : "EYM.QrTest.Replacement");
        var lesson = Lesson(schedule);
        var replacePath = $"{Codes}/{person:D}/reissue";
        var leading = scanFirst ? ScanAsync(scanner, lesson, token) : qr.Admin.PostAsync(replacePath, null);
        var leader = await WaitForBarrierAsync(observer, blocker.ServerProcessId, leading);
        var following = scanFirst ? qr.Admin.PostAsync(replacePath, null) : ScanAsync(scanner, lesson, token);
        await WaitForBarrierAsync(observer, leader, following);
        await transaction.CommitAsync();

        if (scanFirst)
        {
            await SensitiveStatusAsync(leading, HttpStatusCode.OK);
            await SensitiveStatusAsync(following, HttpStatusCode.NoContent);
        }
        else
        {
            await SensitiveStatusAsync(leading, HttpStatusCode.NoContent);
            await ProblemAsync(following, HttpStatusCode.NotFound, "qr_code_unusable");
        }
        await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.NotFound, "qr_code_unusable");
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.CatechistQrCodes"));
        Assert.Equal([scanFirst ? "1" : "0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
    }

    [Fact]
    public async Task Two_concurrent_issues_keep_one_code_and_two_scans_keep_one_attendance()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        var person = await qr.CatechistAsync("Song");
        var schedule = await qr.ScheduleAsync();
        using var observer = OpenCatalogConnection(qr.Factory);
        using var issueBlocker = OpenCatalogConnection(qr.Factory);
        await using (var issueTx = (SqlTransaction)await issueBlocker.BeginTransactionAsync())
        {
            await HoldCatechistLockAsync(issueBlocker, issueTx, person);
            var first = qr.Admin.PostAsJsonAsync($"{Codes}/issue", new { catechistIds = new[] { person } });
            var second = qr.Admin.PostAsJsonAsync($"{Codes}/issue", new { catechistIds = new[] { person } });
            await WaitForBlockedCountAsync(observer, issueBlocker.ServerProcessId, 2, first, second);
            await issueTx.CommitAsync();
            var issued = await Task.WhenAll(JsonAsync(first, HttpStatusCode.OK), JsonAsync(second, HttpStatusCode.OK));
            Assert.Equal(new[] { "issued", "skipped" }, issued.Select(result =>
                result.GetProperty("results")[0].GetProperty("outcome").GetString()).Order(StringComparer.Ordinal));
        }

        var token = await qr.SeedScanTokenAsync(person);
        qr.Clock.SetVietnam($"{Date}T07:59:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("race-scanner", "QR_ATTENDANCE", "SCAN");
        using var other = await qr.StaffAsync("other-race-scanner", "QR_ATTENDANCE", "SCAN");
        using var scanBlocker = OpenCatalogConnection(qr.Factory);
        await using var scanTx = (SqlTransaction)await scanBlocker.BeginTransactionAsync();
        await HoldGateAsync(scanBlocker, scanTx, "EYMManagement.Catalog.CatechistAttendance.Month.202612");
        var leading = ScanAsync(scanner, Lesson(schedule), token);
        var leader = await WaitForBarrierAsync(observer, scanBlocker.ServerProcessId, leading);
        var following = ScanAsync(other, Lesson(schedule), token);
        await WaitForBarrierAsync(observer, leader, following);
        await scanTx.CommitAsync();
        var results = await Task.WhenAll(leading, following);
        try
        {
            Assert.Equal(new[] { HttpStatusCode.OK, HttpStatusCode.Conflict }, results.Select(result => result.StatusCode).Order());
            var rejected = Assert.Single(results, result => result.StatusCode == HttpStatusCode.Conflict);
            await ProblemAsync(Task.FromResult(rejected), HttpStatusCode.Conflict, "qr_already_checked_in");
        }
        finally
        {
            foreach (var result in results)
                result.Dispose();
        }
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.CatechistQrCodes"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
    }

    [Fact]
    public async Task Two_concurrent_reissues_leave_one_renderable_current_code_and_preserve_attendance()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE", "REISSUE", "VIEW");
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        var person = await qr.CatechistAsync("Lượt");
        var schedule = await qr.ScheduleAsync();
        await IssueAsync(qr.Admin, person);
        var previous = await PngAsync(qr.Admin, $"{Codes}/{person:D}/image");
        var token = await qr.SeedScanTokenAsync(person);
        qr.Clock.SetVietnam($"{Date}T07:59:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("double-reissue-scanner", "QR_ATTENDANCE", "SCAN");
        var lesson = Lesson(schedule);
        await SensitiveStatusAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.OK);
        var reissue = $"{Codes}/{person:D}/reissue";
        using var observer = OpenCatalogConnection(qr.Factory);
        using var blocker = OpenCatalogConnection(qr.Factory);
        await using (var transaction = (SqlTransaction)await blocker.BeginTransactionAsync())
        {
            await HoldCatechistLockAsync(blocker, transaction, person);
            var first = qr.Admin.PostAsync(reissue, null);
            var second = qr.Admin.PostAsync(reissue, null);
            await WaitForBlockedCountAsync(observer, blocker.ServerProcessId, 2, first, second);
            await transaction.CommitAsync();
            await Task.WhenAll(
                SensitiveStatusAsync(first, HttpStatusCode.NoContent),
                SensitiveStatusAsync(second, HttpStatusCode.NoContent));
        }
        Assert.NotEqual(previous, await PngAsync(qr.Admin, $"{Codes}/{person:D}/image"));
        await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.NotFound, "qr_code_unusable");
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.CatechistQrCodes"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Scan_waiting_at_month_provision_rechecks_the_exact_finish_and_live_grant(bool revoke)
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        var person = await qr.CatechistAsync("Trễ");
        var schedule = await qr.ScheduleAsync(ends: "08:30:00", late: 45);
        var token = await qr.SeedScanTokenAsync(person);
        qr.Clock.SetVietnam($"{Date}T08:29:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("waiting-scanner", "QR_ATTENDANCE", "SCAN");
        using var observer = OpenCatalogConnection(qr.Factory);
        using var blocker = OpenCatalogConnection(qr.Factory);
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        await HoldGateAsync(blocker, transaction, "EYMManagement.Catalog.CatechistAttendance.Month.202612");
        var pending = ScanAsync(scanner, Lesson(schedule), token);
        await WaitForBarrierAsync(observer, blocker.ServerProcessId, pending);
        if (revoke)
        {
            var scanningRole = Guid.Parse(Assert.Single(CatalogSql.ReadStrings(observer, """
                SELECT Id FROM dbo.Roles WHERE NormalizedName = N'WAITING-SCANNER'
                """)));
            await ExpectAsync(qr.Admin.DeleteAsync(Grant(scanningRole, "QR_ATTENDANCE", "SCAN")), HttpStatusCode.NoContent);
        }
        else
        {
            qr.Clock.SetVietnam($"{Date}T08:30:00");
        }
        await transaction.CommitAsync();
        await ProblemAsync(pending,
            revoke ? HttpStatusCode.Forbidden : HttpStatusCode.Conflict,
            revoke ? "forbidden" : "qr_lesson_unavailable");
        Assert.Equal(["0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
    }

    private static async Task HoldGateAsync(SqlConnection blocker, SqlTransaction transaction, string resource)
    {
        using var gate = blocker.CreateCommand();
        gate.Transaction = transaction;
        gate.CommandText = """
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock @Resource = @resource,
                @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 5000, @DbPrincipal = 'public';
            SELECT @result;
            """;
        gate.Parameters.Add("@resource", SqlDbType.NVarChar, 255).Value = resource;
        Assert.True(Convert.ToInt32(await gate.ExecuteScalarAsync()) >= 0);
    }

    private static async Task<int> WaitForBarrierAsync(SqlConnection observer, int blocker, Task<HttpResponseMessage> pending)
    {
        using var query = observer.CreateCommand();
        query.CommandText = """
            SELECT TOP (1) CONVERT(int, session_id) FROM sys.dm_exec_requests
            WHERE database_id=DB_ID() AND blocking_session_id=@blocker
            """;
        query.Parameters.Add("@blocker", SqlDbType.Int).Value = blocker;
        var deadline = DateTime.UtcNow.AddSeconds(10);
        while (DateTime.UtcNow < deadline)
        {
            if (pending.IsCompleted)
            {
                using var early = await pending;
                Assert.Fail($"The fixture did not observe a blocked scan. HTTP {(int)early.StatusCode}.");
            }
            if (await query.ExecuteScalarAsync() is int waiter)
                return waiter;
            await Task.Delay(25);
        }
        throw new TimeoutException("The scan did not reach the SQL lock barrier.");
    }

    private static async Task HoldCatechistLockAsync(SqlConnection blocker, SqlTransaction transaction, Guid catechistId)
    {
        using var command = blocker.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "SELECT 1 FROM dbo.Catechists WITH (UPDLOCK, HOLDLOCK) WHERE Id = @id";
        command.Parameters.Add("@id", SqlDbType.UniqueIdentifier).Value = catechistId;
        Assert.Equal(1, Convert.ToInt32(await command.ExecuteScalarAsync()));
    }

    private static async Task WaitForBlockedCountAsync(SqlConnection observer, int blocker, int expected,
        params Task<HttpResponseMessage>[] pending)
    {
        using var query = observer.CreateCommand();
        query.CommandText = """
            WITH blocked_requests AS (
                SELECT session_id FROM sys.dm_exec_requests
                WHERE database_id = DB_ID() AND blocking_session_id = @blocker
                UNION ALL
                SELECT waiting.session_id FROM sys.dm_exec_requests AS waiting
                INNER JOIN blocked_requests AS leading ON waiting.blocking_session_id = leading.session_id
                WHERE waiting.database_id = DB_ID()
            )
            SELECT COUNT(DISTINCT session_id) FROM blocked_requests
            """;
        query.Parameters.Add("@blocker", SqlDbType.Int).Value = blocker;
        var deadline = DateTime.UtcNow.AddSeconds(10);
        while (DateTime.UtcNow < deadline)
        {
            foreach (var request in pending)
            {
                if (request.IsCompleted)
                {
                    using var early = await request;
                    Assert.Fail($"The fixture did not observe {expected} blocked requests. HTTP {(int)early.StatusCode}.");
                }
            }
            if (Convert.ToInt32(await query.ExecuteScalarAsync()) >= expected)
                return;
            await Task.Delay(25);
        }
        throw new TimeoutException($"Expected {expected} requests to reach the SQL lock barrier.");
    }
}
