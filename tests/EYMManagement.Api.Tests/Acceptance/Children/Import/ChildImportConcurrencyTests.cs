using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Xml.Linq;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildImportConcurrencyTests
{
    [Fact]
    public async Task Concurrent_hosts_with_shared_keys_commit_once_and_retry_returns_recorded_counts()
    {
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "shared-test-keys"));
        using var firstHost = Replica(fixture, keys, "excel-test-deployment");
        using var secondHost = Replica(fixture, keys, "excel-test-deployment");
        using var isolatedHost = Replica(fixture, keys, "excel-isolated-deployment");
        using var first = await AuthorizedAsync(fixture, host: firstHost);
        using var second = fixture.CreateAuthorizedClient(secondHost);
        using var isolated = fixture.CreateAuthorizedClient(isolatedHost);
        var id = await Seed(first);
        var bytes = Basic([Text("A4", id.ToString()), Text("C4", "Only once"), ..NewRow(5)]);
        var token = await PreviewToken(first, bytes, mode: Overwrite);
        using var db = OpenCatalogConnection(fixture);
        using (var wrong = await Confirm(isolated, bytes, token, mode: Overwrite))
            await AssertProblemAsync(wrong, HttpStatusCode.Conflict, "import_preview_required");
        Assert.Equal(0, Receipts(db));

        var gateSession = CatalogSql.GetSessionId(db);
        using var gate = db.BeginTransaction();
        try
        {
            Assert.True(CatalogSql.RequestWriterGate(db, gate) >= 0);
            var (startedFirst, startedSecond) = (Confirm(first, bytes, token, mode: Overwrite),
                Confirm(second, bytes, token, mode: Overwrite));
            using var observer = OpenCatalogConnection(fixture);
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, gateSession,
                fixture.CatalogDatabaseName, TimeSpan.FromSeconds(5));
            gate.Commit();

            using var one = await startedFirst;
            using var two = await startedSecond;
            Counts(await Json(one, HttpStatusCode.OK, "First replica confirmation"), 1, 1, 0);
            Counts(await Json(two, HttpStatusCode.OK, "Second replica confirmation"), 1, 1, 0);
        }
        finally
        {
            gate.Dispose();
        }

        Assert.Equal(2, Snapshot(db).Count);
        Assert.Equal(1, Receipts(db));
        var committed = Snapshot(db);
        using var retry = await Confirm(second, bytes, token, mode: Overwrite);
        Counts(await Json(retry, HttpStatusCode.OK, "Lost-response replay"), 1, 1, 0);
        Assert.Equal(committed, Snapshot(db));
        Assert.Equal(1, Receipts(db));
    }

    [Fact]
    public async Task Same_template_ID_with_new_published_bytes_requires_a_fresh_preview()
    {
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "revision-test-keys"));
        var clock = new ManualTime(new DateTimeOffset(2026, 12, 16, 12, 0, 0, TimeSpan.Zero));
        const string deployment = "excel-revision-deployment";
        var template = BasicDeploymentTemplate();
        var originalBundle = DeploymentBundle(template);
        var reformattedBundle = DeploymentBundle(template, SaveOptions.None);
        Assert.False(originalBundle[0].Span.SequenceEqual(reformattedBundle[0].Span));
        Assert.True(XNode.DeepEquals(XDocument.Parse(Encoding.UTF8.GetString(originalBundle[0].Span)),
            XDocument.Parse(Encoding.UTF8.GetString(reformattedBundle[0].Span))));

        using var originalHost = WithImportBundle(fixture, originalBundle,
            services => ConfigureReplica(services, keys, deployment, clock));
        using var revisedHost = WithImportBundle(fixture, reformattedBundle,
            services => ConfigureReplica(services, keys, deployment, clock));
        using var original = await AuthorizedAsync(fixture, host: originalHost);
        using var revised = fixture.CreateAuthorizedClient(revisedHost);
        var oldTemplate = await PublishedBasic(original);
        var newTemplate = await PublishedBasic(revised);
        var oldRevision = oldTemplate.GetProperty("revision").GetString();
        var newRevision = newTemplate.GetProperty("revision").GetString();
        Assert.Matches("^[a-fA-F0-9]{64}$", oldRevision!);
        Assert.Matches("^[a-fA-F0-9]{64}$", newRevision!);
        Assert.NotEqual(oldRevision, newRevision);
        foreach (var field in new[] { "id", "label", "isDefault", "allowedModes", "defaultMode" })
            Assert.Equal(oldTemplate.GetProperty(field).GetRawText(), newTemplate.GetProperty(field).GetRawText());

        var bytes = Basic(NewRow());
        using var preview = await Preview(original, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview against the original revision");
        Assert.Equal(oldRevision, report.GetProperty("templateRevision").GetString());
        Summary(report, 1, 0, 0, 0);
        Assert.True(report.GetProperty("expiresAtUtc").GetDateTimeOffset() > clock.GetUtcNow());
        var oldToken = Token(report);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        using (var rejected = await Confirm(revised, bytes, oldToken))
            await AssertProblemAsync(rejected, HttpStatusCode.Conflict, "import_preview_required", oldToken);
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(0, Receipts(db));

        using (var accepted = await Confirm(original, bytes, oldToken))
            Counts(await Json(accepted, HttpStatusCode.OK, "Confirm against the exact original revision"), 1, 0, 0);
        var originalRow = Assert.Single(Snapshot(db));
        Assert.Equal(1, Receipts(db));

        using var fresh = await Preview(revised, bytes);
        var revisedReport = await Json(fresh, HttpStatusCode.OK, "Preview the same bytes on the new revision");
        Assert.Equal(newRevision, revisedReport.GetProperty("templateRevision").GetString());
        Summary(revisedReport, 1, 0, 0, 0);
        using var applied = await Confirm(revised, bytes, Token(revisedReport));
        Counts(await Json(applied, HttpStatusCode.OK, "Confirm against the new revision"), 1, 0, 0);
        var final = Snapshot(db);
        Assert.Equal(2, final.Count);
        Assert.Contains(originalRow, final);
        Assert.Equal(2, Receipts(db));
    }

    [Theory]
    [InlineData("edit touched", Overwrite, true)]
    [InlineData("delete touched", Overwrite, true)]
    [InlineData("edit touched", NonOverwrite, true)]
    [InlineData("edit unrelated", Overwrite, false)]
    public async Task Independent_Child_changes_invalidate_only_batches_that_read_that_row(string operation, string mode, bool stale)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var touched = await Seed(client, given: "Touched");
        var unrelated = await Seed(client, given: "Unrelated");
        var bytes = Basic([Text("A4", touched.ToString()), Text("C4", "Through import"), ..NewRow(5)]);
        var token = await PreviewToken(client, bytes, mode: mode);
        using var db = OpenCatalogConnection(fixture);
        if (operation == "delete touched")
            FeatureSql.Execute(db, "DELETE FROM Children WHERE Id = @id", ("@id", touched));
        else
            FeatureSql.Execute(db, "UPDATE Children SET GivenName = 'Independent edit' WHERE Id = @id",
                ("@id", operation == "edit unrelated" ? unrelated : touched));
        var before = Snapshot(db);
        using var response = await Confirm(client, bytes, token, mode: mode);
        if (stale)
        {
            await AssertProblemAsync(response, HttpStatusCode.Conflict, "import_preview_stale", token);
            Assert.Equal(before, Snapshot(db));
            Assert.Equal(0, Receipts(db));
        }
        else
        {
            Counts(await Json(response, HttpStatusCode.OK, "Unrelated row change does not stale preview"), 1, 1, 0);
            Assert.Contains(Assert.Single(before, row => row.StartsWith(unrelated.ToString(), StringComparison.OrdinalIgnoreCase)), Snapshot(db));
            Assert.Equal(1, Receipts(db));
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Confirmation_rechecks_expiry_after_waiting_for_the_writer_gate(bool expiredWhileWaiting)
    {
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "expiry-test-keys"));
        var clock = new ManualTime(DateTimeOffset.UtcNow);
        using var host = Replica(fixture, keys, "excel-expiry-deployment", clock);
        using var client = await AuthorizedAsync(fixture, host: host);
        using var db = OpenCatalogConnection(fixture);
        var bytes = Basic(NewRow());
        using var preview = await Preview(client, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview expiring credential");
        var expires = report.GetProperty("expiresAtUtc").GetDateTimeOffset();
        var token = Token(report);
        if (expiredWhileWaiting)
        {
            var gateSession = CatalogSql.GetSessionId(db);
            using var tx = db.BeginTransaction();
            Assert.True(CatalogSql.RequestWriterGate(db, tx) >= 0);
            var confirmation = Confirm(client, bytes, token);
            using var observer = OpenCatalogConnection(fixture);
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, gateSession,
                fixture.CatalogDatabaseName, TimeSpan.FromSeconds(5));
            clock.Set(expires.AddSeconds(1));
            tx.Commit();
            using var response = await confirmation;
            await AssertProblemAsync(response, HttpStatusCode.Conflict, "import_preview_required");
        }
        else
        {
            clock.Set(expires.AddSeconds(1));
            await AuthenticateAsync(client, BootstrapUsername);
            using var response = await Confirm(client, bytes, token);
            await AssertProblemAsync(response, HttpStatusCode.Conflict, "import_preview_required");
        }
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Fact]
    public async Task Revocation_committed_while_confirmation_waits_is_checked_inside_the_gate()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var data = Basic(NewRow());
        var token = await PreviewToken(client, data);
        using var db = OpenCatalogConnection(fixture);
        using var observer = OpenCatalogConnection(fixture);
        var gateSession = CatalogSql.GetSessionId(db);
        using var tx = db.BeginTransaction();
        Assert.True(CatalogSql.RequestWriterGate(db, tx) >= 0);
        var confirmation = Confirm(client, data, token);
        await CatalogSql.WaitUntilBlockedBySessionAsync(observer, gateSession,
            fixture.CatalogDatabaseName, TimeSpan.FromSeconds(5));
        using (var revoke = db.CreateCommand())
        {
            revoke.Transaction = tx;
            revoke.CommandText = """
                UPDATE p SET Status = 'Inactive' FROM [Permission] p
                JOIN [ActionInFunction] pair ON pair.Id = p.ActionInFunctionId
                JOIN [Function] f ON f.Id = pair.FunctionId
                JOIN [SystemAction] a ON a.Id = pair.SystemActionId
                WHERE p.RoleId = @role AND f.Code = 'CHILD' AND a.Code = 'IMPORT'
                """;
            revoke.Parameters.AddWithValue("@role", fixture.AdministratorId());
            Assert.Equal(1, await revoke.ExecuteNonQueryAsync());
        }
        tx.Commit();
        using var denied = await confirmation;
        await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Receipt_maintenance_prunes_past_grace_and_preserves_slow_replica_replay(bool atStartup)
    {
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "receipt-grace-keys"));
        const string deployment = "excel-receipt-grace";
        var issued = new DateTimeOffset(2026, 12, 16, 12, 0, 0, TimeSpan.Zero);
        var slowClock = new ManualTime(issued);
        var fastClock = new ManualTime(issued);
        using var slowHost = Replica(fixture, keys, deployment, slowClock);
        using var slow = await AuthorizedAsync(fixture, host: slowHost);
        using var fastHost = Replica(fixture, keys, deployment, fastClock);
        using var existingFast = atStartup ? null : fixture.CreateAuthorizedClient(fastHost);
        var bytes = Basic();
        using var olderPreview = await Preview(slow, bytes);
        var older = await Json(olderPreview, HttpStatusCode.OK, "Preview the older receipt");
        using (var committed = await Confirm(slow, bytes, Token(older)))
            Counts(await Json(committed, HttpStatusCode.OK, "Commit older receipt"), 0, 0, 0);

        slowClock.Set(issued.AddSeconds(2));
        using var newerPreview = await Preview(slow, bytes);
        var newer = await Json(newerPreview, HttpStatusCode.OK, "Preview the newer receipt");
        var newerToken = Token(newer);
        using (var committed = await Confirm(slow, bytes, newerToken))
            Counts(await Json(committed, HttpStatusCode.OK, "Commit newer receipt"), 0, 0, 0);

        var olderExpiry = older.GetProperty("expiresAtUtc").GetDateTimeOffset();
        var newerExpiry = newer.GetProperty("expiresAtUtc").GetDateTimeOffset();
        Assert.Equal(issued.AddMinutes(15), olderExpiry);
        Assert.Equal(olderExpiry.AddSeconds(2), newerExpiry);
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(2, Receipts(db));
        Assert.Equal(1, ReceiptsExpiringAt(db, olderExpiry));
        Assert.Equal(1, ReceiptsExpiringAt(db, newerExpiry));

        fastClock.Set(olderExpiry.AddMinutes(5).AddSeconds(1));
        if (atStartup)
        {
            using var restarted = OpenClient(fastHost);
        }
        else
        {
            await AuthenticateAsync(existingFast!, BootstrapUsername);
            var trigger = await PreviewToken(existingFast!, bytes);
            using var pruned = await Confirm(existingFast!, bytes, trigger);
            Counts(await Json(pruned, HttpStatusCode.OK, "Trigger confirm maintenance"), 0, 0, 0);
        }

        var retained = atStartup ? 1 : 2;
        Assert.Equal(retained, Receipts(db));
        Assert.Equal(0, ReceiptsExpiringAt(db, olderExpiry));
        Assert.Equal(1, ReceiptsExpiringAt(db, newerExpiry));
        slowClock.Set(newerExpiry.AddSeconds(-1));
        await AuthenticateAsync(slow, BootstrapUsername);
        using var replay = await Confirm(slow, bytes, newerToken);
        Counts(await Json(replay, HttpStatusCode.OK, "Replay just before expiry on the slow replica"), 0, 0, 0);
        Assert.Equal(retained, Receipts(db));
        Assert.Equal(1, ReceiptsExpiringAt(db, newerExpiry));
        Assert.Empty(Snapshot(db));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Receipt_maintenance_deletes_one_oldest_batch_and_later_passes_make_progress(bool atStartup)
    {
        const int backlog = 1025;
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "receipt-batch-keys"));
        var now = new DateTimeOffset(2026, 12, 16, 12, 0, 0, TimeSpan.Zero);
        var clock = new ManualTime(now);
        using var firstHost = Replica(fixture, keys, "excel-receipt-batch", clock);
        using var client = await AuthorizedAsync(fixture, host: firstHost);
        using var db = OpenCatalogConnection(fixture);
        var cutoff = now.AddMinutes(-5);
        FeatureSql.Execute(db, """
            ;WITH Numbers AS (
                SELECT 0 AS n
                UNION ALL SELECT n + 1 FROM Numbers WHERE n < @last
            )
            INSERT INTO ChildImportReceipts
                (NonceHash, ExpiresAtUtc, CreatedCount, UpdatedCount, SkippedCount, Status,
                 CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT CONVERT(binary(32), n), DATEADD(second, -@last + 1 + n, @cutoff),
                   0, 0, 0, 'Active', '2026-01-01', '2026-01-01', 'Synthetic seed', 'Synthetic seed'
            FROM Numbers OPTION (MAXRECURSION 0);
            """, ("@last", backlog), ("@cutoff", cutoff));

        List<string> ExpiredKeys() => CatalogSql.ReadStrings(db, """
            SELECT CONVERT(varchar(64), NonceHash, 2)
            FROM ChildImportReceipts WHERE ExpiresAtUtc <= @cutoff
            ORDER BY ExpiresAtUtc, NonceHash
            """, command => command.Parameters.AddWithValue("@cutoff", cutoff));

        var seeded = ExpiredKeys();
        Assert.Equal(backlog, seeded.Count);
        Assert.Equal(1, ReceiptsExpiringAt(db, cutoff));
        var insideGrace = cutoff.AddSeconds(1);
        Assert.Equal(1, ReceiptsExpiringAt(db, insideGrace));
        var workbook = Basic();
        async Task ConfirmNew()
        {
            var token = await PreviewToken(client, workbook);
            using var response = await Confirm(client, workbook, token);
            Counts(await Json(response, HttpStatusCode.OK, "Confirm empty batch while pruning"), 0, 0, 0);
        }

        if (atStartup)
        {
            using var restart = Replica(fixture, keys, "excel-receipt-batch", clock);
            using var restartedClient = OpenClient(restart);
        }
        else
        {
            await ConfirmNew();
        }

        var firstRemaining = ExpiredKeys();
        var batch = seeded.Count - firstRemaining.Count;
        Assert.InRange(batch, 1, backlog - 1);
        Assert.Equal(seeded.Skip(batch).ToArray(), firstRemaining);
        Assert.Equal(1, ReceiptsExpiringAt(db, insideGrace));

        await ConfirmNew();
        var secondRemaining = ExpiredKeys();
        Assert.Equal(firstRemaining.Skip(batch).ToArray(), secondRemaining);
        Assert.Equal(1, ReceiptsExpiringAt(db, insideGrace));
        Assert.Empty(Snapshot(db));
    }

    [Fact]
    public async Task Confirmation_holds_touched_skipped_row_against_an_external_SQL_writer_until_commit()
    {
        using var fixture = new CatalogApiFactory();
        var commit = new HoldImportCommit();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(commit))));
        using var client = await AuthorizedAsync(fixture, host: host);
        var skipped = await Seed(client, given: "Skipped before external update");
        var bytes = Basic([Text("A4", skipped.ToString()), Text("C4", "Ignored import value"),
            ..NewRow(5, "Synthetic", "Created by import")]);
        using var preview = await Preview(client, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview the skipped key and new sibling");
        Summary(report, 1, 0, 1, 0);

        using var observer = OpenCatalogConnection(fixture);
        using var writer = OpenCatalogConnection(fixture);
        using var external = writer.CreateCommand();
        var writerSession = CatalogSql.GetSessionId(writer);
        external.CommandText = """
            SET NOCOUNT ON;
            UPDATE dbo.Children SET GivenName = 'External change' WHERE Id = @id;
            DECLARE @updated int = @@ROWCOUNT;
            SELECT @updated, (SELECT COUNT(*) FROM dbo.ChildImportReceipts);
            """;
        external.Parameters.AddWithValue("@id", skipped);
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        commit.Armed = true;
        var confirming = Confirm(client, bytes, Token(report), cancellation: timeout.Token);
        Task<SqlDataReader>? writing = null;
        try
        {
            var confirmSession = await commit.Entered.Task.WaitAsync(timeout.Token);
            Assert.NotEqual(confirmSession, writerSession);
            writing = external.ExecuteReaderAsync(timeout.Token);
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, confirmSession,
                fixture.CatalogDatabaseName, TimeSpan.FromSeconds(5), timeout.Token);
            using var wait = observer.CreateCommand();
            wait.CommandText = """
                SELECT COUNT(*) FROM sys.dm_exec_requests
                WHERE session_id = @writer AND blocking_session_id = @confirmation
                  AND database_id = DB_ID() AND wait_type LIKE 'LCK_M_%';
                """;
            wait.Parameters.AddWithValue("@writer", writerSession);
            wait.Parameters.AddWithValue("@confirmation", confirmSession);
            Assert.Equal(1, (int)(await wait.ExecuteScalarAsync(timeout.Token))!);
            Assert.False(writing.IsCompleted);
            Assert.Equal(0, Receipts(observer));

            commit.Release.TrySetResult();
            using var applied = await confirming;
            Counts(await Json(applied, HttpStatusCode.OK, "Commit the import while the external writer waits"), 1, 0, 1);
            using var result = await writing;
            Assert.True(await result.ReadAsync(timeout.Token));
            Assert.Equal(1, result.GetInt32(0));
            Assert.Equal(1, result.GetInt32(1));
        }
        catch
        {
            commit.Release.TrySetResult();
            await timeout.CancelAsync();
            try
            {
                using var aborted = await confirming;
                if (writing is not null)
                {
                    using var writerResult = await writing;
                }
            }
            catch (Exception)
            {
                // Preserve the original test failure after releasing the fixtures.
            }
            throw;
        }

        Assert.Equal(new[] { "Created by import", "External change" },
            CatalogSql.ReadStrings(observer, "SELECT GivenName FROM dbo.Children ORDER BY GivenName"));
        Assert.Equal(1, Receipts(observer));
    }

    private static int ReceiptsExpiringAt(SqlConnection db, DateTimeOffset expiry)
    {
        using var query = db.CreateCommand();
        query.CommandText = "SELECT COUNT(*) FROM dbo.ChildImportReceipts WHERE ExpiresAtUtc = @expiry";
        query.Parameters.AddWithValue("@expiry", expiry);
        return (int)query.ExecuteScalar()!;
    }

    private sealed class HoldImportCommit : DbTransactionInterceptor
    {
        public bool Armed { get; set; }
        public TaskCompletionSource<short> Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<InterceptionResult> TransactionCommittingAsync(DbTransaction transaction,
            TransactionEventData eventData, InterceptionResult result, CancellationToken cancellationToken = default)
        {
            if (Armed && transaction.Connection is SqlConnection connection)
            {
                using var session = connection.CreateCommand();
                session.Transaction = (SqlTransaction)transaction;
                session.CommandText = "SELECT @@SPID";
                Entered.TrySetResult(Convert.ToInt16(await session.ExecuteScalarAsync(cancellationToken)));
                await Release.Task.WaitAsync(cancellationToken);
            }
            return result;
        }
    }

    private static WebApplicationFactory<Program> Replica(CatalogApiFactory fixture, DirectoryInfo keys, string application,
        TimeProvider? clock = null) =>
        fixture.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => ConfigureReplica(services, keys, application, clock)));

    private static void ConfigureReplica(IServiceCollection services, DirectoryInfo keys, string application,
        TimeProvider? clock)
    {
        services.AddDataProtection().PersistKeysToFileSystem(keys).SetApplicationName(application);
        if (clock is not null)
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton(clock);
        }
    }

    private sealed class ManualTime(DateTimeOffset initial) : TimeProvider
    {
        private long _ticks = initial.UtcTicks;

        public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref _ticks), TimeSpan.Zero);
        internal void Set(DateTimeOffset value) => Interlocked.Exchange(ref _ticks, value.UtcTicks);
    }
}
