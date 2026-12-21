
using System.Data.Common;
using System.Net;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class ImportConcurrencyTests
{
    [Fact]
    public async Task Concurrent_hosts_and_later_retry_commit_same_preview_once()
    {
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "catalog-workbook-test-keys"));
        using var firstHost = Replica(fixture, keys);
        using var secondHost = Replica(fixture, keys);
        using var first = await WorkbookClient(fixture, Catechists, "IMPORT", firstHost);
        using var second = fixture.CreateAuthorizedClient(secondHost);
        var blank = await Blank(first, Catechists);
        var bytes = WithCells(blank, Person(blank, 1));
        var proof = await ReviewToken(first, Catechists, bytes);
        var requests = await Task.WhenAll(Apply(first, Catechists, bytes, proof), Apply(second, Catechists, bytes, proof));
        foreach (var response in requests)
        {
            using (response)
                Counts(await Json(response, HttpStatusCode.OK, "Commit or replay through separate host"), 1, 0, 0);
        }
        using var retry = await Apply(second, Catechists, bytes, proof);
        Counts(await Json(retry, HttpStatusCode.OK, "Replay committed counts"), 1, 0, 0);
        Assert.Single(await FeatureTestApi.ListRowsAsync(second, FeatureTestApi.Collection(Catechists)));
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(1, ReceiptCount(db));
    }

    [Fact]
    public async Task Failure_at_commit_rolls_back_rows_and_receipt_and_allows_same_preview_retry()
    {
        using var fixture = new CatalogApiFactory();
        var probe = new FailCommit();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(probe))));
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT", host);
        var blank = await Blank(client, Catechists);
        var bytes = WithCells(blank, [.. Person(blank, 1, given: "One"), .. Person(blank, 2, given: "Two")]);
        var proof = await ReviewToken(client, Catechists, bytes);
        probe.Armed = true;
        using var failed = await Apply(client, Catechists, bytes, proof);
        await AssertProblemAsync(failed, HttpStatusCode.InternalServerError, "server_error", "fixture commit error");
        Assert.True(probe.Intercepted);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(0, ReceiptCount(db));
        using var retry = await Apply(client, Catechists, bytes, proof);
        Counts(await Json(retry, HttpStatusCode.OK, "Retry after a verified rollback"), 2, 0, 0);
        Assert.Equal(1, ReceiptCount(db));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Exact_normalized_slot_change_stales_preview_but_other_year_does_not(bool relevant)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await WorkbookClient(fixture, Classrooms, "IMPORT");
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var other = await FeatureTestApi.CreateYearAsync(client, 2027);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Fixture division");
        var blank = await Blank(client, Classrooms);
        var longPrefix = new string('đ', 1200) + "Ầ";
        var importCode = longPrefix + "X";
        await FeatureTestApi.CreateClassroomAsync(client, year, longPrefix + "Y", division);
        var bytes = WithCells(blank, Classroom(blank, 1, year, importCode, "Imported", division));
        var proof = await ReviewToken(client, Classrooms, bytes);
        await FeatureTestApi.CreateClassroomAsync(client, relevant ? year : other, $" {importCode.ToUpperInvariant()} ", division);
        using var response = await Apply(client, Classrooms, bytes, proof);
        if (relevant)
            await AssertProblemAsync(response, HttpStatusCode.Conflict, "import_preview_stale", proof);
        else
            Counts(await Json(response, HttpStatusCode.OK, "Another year is outside the exact slot"), 1, 0, 0);
        var rooms = await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Classrooms);
        Assert.Equal(relevant ? 2 : 3, rooms.Length);
        Assert.Contains(rooms, room => room.GetProperty("classCode").GetString() == longPrefix + "Y");
        if (!relevant)
            Assert.Contains(rooms, room => room.GetProperty("academicYearId").GetGuid() == year
                && room.GetProperty("classCode").GetString() == importCode);
    }

    [Fact]
    public async Task Changed_bytes_actor_and_screen_cannot_confirm_and_grant_revocation_blocks_commit()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT");
        using var classroom = await WorkbookClient(fixture, Classrooms, "IMPORT");
        var user = await RegisterAsync(client, "fixture-workbook-actor");
        var role = await CreateRoleAsync(client, "Fixture import role");
        await AssignAsync(client, user, role);
        await SetGrantAsync(client, role, "CATECHIST", "IMPORT");
        using var another = fixture.CreateAuthorizedClient("fixture-workbook-actor");
        var blank = await Blank(client, Catechists);
        var bytes = WithCells(blank, Person(blank, 1));
        var proof = await ReviewToken(client, Catechists, bytes);
        var changed = WithCells(blank, Person(blank, 1, given: "Different"));
        using var mismatch = await Apply(client, Catechists, changed, proof);
        await AssertProblemAsync(mismatch, HttpStatusCode.Conflict, "import_preview_required", proof);
        using var wrongActor = await Apply(another, Catechists, bytes, proof);
        await AssertProblemAsync(wrongActor, HttpStatusCode.Conflict, "import_preview_required", proof);
        using var wrongScreen = await Apply(classroom, Classrooms, bytes, proof);
        await AssertProblemAsync(wrongScreen, HttpStatusCode.Conflict, "import_preview_required", proof);
        using var wrongMode = await Apply(client, Catechists, bytes, proof, Overwrite);
        await AssertProblemAsync(wrongMode, HttpStatusCode.Conflict, "import_preview_required", proof);
        await SetGrantAsync(client, fixture.AdministratorId(), "CATECHIST", "IMPORT", false);
        using var revoked = await Apply(client, Catechists, bytes, proof);
        await AssertProblemAsync(revoked, HttpStatusCode.Forbidden, "forbidden", proof);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
    }

    [Fact]
    public async Task Fixed_size_classroom_preview_reads_complete_mixed_workbook_with_one_bounded_statement()
    {
        using var fixture = new CatalogApiFactory();
        var facts = new ClassroomFactsProbe();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(facts))));
        using var client = await WorkbookClient(fixture, Classrooms, "IMPORT", host);
        var firstYear = await FeatureTestApi.CreateYearAsync(client, 2026);
        var secondYear = await FeatureTestApi.CreateYearAsync(client, 2027);
        var firstDivision = await FeatureTestApi.CreateDivisionAsync(client, "First division");
        var secondDivision = await FeatureTestApi.CreateDivisionAsync(client, "Second division");
        var sharedPrefix = new string('đ', 1200) + "Ầ";
        var exactCode = sharedPrefix + "X";
        var existing = await FeatureTestApi.CreateClassroomAsync(client, firstYear, exactCode, firstDivision);
        var blank = await Blank(client, Classrooms);
        var header = Header(new ChildExportWorkbookAssertions(blank));
        var columns = new[] { "Academic year ID", "Class code", "Classroom name", "Division ID" }
            .Select(name => new string(Field(blank, 1, name, "").Attribute("r")!.Value.TakeWhile(char.IsAsciiLetter).ToArray()))
            .ToArray();
        var cells = Enumerable.Range(1, 1999).SelectMany(index =>
        {
            var row = header + index;
            var year = index % 2 == 0 ? firstYear : secondYear;
            var division = index % 2 == 0 ? firstDivision : secondDivision;
            var code = index switch { 1 => exactCode, 2 => sharedPrefix + "Y", _ => $"Room{index:D4}" };
            return new[] { Text($"{columns[0]}{row}", year.ToString()), Text($"{columns[1]}{row}", code),
                Text($"{columns[2]}{row}", "New room"), Text($"{columns[3]}{row}", division.ToString()) };
        }).Concat([Field(blank, 2000, "Classroom ID", existing.ToString()),
            Field(blank, 2000, "Class code", $" {exactCode.ToUpperInvariant()} "),
            Field(blank, 2000, "Classroom name", "Updated room")])
            .ToArray();
        var bytes = WithCells(blank, cells);
        var reviewing = default(Task<HttpResponseMessage>);
        using (var blocker = OpenCatalogConnection(fixture))
        using (var pending = blocker.BeginTransaction())
        {
            using var update = blocker.CreateCommand();
            update.Transaction = pending;
            update.CommandText = "UPDATE Classrooms SET Name = 'Concurrent edit' WHERE Id = @id";
            update.Parameters.AddWithValue("@id", existing);
            Assert.Equal(1, await update.ExecuteNonQueryAsync());
            facts.Enabled = true;
            reviewing = Review(client, Classrooms, bytes, mode: Overwrite);
            try
            {
                await facts.ReadStarted.Task.WaitAsync(TimeSpan.FromSeconds(20));
                pending.Commit();
            }
            catch
            {
                if (reviewing.IsCompleted)
                    await FeatureTestApi.RequireAsync(await reviewing, HttpStatusCode.OK, "Read Classroom facts");
                throw;
            }
            finally
            {
                facts.Release.TrySetResult();
            }
        }
        using var preview = await reviewing.WaitAsync(TimeSpan.FromSeconds(30));
        facts.Enabled = false;
        var report = await Json(preview, HttpStatusCode.OK, "Read one mixed Classroom snapshot across a committed edit");
        Summary(report, 1999, 1, 0, 0);
        Assert.InRange(Assert.Single(facts.ParameterCounts), 1, 20);
        using var confirm = await Apply(client, Classrooms, bytes, Token(report), Overwrite);
        await AssertProblemAsync(confirm, HttpStatusCode.Conflict, "import_preview_stale");
        var room = Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Classrooms));
        Assert.Equal("Concurrent edit", room.GetProperty("name").GetString());
    }

    [Fact]
    public async Task Preview_expiry_is_rechecked_after_waiting_for_the_writer_gate()
    {
        using var fixture = new CatalogApiFactory();
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
        }));
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT", host);
        var blank = await Blank(client, Catechists);
        var bytes = WithCells(blank, Person(blank, 1));
        using var preview = await Review(client, Catechists, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview with a controlled clock");
        var proof = Token(report);
        var expiry = report.GetProperty("expiresAtUtc").GetDateTimeOffset();
        using var db = OpenCatalogConnection(fixture);
        var session = CatalogSql.GetSessionId(db);
        using (var gate = db.BeginTransaction())
        {
            Assert.True(CatalogSql.RequestWriterGate(db, gate) >= 0);
            var apply = Apply(client, Catechists, bytes, proof);
            using var observer = OpenCatalogConnection(fixture);
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, session, fixture.CatalogDatabaseName, TimeSpan.FromSeconds(5));
            clock.Set(expiry.AddSeconds(1));
            gate.Commit();
            using var response = await apply;
            await AssertProblemAsync(response, HttpStatusCode.Conflict, "import_preview_required", proof);
        }
        await AuthenticateAsync(client, BootstrapUsername);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
        Assert.Equal(0, ReceiptCount(db));
    }

    private sealed class ClassroomFactsProbe : DbCommandInterceptor
    {
        public bool Enabled { get; set; }
        public List<int> ParameterCounts { get; } = [];
        public TaskCompletionSource ReadStarted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command,
            CommandExecutedEventData eventData, DbDataReader result, CancellationToken cancellationToken = default)
        {
            if (Enabled && new[] { "Classrooms", "AcademicYears", "Divisions" }
                    .Any(table => command.CommandText.Contains(table, StringComparison.OrdinalIgnoreCase)))
            {
                ParameterCounts.Add(command.Parameters.Count);
                // SQL Server has executed the statement and returned its reader before this callback.
                ReadStarted.TrySetResult();
                await Release.Task.WaitAsync(cancellationToken);
            }
            return result;
        }
    }

    private sealed class AdjustableClock(DateTimeOffset initial) : TimeProvider
    {
        private long ticks = initial.UtcTicks;
        public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref ticks), TimeSpan.Zero);
        public void Set(DateTimeOffset instant) => Interlocked.Exchange(ref ticks, instant.UtcTicks);
    }

    [Fact]
    public async Task Grant_revoked_after_outer_http_gate_is_checked_again_before_commit()
    {
        using var fixture = new CatalogApiFactory();
        var pause = new PauseBeforeWriterGate();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT", host);
        using var administrator = fixture.CreateAuthorizedClient();
        var blank = await Blank(client, Catechists);
        var bytes = WithCells(blank, Person(blank, 1));
        var proof = await ReviewToken(client, Catechists, bytes);
        pause.Armed = true;
        var pending = Apply(client, Catechists, bytes, proof);
        try
        {
            await pause.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
            await SetGrantAsync(administrator, fixture.AdministratorId(), "CATECHIST", "IMPORT", false);
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var response = await pending;
        await AssertProblemAsync(response, HttpStatusCode.Forbidden, "forbidden", proof);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(administrator, FeatureTestApi.Collection(Catechists)));
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(0, ReceiptCount(db));
    }

    private sealed class PauseBeforeWriterGate : DbTransactionInterceptor
    {
        public bool Armed { get; set; }
        public TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<DbTransaction> TransactionStartedAsync(DbConnection connection,
            TransactionEndEventData eventData, DbTransaction result, CancellationToken cancellationToken = default)
        {
            if (Armed)
            {
                Armed = false;
                Entered.TrySetResult();
                await Release.Task.WaitAsync(cancellationToken);
            }
            return result;
        }
    }

    private static int ReceiptCount(Microsoft.Data.SqlClient.SqlConnection connection) =>
        FeatureSql.Count(connection, "SELECT COUNT(*) FROM [CatalogImportReceipts]");

    private static WebApplicationFactory<Program> Replica(CatalogApiFactory fixture, DirectoryInfo keys) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddDataProtection().PersistKeysToFileSystem(keys).SetApplicationName("catalog-workbook-fixture")));

    private sealed class FailCommit : DbTransactionInterceptor
    {
        public bool Armed { get; set; }
        public bool Intercepted { get; private set; }

        public override ValueTask<InterceptionResult> TransactionCommittingAsync(DbTransaction transaction,
            TransactionEventData eventData, InterceptionResult result, CancellationToken cancellationToken = default)
        {
            if (!Armed)
                return ValueTask.FromResult(result);
            Armed = false;
            Intercepted = true;
            throw new InvalidOperationException("fixture commit error");
        }
    }
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Receipt_maintenance_prunes_oldest_bounded_batch_and_preserves_skew_window(bool atStartup)
    {
        var now = new DateTimeOffset(2026, 12, 20, 12, 0, 0, TimeSpan.Zero);
        using var fixture = new CatalogApiFactory();
        using var firstHost = ClockHost(fixture, new AdjustableClock(now));
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT", firstHost);
        var blank = await Blank(client, Catechists);
        using var db = OpenCatalogConnection(fixture);
        var originalWorkbook = WithCells(blank, Person(blank, 1, given: "Retained receipt target"));
        var proof = await ReviewToken(client, Catechists, originalWorkbook);
        using (var confirmed = await Apply(client, Catechists, originalWorkbook, proof))
            Counts(await Json(confirmed, HttpStatusCode.OK, "Commit new-screen receipt"), 1, 0, 0);
        var (childExpiry, childKey) = (now.AddMinutes(-4), 42);
        FeatureSql.Execute(db, """
            INSERT INTO dbo.ChildImportReceipts (NonceHash, ExpiresAtUtc, CreatedCount, UpdatedCount, SkippedCount,
                    Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (CONVERT(binary(32), @key), @expiry, 0, 0, 0,
                    'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """, ("@expiry", childExpiry), ("@key", childKey));
        List<string> ChildReceipt() => CatalogSql.ReadStrings(db, """
            SELECT CONCAT(ExpiresAtUtc, '|', CreatedCount, '|', UpdatedCount, '|', SkippedCount, '|',
                    Status, '|', UpdatedAt, '|', UpdatedBy)
            FROM dbo.ChildImportReceipts WHERE NonceHash = CONVERT(binary(32), @key)
            """, command => command.Parameters.AddWithValue("@key", childKey));
        var unchangedChildReceipt = Assert.Single(ChildReceipt());
        var committed = Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
        FeatureSql.Execute(db, """
            DECLARE @screen nvarchar(32) = (SELECT TOP (1) [Screen] FROM dbo.CatalogImportReceipts);
            ;WITH Numbers AS (
                SELECT 1 AS Number
                UNION ALL SELECT Number + 1 FROM Numbers WHERE Number < 1025
            )
            INSERT INTO dbo.CatalogImportReceipts (Screen, NonceHash, ExpiresAtUtc, CreatedCount, UpdatedCount, SkippedCount)
            SELECT @screen, CONVERT(binary(32), Number), DATEADD(second, Number - 1026, @cutoff), 0, 0, 0
            FROM Numbers OPTION (MAXRECURSION 0);
            INSERT INTO dbo.CatalogImportReceipts (Screen, NonceHash, ExpiresAtUtc, CreatedCount, UpdatedCount, SkippedCount)
            VALUES (@screen, CONVERT(binary(32), 1026), DATEADD(second, 1, @cutoff), 0, 0, 0);
            """, ("@cutoff", now.AddMinutes(-5)));
        List<string> Expired() => CatalogSql.ReadStrings(db, """
            SELECT CONVERT(varchar(64), NonceHash, 2) FROM dbo.CatalogImportReceipts
            WHERE ExpiresAtUtc < @cutoff ORDER BY ExpiresAtUtc, NonceHash
            """, command => command.Parameters.AddWithValue("@cutoff", now.AddMinutes(-5)));
        var prior = Expired();
        Assert.Equal(1025, prior.Count);
        if (atStartup)
        {
            using var restarted = ClockHost(fixture, new AdjustableClock(now));
            using var startup = OpenClient(restarted);
        }
        else
        {
            var next = await ReviewToken(client, Catechists, blank);
            using var confirmed = await Apply(client, Catechists, blank, next);
            Counts(await Json(confirmed, HttpStatusCode.OK, "Trigger maintenance in first confirmation"), 0, 0, 0);
        }
        var remaining = Expired();
        Assert.InRange(remaining.Count, 1, prior.Count - 1);
        Assert.Equal(prior.TakeLast(remaining.Count), remaining);
        Assert.Single(CatalogSql.ReadStrings(db, """
            SELECT 1 FROM dbo.CatalogImportReceipts WHERE NonceHash = CONVERT(binary(32), 1026)
            """));
        Assert.Equal(unchangedChildReceipt, Assert.Single(ChildReceipt()));
        var countBeforeReplay = ReceiptCount(db);
        using var retried = await Apply(client, Catechists, originalWorkbook, proof);
        Counts(await Json(retried, HttpStatusCode.OK, "Replay retained genuine preview after cleanup"), 1, 0, 0);
        Assert.Equal(countBeforeReplay, ReceiptCount(db));
        Assert.Equal(remaining, Expired());
        Assert.True(System.Text.Json.JsonElement.DeepEquals(committed,
            Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)))));
        Assert.Equal(unchangedChildReceipt, Assert.Single(ChildReceipt()));
    }

    private static WebApplicationFactory<Program> ClockHost(CatalogApiFactory fixture, TimeProvider clock) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton(clock);
        }));

}
