using System.Net;
using System.Reflection;
using System.Runtime.ExceptionServices;
using System.Security.Cryptography;
using EYMManagement.Application.Catalog;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Data.Common;
using System.Xml.Linq;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildImportConfirmationTests
{
    [Theory]
    [InlineData(NonOverwrite)]
    [InlineData(Overwrite)]
    public async Task Blank_ID_creates_a_distinct_Child_even_with_identical_details_and_ignores_blank_rows(string mode)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var prior = await Seed(client, saint: null, phone: null);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var bytes = Basic([..NewRow(), Text("B5", " \t ")]);
        using var preview = await Preview(client, bytes, query: $"report=detailed&mode={mode}");
        var report = await Json(preview, HttpStatusCode.OK, "Preview a blank keyed ID with duplicate personal details");
        Summary(report, 1, 0, 0, 0);
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(0, Receipts(db));
        using var response = await Confirm(client, bytes, Token(report), mode: mode);
        Counts(await Json(response, HttpStatusCode.OK, "Confirm creation"), 1, 0, 0);
        var ids = CatalogSql.ReadStrings(db, "SELECT Id FROM Children WHERE SurnameAndMiddleName = 'Synthetic' AND GivenName = 'Example' AND DateOfBirth = '2014-02-03'");
        Assert.Equal(2, ids.Count);
        var created = Guid.Parse(Assert.Single(ids, id => Guid.Parse(id) != prior));
        Assert.NotEqual(Guid.Empty, created);
        Assert.Contains(Assert.Single(before), Snapshot(db));
        var actor = fixture.AccountId(BootstrapUsername).ToString();
        Assert.Equal(actor, Assert.Single(CatalogSql.ReadStrings(db, "SELECT CreatedBy FROM Children WHERE Id = @id",
            cmd => cmd.Parameters.AddWithValue("@id", created))));
        Assert.Equal(1, Receipts(db));
    }

    [Fact]
    public async Task Non_overwrite_preserves_full_matched_row_and_audit_even_with_would_be_invalid_cells()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client);
        using var db = OpenCatalogConnection(fixture);
        var before = Assert.Single(Snapshot(db));
        var bytes = Basic([Text("A4", id.ToString()), Formula("B4"),
            Typed("C4", "b", "1"), Text("D4", "not a date"), ..NewRow(5, "Fiction", "New")]);
        using var preview = await Preview(client, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview skipped bad values and valid sibling");
        Summary(report, 1, 0, 1, 0);
        using var response = await Confirm(client, bytes, Token(report));
        Counts(await Json(response, HttpStatusCode.OK, "Confirm skip plus create"), 1, 0, 1);
        Assert.Contains(before, Snapshot(db));
        Assert.Equal(2, Snapshot(db).Count);
        Assert.Equal(1, Receipts(db));
    }

    [Fact]
    public async Task Overwrite_retains_original_ID_and_creation_audit_and_applies_both_blank_policies()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client);
        using var db = OpenCatalogConnection(fixture);
        // The basic template does not map saint and phone; family maps both with different blank policies.
        var basic = Basic(Text("A4", id.ToString()), Text("C4", "First change"));
        var basicToken = await PreviewToken(client, basic, mode: Overwrite);
        using var first = await Confirm(client, basic, basicToken, mode: Overwrite);
        Counts(await Json(first, HttpStatusCode.OK, "Confirm basic overwrite preserving unmapped fields"), 0, 1, 0);
        using var loaded = await client.GetAsync($"{Children}/{id}");
        var unchanged = await Json(loaded, HttpStatusCode.OK, "Read basic overwrite");
        Assert.Equal("Sample Saint", unchanged.GetProperty("saintName").GetString());
        Assert.Equal(Phone, unchanged.GetProperty("parentPhone").GetString());

        var created = Assert.Single(CatalogSql.ReadStrings(db,
            "SELECT CONCAT(CONVERT(varchar(33), CreatedAt, 126), '|', CreatedBy) FROM Children"));
        var family = Family(Text("A6", "Revised"), Text("F6", id.ToString()), Text("A7", "Additional"),
            Text("B7", "Child"), Text("D7", Dob));
        using var preview = await Preview(client, family, "family-details", $"report=detailed&mode={Overwrite}");
        var report = await Json(preview, HttpStatusCode.OK, "Preview clear, preserve, update and create");
        Summary(report, 1, 1, 0, 0);
        using var response = await Confirm(client, family, Token(report), "family-details", Overwrite);
        Counts(await Json(response, HttpStatusCode.OK, "Confirm family overwrite plus create"), 1, 1, 0);
        using var get = await client.GetAsync($"{Children}/{id}");
        var child = await Json(get, HttpStatusCode.OK, "Read updated Child");
        Assert.Equal(id, child.GetProperty("id").GetGuid());
        Assert.Equal("Revised", child.GetProperty("surnameAndMiddleName").GetString());
        Assert.Equal("First change", child.GetProperty("givenName").GetString());
        Assert.Equal("Sample Saint", child.GetProperty("saintName").GetString());
        Assert.Equal(Dob, child.GetProperty("dateOfBirth").GetString());
        Assert.Null(child.GetProperty("parentPhone").GetString());
        Assert.Equal(created, Assert.Single(CatalogSql.ReadStrings(db, """
            SELECT CONCAT(CONVERT(varchar(33), CreatedAt, 126), '|', CreatedBy) FROM Children WHERE Id = @id
            """, cmd => cmd.Parameters.AddWithValue("@id", id))));
        Assert.Equal(2, Snapshot(db).Count);
        Assert.Equal(2, Receipts(db));
    }

    [Theory]
    [InlineData("key", 4, "A")]
    [InlineData("preserve", 4, "C")]
    [InlineData("clear", 6, "E")]
    public async Task Undecodable_nonblank_value_blocks_effective_writes_at_its_physical_cell(
        string scenario, int row, string column)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var versions = RowVersions(db);
        var bytes = scenario switch
        {
            "key" => Basic([Typed("A4", "s", "1"), .. NewRow(), .. NewRow(5, given: "Sibling")]),
            "preserve" => Basic([Text("A4", id.ToString("D")), Typed("C4", "n", "ordinary text"),
                .. NewRow(5, given: "Sibling")]),
            _ => Family(Text("F6", id.ToString("D")), Typed("E6", "s", "1"),
                Text("A7", "Valid"), Text("B7", "Sibling"), Text("D7", Dob))
        };
        var template = scenario == "clear" ? "family-details" : "basic";
        using var preview = await Preview(client, bytes, template, "report=detailed&mode=overwrite");
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(versions, RowVersions(db));
        Assert.Equal(0, Receipts(db));

        var report = await Json(preview, HttpStatusCode.UnprocessableEntity, "Reject undecodable effective value");
        var issue = Assert.Single(report.GetProperty("errors").EnumerateArray());
        Assert.Equal("invalid_cell", issue.GetProperty("code").GetString());
        Assert.Equal(row, issue.GetProperty("row").GetInt32());
        Assert.Equal(column, issue.GetProperty("column").GetString());
        Assert.False(report.TryGetProperty("previewToken", out _));
        using var confirm = await Confirm(client, bytes, null, template, Overwrite);
        await AssertProblemAsync(confirm, HttpStatusCode.Conflict, "import_preview_required");
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(versions, RowVersions(db));
        Assert.Equal(0, Receipts(db));
    }

    [Fact]
    public async Task One_overwrite_merges_changed_preserved_cleared_and_unmapped_values()
    {
        using var fixture = new CatalogApiFactory();
        var template = BasicDeploymentTemplate();
        template.Root!.Element("columns")!.Add(
            new XElement("column", new XAttribute("index", 5), new XAttribute("field", "parentPhone"),
                new XAttribute("header", "Parent phone"), new XAttribute("blank", "clear")));
        using var host = WithImportBundle(fixture, DeploymentBundle(template));
        using var creator = await AuthorizedAsync(fixture, host: host);
        var id = await Seed(creator);
        const string editorName = "fixture-import-editor";
        using var editor = fixture.CreateAuthorizedClient(host, editorName);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var creationAudit = Assert.Single(CatalogSql.ReadStrings(db,
            "SELECT CONCAT(CONVERT(varchar(33), CreatedAt, 126), '|', CreatedBy) FROM Children"));
        var bytes = Workbook("Thiếu nhi", 3, [..BasicHeaders, "Parent phone"],
            [Text("A4", id.ToString()), Text("B4", "Changed surname"), Text("C4", " "), Text("E4", " ")]);

        using var preview = await Preview(editor, bytes, query: $"report=detailed&mode={Overwrite}");
        var report = await Json(preview, HttpStatusCode.OK, "Preview a single merged overwrite");
        Summary(report, 0, 1, 0, 0);
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(0, Receipts(db));
        using var response = await Confirm(editor, bytes, Token(report), mode: Overwrite);
        Counts(await Json(response, HttpStatusCode.OK, "Confirm the merged overwrite"), 0, 1, 0);

        using var get = await editor.GetAsync($"{Children}/{id}");
        var child = await Json(get, HttpStatusCode.OK, "Read the merged Child");
        Assert.Equal(id, child.GetProperty("id").GetGuid());
        Assert.Equal("Changed surname", child.GetProperty("surnameAndMiddleName").GetString());
        Assert.Equal("Example", child.GetProperty("givenName").GetString());
        Assert.Equal(Dob, child.GetProperty("dateOfBirth").GetString());
        Assert.Equal("Sample Saint", child.GetProperty("saintName").GetString());
        Assert.Null(child.GetProperty("parentPhone").GetString());
        Assert.Equal(creationAudit, Assert.Single(CatalogSql.ReadStrings(db,
            "SELECT CONCAT(CONVERT(varchar(33), CreatedAt, 126), '|', CreatedBy) FROM Children")));
        Assert.Equal(fixture.AccountId(editorName), Guid.Parse(Assert.Single(
            CatalogSql.ReadStrings(db, "SELECT UpdatedBy FROM Children"))));
        Assert.Equal(1, Receipts(db));
    }

    [Fact]
    public async Task Only_exact_preview_actor_bytes_template_mode_and_authentic_token_can_confirm()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new ChildExcelTransportTests.WorkspaceProbe();
        var reader = new ReaderCalls();
        var transactions = new WriteTransactions();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            ReplaceReader(services, reader);
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(transactions));
        }));
        using var client = await AuthorizedAsync(fixture, host: host);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var versions = RowVersions(db);
        var baselineReceipts = Receipts(db);
        var beforeMissing = (reader.Count, transactions.Count);
        var bytes = Basic(NewRow());
        using var missing = await Confirm(client, bytes, null);
        await AssertProblemAsync(missing, HttpStatusCode.Conflict, "import_preview_required");
        Assert.Equal(beforeMissing, (reader.Count, transactions.Count));
        if (stage.Attached)
            await stage.AssertDrained(host.Services);
        var token = await PreviewToken(client, bytes);
        var reserialized = Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(), alter: parts =>
        {
            const string worksheet = "xl/worksheets/sheet1.xml";
            parts[worksheet] = XDocument.Parse(parts[worksheet]).ToString(SaveOptions.DisableFormatting);
        });
        Assert.False(bytes.AsSpan().SequenceEqual(reserialized));
        using (var equivalent = await Preview(client, reserialized))
            Summary(await Json(equivalent, HttpStatusCode.OK, "Independently preview the equivalent workbook"), 1, 0, 0, 0);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        var tampered = (token[0] == 'A' ? "B" : "A") + token[1..];
        using var foreign = fixture.CreateAuthorizedClient(host, "fixture-other-admin");
        var beforeMismatches = (reader.Count, transactions.Count);
        foreach (var (actor, workbook, candidate, id, mode) in new[]
        {
            (client, "changed bytes are not a ZIP"u8.ToArray(), token, "basic", NonOverwrite),
            (client, reserialized, token, "basic", NonOverwrite),
            (client, bytes, token, "basic", Overwrite),
            (client, bytes, token, "family-details", NonOverwrite),
            (client, bytes, tampered, "basic", NonOverwrite),
            (client, bytes, "invalid-preview-binding", "basic", NonOverwrite),
            (foreign, bytes, token, "basic", NonOverwrite)
        })
        {
            using var mismatch = await Confirm(actor, workbook, candidate, id, mode);
            await AssertProblemAsync(mismatch, HttpStatusCode.Conflict, "import_preview_required", token);
            Assert.Equal(before, Snapshot(db));
            Assert.Equal(versions, RowVersions(db));
            Assert.Equal(baselineReceipts, Receipts(db));
            Assert.Equal(beforeMismatches, (reader.Count, transactions.Count));
            if (stage.Attached)
                await stage.AssertDrained(host.Services);
        }

        using var applied = await Confirm(client, bytes, token);
        Counts(await Json(applied, HttpStatusCode.OK, "Exact token positive control"), 1, 0, 0);
        Assert.True(reader.Count > beforeMismatches.Item1);
        Assert.True(transactions.Count > beforeMismatches.Item2);
        var appliedRows = Snapshot(db);
        var appliedVersions = RowVersions(db);
        using var replay = await Confirm(client, bytes, token);
        Counts(await Json(replay, HttpStatusCode.OK, "Exact token replay control"), 1, 0, 0);
        Assert.Single(appliedRows);
        Assert.Equal(appliedRows, Snapshot(db));
        Assert.Equal(appliedVersions, RowVersions(db));
        Assert.Equal(1, Receipts(db));
        stage.RequireCapability();
        await stage.AssertDrained(host.Services);
    }

    [Fact]
    public async Task Expired_authentic_confirmation_leaves_reader_and_writer_transaction_untouched()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new ChildExcelTransportTests.WorkspaceProbe();
        var clock = new ConfirmationClock(DateTimeOffset.UtcNow);
        var reader = new ReaderCalls();
        var transactions = new WriteTransactions();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(transactions));
            ReplaceReader(services, reader);
        }));
        using var client = await AuthorizedAsync(fixture, host: host);
        var bytes = Basic(NewRow());
        using (var valid = await Confirm(client, bytes, await PreviewToken(client, bytes)))
            Counts(await Json(valid, HttpStatusCode.OK, "Confirm with a live authentic preview"), 1, 0, 0);
        Assert.Equal(2, reader.Count);
        Assert.True(transactions.Count > 0);

        using var preview = await Preview(client, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Issue the preview used at expiry");
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var versions = RowVersions(db);
        var receipts = Receipts(db);
        var beforeReads = reader.Count;
        clock.Now = report.GetProperty("expiresAtUtc").GetDateTimeOffset();
        await AuthenticateAsync(client, BootstrapUsername);
        var beforeTransactions = transactions.Count;
        using var expired = await Confirm(client, bytes, Token(report));
        await AssertProblemAsync(expired, HttpStatusCode.Conflict, "import_preview_required", Token(report));
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(versions, RowVersions(db));
        Assert.Equal(receipts, Receipts(db));
        if (stage.Attached)
            await stage.AssertDrained(host.Services);
        Assert.Equal((beforeReads, beforeTransactions), (reader.Count, transactions.Count));
    }

    [Fact]
    public async Task Exact_workbook_requires_a_fresh_preview_after_the_import_interpretation_changes()
    {
        using var fixture = new CatalogApiFactory();
        var descriptor = BasicDeploymentTemplate();
        var bundle = DeploymentBundle(descriptor);
        var oldRevision = Convert.ToHexString(SHA256.HashData([.."EYM/child-import/1\n"u8, ..bundle[0].Span]));
        var newRevision = Convert.ToHexString(SHA256.HashData([.."EYM/child-import/2\n"u8, ..bundle[0].Span]));
        using var stage = new ChildExcelTransportTests.WorkspaceProbe();
        var reader = new ReaderCalls();
        var transactions = new WriteTransactions();
        var useOldRevision = true;
        using var host = WithImportBundle(fixture, bundle, services =>
        {
            stage.Configure(services);
            ReplaceReader(services, reader);
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(transactions));
            var original = Assert.Single(services, entry => entry.ServiceType == typeof(IChildImportTemplates));
            Assert.NotNull(original.ImplementationType);
            services.Remove(original);
            services.AddSingleton<IChildImportTemplates>(provider => new RevisionTemplates(
                (IChildImportTemplates)ActivatorUtilities.CreateInstance(provider, original.ImplementationType),
                () => useOldRevision ? oldRevision : null));
        });
        using var client = await AuthorizedAsync(fixture, host: host);
        var bytes = Basic(NewRow());
        Assert.Equal(oldRevision, (await PublishedBasic(client)).GetProperty("revision").GetString());
        var oldToken = await PreviewToken(client, bytes);
        useOldRevision = false;
        using var db = OpenCatalogConnection(fixture);
        var beforeRevision = (reader.Count, transactions.Count);
        using var rejected = await Confirm(client, bytes, oldToken);
        await AssertProblemAsync(rejected, HttpStatusCode.Conflict, "import_preview_required", oldToken);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        Assert.Empty(RowVersions(db));
        Assert.Equal(beforeRevision, (reader.Count, transactions.Count));
        if (stage.Attached)
            await stage.AssertDrained(host.Services);
        Assert.Equal(newRevision, (await PublishedBasic(client)).GetProperty("revision").GetString());
        using var applied = await Confirm(client, bytes, await PreviewToken(client, bytes));
        Counts(await Json(applied, HttpStatusCode.OK, "Confirm with the current interpretation"), 1, 0, 0);
        Assert.Single(Snapshot(db));
        Assert.Equal(1, Receipts(db));
    }

    private sealed class RevisionTemplates(IChildImportTemplates inner, Func<string?> overrideRevision) : IChildImportTemplates
    {
        public IReadOnlyList<PublishedImportTemplate> List() => inner.List().Select(Revise).ToArray();

        public PublishedImportTemplate? Find(string templateId) =>
            inner.Find(templateId) is { } template ? Revise(template) : null;

        private PublishedImportTemplate Revise(PublishedImportTemplate template) =>
            template.Id == "basic" && overrideRevision() is { } revision
                ? template with { Revision = revision }
                : template;
    }

    private sealed class ConfirmationClock(DateTimeOffset initial) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = initial;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    internal static void ReplaceReader(IServiceCollection services, ReaderCalls reader)
    {
        var original = Assert.Single(services, entry => entry.ServiceType == typeof(IChildImportWorkbookReader));
        Assert.NotNull(original.ImplementationType);
        services.Remove(original);
        services.AddSingleton(provider =>
        {
            var probe = DispatchProxy.Create<IChildImportWorkbookReader, ImportReaderProbe>();
            ((ImportReaderProbe)(object)probe).Configure(
                ActivatorUtilities.CreateInstance(provider, original.ImplementationType), reader);
            return probe;
        });
    }

    internal sealed class ReaderCalls
    {
        internal Action<Stream?>? BeforeRead { get; init; }
        internal Action<Stream?>? AfterRead { get; init; }
        private int count;
        internal int Count => Volatile.Read(ref count);
        internal void Increment() => Interlocked.Increment(ref count);
    }

    public class ImportReaderProbe : DispatchProxy
    {
        private object target = null!;
        private ReaderCalls calls = null!;

        internal void Configure(object reader, ReaderCalls observations) => (target, calls) = (reader, observations);

        protected override object? Invoke(MethodInfo? method, object?[]? args)
        {
            calls.Increment();
            var stream = args?.OfType<Stream>().SingleOrDefault();
            calls.BeforeRead?.Invoke(stream);
            try
            {
                var result = method!.Invoke(target, args);
                calls.AfterRead?.Invoke(stream);
                return result;
            }
            catch (TargetInvocationException error) when (error.InnerException is not null)
            {
                ExceptionDispatchInfo.Throw(error.InnerException);
                throw;
            }
        }
    }

    private sealed class WriteTransactions : DbTransactionInterceptor
    {
        private int count;
        internal int Count => Volatile.Read(ref count);

        public override ValueTask<DbTransaction> TransactionStartedAsync(DbConnection connection,
            TransactionEndEventData eventData, DbTransaction result, CancellationToken cancellationToken = default)
        {
            Interlocked.Increment(ref count);
            return ValueTask.FromResult(result);
        }
    }

    private const int UnexpectedSqlErrorNumber = 51997;

    [Fact]
    public async Task SQL_error_after_the_first_insert_rolls_back_Child_and_receipt()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        var failure = new FailSecondInsert();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) =>
                options.UseSqlServer(sql => sql.MaxBatchSize(1)).AddInterceptors(failure))));
        using var client = await AuthorizedAsync(fixture, host: host);
        var bytes = Basic(NewRow(given: "Rollback marker"));
        var token = await PreviewToken(client, bytes);
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        using var failed = await Confirm(client, bytes, token);
        await AssertProblemAsync(failed, HttpStatusCode.InternalServerError, "server_error", "Private synthetic transaction failure");
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == UnexpectedSqlErrorNumber);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        Assert.Equal(1, failure.VisibleWrites);
        failure.Enabled = false;
        using var retry = await Confirm(client, bytes, token);
        Counts(await Json(retry, HttpStatusCode.OK, "Retry after rollback with same token"), 1, 0, 0);
        Assert.Single(Snapshot(db));
        Assert.Equal(1, Receipts(db));
    }

    [Fact]
    public async Task A_header_only_batch_confirms_once_and_distinct_previews_can_create_independently()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        using var db = OpenCatalogConnection(fixture);
        var empty = Basic();
        var emptyToken = await PreviewToken(client, empty);
        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var confirmation = await Confirm(client, empty, emptyToken);
            Counts(await Json(confirmation, HttpStatusCode.OK, "Header-only confirmation or replay"), 0, 0, 0);
            Assert.Empty(Snapshot(db));
            Assert.Equal(1, Receipts(db));
        }
        var data = Basic(NewRow());
        var tokens = new[] { await PreviewToken(client, data), await PreviewToken(client, data) };
        Assert.NotEqual(tokens[0], tokens[1]);
        foreach (var token in tokens)
        {
            using var confirmation = await Confirm(client, data, token);
            Counts(await Json(confirmation, HttpStatusCode.OK, "Distinct explicit batch"), 1, 0, 0);
        }
        Assert.Equal(2, Snapshot(db).Count);
        Assert.Equal(3, Receipts(db));
    }

    [Fact]
    public async Task Client_cancellation_before_save_rolls_back_and_same_preview_can_be_retried()
    {
        using var fixture = new CatalogApiFactory();
        var pause = new HoldAtInsert();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));
        using var client = await AuthorizedAsync(fixture, host: host);
        var bytes = Basic(NewRow());
        var token = await PreviewToken(client, bytes);
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        using var request = CancellationTokenSource.CreateLinkedTokenSource(timeout.Token);
        var pending = Confirm(client, bytes, token, cancellation: request.Token);
        try
        {
            await pause.Entered.Task.WaitAsync(timeout.Token);
            request.Cancel();
            await pause.CancellationObserved.Task.WaitAsync(timeout.Token);
            await Assert.ThrowsAnyAsync<OperationCanceledException>(async () => await pending);
        }
        finally
        {
            pause.Released.TrySetResult();
        }
        using var db = OpenCatalogConnection(fixture);
        using (var afterRollback = db.BeginTransaction())
        {
            Assert.True(CatalogSql.RequestWriterGate(db, afterRollback) >= 0);
            afterRollback.Commit();
        }
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        using var retry = await Confirm(client, bytes, token);
        Counts(await Json(retry, HttpStatusCode.OK, "Retry after pre-save cancellation"), 1, 0, 0);
        Assert.Single(Snapshot(db));
        Assert.Equal(1, Receipts(db));
    }

    private sealed class HoldAtInsert : DbCommandInterceptor
    {
        internal TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Released { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource CancellationObserved { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            await PauseAsync(command, cancellationToken);
            return result;
        }

        public override async ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            await PauseAsync(command, cancellationToken);
            return result;
        }

        private async Task PauseAsync(DbCommand command, CancellationToken cancellation)
        {
            if (!command.CommandText.Contains("INSERT INTO [Children]", StringComparison.OrdinalIgnoreCase)
                && !command.CommandText.Contains("INSERT INTO [ChildImportReceipts]", StringComparison.OrdinalIgnoreCase))
                return;
            if (!Entered.TrySetResult())
                return;
            try
            {
                await Released.Task.WaitAsync(cancellation);
            }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested)
            {
                CancellationObserved.TrySetResult();
                throw;
            }
        }
    }

    private sealed class FailSecondInsert : DbCommandInterceptor
    {
        private int _insertCommands;
        public int VisibleWrites { get; private set; }
        public bool Enabled { get; set; } = true;

        public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            await FailIfSecondAsync(command, cancellationToken);
            return result;
        }

        public override async ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            await FailIfSecondAsync(command, cancellationToken);
            return result;
        }

        private async Task FailIfSecondAsync(DbCommand command, CancellationToken cancellation)
        {
            if (!Enabled || (!command.CommandText.Contains("INSERT INTO [Children]", StringComparison.OrdinalIgnoreCase)
                && !command.CommandText.Contains("INSERT INTO [ChildImportReceipts]", StringComparison.OrdinalIgnoreCase))
                || Interlocked.Increment(ref _insertCommands) != 2)
                return;

            // An independent command in the same SQL transaction proves earlier DML took effect.
            using var before = command.Connection!.CreateCommand();
            before.Transaction = command.Transaction;
            Assert.NotNull(before.Transaction);
            before.CommandText = "SELECT (SELECT COUNT(*) FROM dbo.Children) + (SELECT COUNT(*) FROM dbo.ChildImportReceipts)";
            VisibleWrites = (int)(await before.ExecuteScalarAsync(cancellation))!;
            command.CommandText = $"THROW {UnexpectedSqlErrorNumber}, 'Private synthetic transaction failure', 1;";
        }
    }
}
