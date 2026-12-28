using System.Net;
using System.Net.Http.Json;
using EYMManagement.Api.SessionLifecycle.Tests;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.Data.SqlClient;
using static EYMManagement.Api.SessionLifecycle.Tests.SessionLifecycleFixture;

namespace EYMManagement.Api.SessionReplacement.Tests;

public sealed class SessionReplacementConcurrencyTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task TC02_Overlapping_attempt_close_and_prepared_login_serialize_on_attempt_row_and_end_terminal(bool loginFirst)
    {
        using var fixture = new SessionLifecycleFixture();
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        var headers = new Dictionary<string, string> { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId };

        Task<HttpResponseMessage> SendLogin() =>
            SessionReplacementHelper.SendWithHeadersAsync(
                fixture,
                HttpMethod.Post,
                Login,
                headers: headers,
                cookie: attempt.AttemptCookie,
                body: JsonContent.Create(new
                {
                    username = CatalogApiFactory.BootstrapUsername,
                    password = CatalogApiFactory.FixturePassword,
                }));

        Task<HttpResponseMessage> SendClose() =>
            SessionReplacementHelper.SendWithHeadersAsync(
                fixture,
                HttpMethod.Post,
                SessionReplacementHelper.LoginAttemptClose,
                headers: headers,
                cookie: attempt.AttemptCookie);

        HttpResponseMessage loginRes;
        HttpResponseMessage closeRes;

        if (loginFirst)
        {
            // Hold [AccessSession] so login acquires the [AccessLoginAttempt] row lock first and pauses
            // BEFORE committing, then start close and prove via SQL that close blocks on login's SPID.
            using var sessionGate = new TableWriteGate(fixture, "AccessSession");
            var loginTask = SendLogin();
            var loginSpid = await sessionGate.WaitForBlockedSpidAsync();

            var closeTask = SendClose();
            await sessionGate.WaitUntilSessionBlocksAnotherAsync(loginSpid);

            await sessionGate.ReleaseAsync();
            loginRes = await loginTask;
            closeRes = await closeTask;
        }
        else
        {
            // Attach a test-only AFTER UPDATE trigger on [AccessLoginAttempt] that waits on a locked
            // barrier table so close acquires the [AccessLoginAttempt] row lock and pauses BEFORE commit,
            // then start login and prove via SQL that login blocks directly on close's SPID.
            using var closeBarrier = new CloseCommitBarrier(fixture);
            var closeTask = SendClose();
            var closeSpid = await closeBarrier.WaitForBlockedSpidAsync();

            var loginTask = SendLogin();
            await closeBarrier.WaitUntilSessionBlocksAnotherAsync(closeSpid);

            await closeBarrier.ReleaseAsync();
            closeRes = await closeTask;
            loginRes = await loginTask;
        }

        using var ownedLogin = loginRes;
        using var ownedClose = closeRes;

        // Close always confirms terminal 204 with the attempt ID.
        Assert.Equal(HttpStatusCode.NoContent, ownedClose.StatusCode);
        Assert.Equal(attempt.AttemptId, SessionReplacementHelper.ReadSingleHeader(ownedClose, SessionReplacementHelper.AttemptIdHeader));

        if (loginFirst)
        {
            // Login committed first, then close (which waited on login's attempt lock) revoked the issued family.
            var issued = await SessionReplacementHelper.ReadScopedGrantAsync(ownedLogin);
            using var me = await fixture.SendAsync(HttpMethod.Get, Me, bearer: issued.AccessToken);
            await AssertUnauthenticatedAsync(me, issued.AccessToken);
            using var refresh = await SessionReplacementHelper.SendWithHeadersAsync(
                fixture, HttpMethod.Post, Refresh,
                headers: new() { [SessionReplacementHelper.SessionIdHeader] = issued.FamilyId },
                cookie: issued.RefreshCookie);
            await AssertUnauthenticatedAsync(refresh, issued.RefreshCookie);
        }
        else
        {
            // Close acquired the attempt lock first and fenced it, so login cannot issue a session or cookie.
            Assert.NotEqual(HttpStatusCode.OK, ownedLogin.StatusCode);
            Assert.DoesNotContain(SessionReplacementHelper.ReadAllSetCookies(ownedLogin),
                c => c.Name.Value!.StartsWith(SessionReplacementHelper.ScopedRefreshPrefix, StringComparison.Ordinal));
        }

        // Subsequent retry by ID alone confirms terminal state.
        using var retryClose = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttemptClose,
            headers: headers);
        Assert.Equal(HttpStatusCode.NoContent, retryClose.StatusCode);
    }

    [Fact]
    public async Task TC02_Prepared_attempt_queued_before_two_minute_deadline_rechecks_clock_under_attempt_lock()
    {
        using var fixture = new SessionLifecycleFixture();
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        var deadline = Start.AddMinutes(2);
        fixture.Clock.Set(deadline.AddSeconds(-1));

        using var gate = new AttemptWriteGate(fixture);
        var waitingLogin = SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie,
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));
        await gate.WaitForBlockAsync();

        fixture.Clock.Set(deadline);
        await gate.ReleaseAsync();

        using var expired = await waitingLogin;
        Assert.NotEqual(HttpStatusCode.OK, expired.StatusCode);
        Assert.DoesNotContain(SessionReplacementHelper.ReadAllSetCookies(expired),
            c => c.Name.Value!.StartsWith(SessionReplacementHelper.ScopedRefreshPrefix, StringComparison.Ordinal));

        // Expired unused attempt is terminal on close check by ID.
        using var closeCheck = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttemptClose,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId });
        Assert.Equal(HttpStatusCode.NoContent, closeCheck.StatusCode);
    }

    [Fact]
    public async Task AC03_TC01_Issuance_rollback_provides_no_terminal_receipt_and_leaves_prior_family_and_cookie_intact()
    {
        using var fixture = new SessionLifecycleFixture();
        var prior = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);

        using var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
        using var cmd = sql.CreateCommand();
        cmd.CommandText = "ALTER TABLE [AccessSession] WITH NOCHECK ADD CONSTRAINT [ReplacementFixtureRejectInsert] CHECK (1 = 0);";
        await cmd.ExecuteNonQueryAsync();

        using var failed = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new()
            {
                [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId,
                [SessionReplacementHelper.SessionIdHeader] = prior.FamilyId,
            },
            cookie: $"{attempt.AttemptCookie}; {prior.RefreshCookie}",
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));

        Assert.True((int)failed.StatusCode >= 500);
        Assert.False(failed.Headers.Contains(SessionReplacementHelper.AttemptClosedHeader));
        Assert.False(failed.Headers.Contains("Set-Cookie"));

        cmd.CommandText = "ALTER TABLE [AccessSession] DROP CONSTRAINT [ReplacementFixtureRejectInsert];";
        await cmd.ExecuteNonQueryAsync();

        // Prior family must remain active and renewable.
        using var priorMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: prior.AccessToken);
        Assert.Equal(HttpStatusCode.OK, priorMe.StatusCode);
        using var priorRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = prior.FamilyId },
            cookie: prior.RefreshCookie);
        _ = await SessionReplacementHelper.ReadScopedGrantAsync(priorRefresh);
    }

    [Fact]
    public async Task TC01_Account_security_stamp_change_during_replacement_leaves_prior_family_intact_and_issues_no_replacement()
    {
        using var fixture = new SessionLifecycleFixture();
        var prior = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var second = await SessionReplacementHelper.CreateSecondUserAsync(
            fixture, prior.AccessToken, "stamp-race-user", "StampRacePassword!2026");
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);

        using var gate = new AttemptWriteGate(fixture);
        var racingLogin = SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new()
            {
                [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId,
                [SessionReplacementHelper.SessionIdHeader] = prior.FamilyId,
            },
            cookie: $"{attempt.AttemptCookie}; {prior.RefreshCookie}",
            body: JsonContent.Create(new { username = second.Username, password = second.Password }));

        await gate.WaitForBlockAsync();
        // Rotate second user's security stamp before the transaction acquires the attempt lock.
        using (var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory))
        using (var update = sql.CreateCommand())
        {
            update.CommandText = "UPDATE [AccessUser] SET [SecurityStamp] = @stamp WHERE [Id] = @id";
            update.Parameters.AddWithValue("@stamp", Guid.NewGuid().ToString("D"));
            update.Parameters.AddWithValue("@id", second.UserId);
            Assert.Equal(1, await update.ExecuteNonQueryAsync());
        }

        await gate.ReleaseAsync();
        using var response = await racingLogin;
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.DoesNotContain(SessionReplacementHelper.ReadAllSetCookies(response),
            c => c.Name.Value == prior.RefreshCookieName || c.Name.Value!.StartsWith(SessionReplacementHelper.ScopedRefreshPrefix, StringComparison.Ordinal));

        // Prior family remains active and renewable.
        using var priorMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: prior.AccessToken);
        Assert.Equal(HttpStatusCode.OK, priorMe.StatusCode);
    }

    private sealed class CloseCommitBarrier : IDisposable
    {
        private readonly SqlConnection _setup;
        private readonly SqlConnection _blocking;
        private readonly SqlConnection _observer;
        private readonly SqlTransaction _transaction;
        private readonly short _spid;
        private readonly string _catalog;

        internal CloseCommitBarrier(SessionLifecycleFixture fixture)
        {
            _catalog = fixture.Factory.CatalogDatabaseName;
            _setup = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            using (var ddl = _setup.CreateCommand())
            {
                ddl.CommandText = """
                    CREATE TABLE [dbo].[SessionReplacementCloseBarrier] ([Id] INT NOT NULL PRIMARY KEY);
                    INSERT INTO [dbo].[SessionReplacementCloseBarrier] ([Id]) VALUES (1);
                    EXEC(N'CREATE TRIGGER [dbo].[TR_AccessLoginAttempt_CloseBarrier]
                           ON [dbo].[AccessLoginAttempt]
                           AFTER UPDATE
                           AS
                           BEGIN
                               SET NOCOUNT ON;
                               DECLARE @hold INT;
                               SELECT TOP (1) @hold = [Id] FROM [dbo].[SessionReplacementCloseBarrier] WITH (HOLDLOCK);
                           END');
                    """;
                ddl.ExecuteNonQuery();
            }

            _blocking = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _observer = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _spid = CatalogSql.GetSessionId(_blocking);
            _transaction = _blocking.BeginTransaction();
            using var hold = _blocking.CreateCommand();
            hold.Transaction = _transaction;
            hold.CommandText = "SELECT TOP (1) 1 FROM [dbo].[SessionReplacementCloseBarrier] WITH (TABLOCKX, HOLDLOCK)";
            Assert.Equal(1, hold.ExecuteScalar());
        }

        internal async Task<short> WaitForBlockedSpidAsync()
        {
            var deadline = DateTime.UtcNow.AddSeconds(8);
            while (DateTime.UtcNow < deadline)
            {
                using var cmd = _observer.CreateCommand();
                cmd.CommandText = """
                    SELECT TOP (1) session_id
                    FROM sys.dm_exec_requests
                    WHERE blocking_session_id = @spid AND database_id = DB_ID(@db)
                    ORDER BY start_time
                    """;
                cmd.Parameters.AddWithValue("@spid", _spid);
                cmd.Parameters.AddWithValue("@db", _catalog);
                var found = await cmd.ExecuteScalarAsync();
                if (found is short blocked)
                    return blocked;
                await Task.Delay(25);
            }
            throw new TimeoutException($"Timed out waiting for close transaction blocked by barrier SPID {_spid}.");
        }

        internal Task WaitUntilSessionBlocksAnotherAsync(short blockerSpid) =>
            WaitForAttemptLockWaitAsync(_observer, blockerSpid, _catalog);

        internal Task ReleaseAsync() => _transaction.CommitAsync();

        public void Dispose()
        {
            _transaction.Dispose();
            _observer.Dispose();
            _blocking.Dispose();
            try
            {
                using var cleanup = _setup.CreateCommand();
                cleanup.CommandText = """
                    DROP TRIGGER IF EXISTS [dbo].[TR_AccessLoginAttempt_CloseBarrier];
                    DROP TABLE IF EXISTS [dbo].[SessionReplacementCloseBarrier];
                    """;
                cleanup.ExecuteNonQuery();
            }
            catch
            {
                // Best-effort cleanup on disposable test database.
            }
            _setup.Dispose();
        }
    }

    private sealed class TableWriteGate : IDisposable
    {
        private readonly SqlConnection _blocking;
        private readonly SqlConnection _observer;
        private readonly SqlTransaction _transaction;
        private readonly short _spid;
        private readonly string _catalog;

        internal TableWriteGate(SessionLifecycleFixture fixture, string tableName)
        {
            _catalog = fixture.Factory.CatalogDatabaseName;
            _blocking = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _observer = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _spid = CatalogSql.GetSessionId(_blocking);
            _transaction = _blocking.BeginTransaction();
            using var command = _blocking.CreateCommand();
            command.Transaction = _transaction;
            command.CommandText = $"SELECT TOP (1) 1 FROM [{tableName}] WITH (TABLOCKX, HOLDLOCK)";
            _ = command.ExecuteScalar();
        }

        internal async Task<short> WaitForBlockedSpidAsync()
        {
            var deadline = DateTime.UtcNow.AddSeconds(8);
            while (DateTime.UtcNow < deadline)
            {
                using var cmd = _observer.CreateCommand();
                cmd.CommandText = """
                    SELECT TOP (1) session_id
                    FROM sys.dm_exec_requests
                    WHERE blocking_session_id = @spid AND database_id = DB_ID(@db)
                    ORDER BY start_time
                    """;
                cmd.Parameters.AddWithValue("@spid", _spid);
                cmd.Parameters.AddWithValue("@db", _catalog);
                var found = await cmd.ExecuteScalarAsync();
                if (found is short blocked)
                    return blocked;
                await Task.Delay(25);
            }
            throw new TimeoutException($"Timed out waiting for a session blocked by SPID {_spid}.");
        }

        internal async Task WaitForBlockedCountAsync(int expectedCount)
        {
            var deadline = DateTime.UtcNow.AddSeconds(8);
            while (DateTime.UtcNow < deadline)
            {
                using var cmd = _observer.CreateCommand();
                cmd.CommandText = """
                    SELECT COUNT(*)
                    FROM sys.dm_exec_requests
                    WHERE blocking_session_id = @spid AND database_id = DB_ID(@db)
                    """;
                cmd.Parameters.AddWithValue("@spid", _spid);
                cmd.Parameters.AddWithValue("@db", _catalog);
                if (Convert.ToInt32(await cmd.ExecuteScalarAsync()) >= expectedCount)
                    return;
                await Task.Delay(25);
            }
            throw new TimeoutException($"Timed out waiting for {expectedCount} sessions blocked by SPID {_spid}.");
        }

        internal Task WaitUntilSessionBlocksAnotherAsync(short blockerSpid) =>
            WaitForAttemptLockWaitAsync(_observer, blockerSpid, _catalog);

        internal Task ReleaseAsync() => _transaction.CommitAsync();

        public void Dispose()
        {
            _transaction.Dispose();
            _observer.Dispose();
            _blocking.Dispose();
        }
    }

    private static async Task WaitForAttemptLockWaitAsync(SqlConnection observer, short blockerSpid, string catalog)
    {
        var deadline = DateTime.UtcNow.AddSeconds(8);
        while (DateTime.UtcNow < deadline)
        {
            using var cmd = observer.CreateCommand();
            cmd.CommandText = """
                SELECT TOP (1)
                    r.session_id,
                    r.blocking_session_id,
                    r.wait_type,
                    r.wait_resource,
                    SUBSTRING(
                        t.text,
                        (r.statement_start_offset / 2) + 1,
                        ((CASE r.statement_end_offset WHEN -1 THEN DATALENGTH(t.text) ELSE r.statement_end_offset END - r.statement_start_offset) / 2) + 1
                    ) AS current_statement,
                    COALESCE(
                        OBJECT_NAME(p.object_id, DB_ID(@db)),
                        CASE WHEN l.resource_type = 'OBJECT' THEN OBJECT_NAME(l.resource_associated_entity_id, DB_ID(@db)) END
                    ) AS awaited_object
                FROM sys.dm_exec_requests AS r
                CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) AS t
                INNER JOIN sys.dm_tran_locks AS l
                    ON l.request_session_id = r.session_id
                   AND l.resource_database_id = DB_ID(@db)
                   AND l.request_status = 'WAIT'
                LEFT JOIN sys.partitions AS p
                    ON l.resource_type IN ('KEY', 'PAGE', 'RID', 'HOBT')
                   AND l.resource_associated_entity_id = p.hobt_id
                WHERE r.blocking_session_id = @spid
                  AND r.database_id = DB_ID(@db)
                  AND r.wait_type LIKE 'LCK_%'
                ORDER BY r.start_time
                """;
            cmd.Parameters.AddWithValue("@spid", blockerSpid);
            cmd.Parameters.AddWithValue("@db", catalog);
            using var reader = await cmd.ExecuteReaderAsync();
            if (await reader.ReadAsync())
            {
                var blockedSpid = reader.GetInt16(0);
                var actualBlocker = reader.GetInt16(1);
                var waitType = reader.GetString(2);
                var currentStatement = reader.IsDBNull(4) ? string.Empty : reader.GetString(4);
                var awaitedObject = reader.IsDBNull(5) ? string.Empty : reader.GetString(5);
                if (string.Equals(awaitedObject, "AccessLoginAttempt", StringComparison.OrdinalIgnoreCase) &&
                    currentStatement.Contains("AccessLoginAttempt", StringComparison.OrdinalIgnoreCase))
                {
                    Assert.NotEqual(actualBlocker, blockedSpid);
                    Assert.Equal(blockerSpid, actualBlocker);
                    Assert.StartsWith("LCK_", waitType, StringComparison.Ordinal);
                    return;
                }
            }
            await Task.Delay(25);
        }
        throw new TimeoutException($"Timed out waiting for an AccessLoginAttempt lock wait (resolved object + executing statement) blocked by SPID {blockerSpid}.");
    }

    private sealed class AttemptWriteGate : IDisposable
    {
        private readonly SqlConnection _blocking;
        private readonly SqlConnection _observer;
        private readonly SqlTransaction _transaction;
        private readonly short _spid;
        private readonly string _catalog;

        internal AttemptWriteGate(SessionLifecycleFixture fixture)
        {
            _catalog = fixture.Factory.CatalogDatabaseName;
            _blocking = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _observer = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _spid = CatalogSql.GetSessionId(_blocking);
            _transaction = _blocking.BeginTransaction();
            using var command = _blocking.CreateCommand();
            command.Transaction = _transaction;
            command.CommandText = "SELECT TOP (1) 1 FROM [AccessLoginAttempt] WITH (TABLOCKX, HOLDLOCK)";
            Assert.Equal(1, command.ExecuteScalar());
        }

        internal Task WaitForBlockAsync() =>
            CatalogSql.WaitUntilBlockedBySessionAsync(_observer, _spid, _catalog, TimeSpan.FromSeconds(8));

        internal Task ReleaseAsync() => _transaction.CommitAsync();

        public void Dispose()
        {
            _transaction.Dispose();
            _observer.Dispose();
            _blocking.Dispose();
        }
    }
}
