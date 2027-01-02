using System.Collections.Concurrent;
using System.Data.Common;
using System.Net;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Xml;
using System.IO.Compression;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using System.Text.RegularExpressions;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Text.Json;
using static EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildExportHttpTests
{
    [Fact]
    public async Task Export_cleanup_access_denial_keeps_the_attachment_and_recovers_the_charge()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var probes = new RequestBodyProbes();
        var original = probes.Add("access-denied-export");
        var healthy = probes.Add("healthy-export");
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "EXPORT");
        await Seed(client, given: "Cleanup");
        var denyOnce = 1;
        stage.At = e =>
        {
            if (e.Point == "stage-before-delete" && Interlocked.Exchange(ref denyOnce, 0) == 1)
                throw new UnauthorizedAccessException(WorkspaceProbe.PrivateFailure);
        };

        async Task<long> Download(string label)
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, $"{Export}/names/workbook");
            request.Headers.Add("X-Test-Body", label);
            using var response = await client.SendAsync(request, deadline.Token);
            await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, "Read export attachment");
            var bytes = await response.Content.ReadAsByteArrayAsync(deadline.Token);
            Assert.Equal(bytes.LongLength, response.Content.Headers.ContentLength);
            new ChildExportWorkbookAssertions(bytes).Literal("C4", "Cleanup");
            return bytes.LongLength;
        }

        var length = await Download("access-denied-export");
        await original.ResponseCompleted.Task.WaitAsync(deadline.Token);
        await WorkspaceProbe.AssertSlotsReleased(host.Services, deadline.Token);
        Assert.Equal(length, new FileInfo(Assert.Single(stage.Files())).Length);
        Assert.Equal((length, 1), WorkspaceProbe.Usage(host.Services));

        await Download("healthy-export");
        await healthy.ResponseCompleted.Task.WaitAsync(deadline.Token);
        await stage.AssertDrained(host.Services, deadline.Token);
    }

    [Fact]
    public async Task Both_exports_include_every_row_in_catalog_order_with_exact_layout_and_no_unselected_data()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture, "EXPORT");
        await Seed(client, "Tie", "Example", "1890-01-01", saint: null, phone: null);
        await Seed(client, "Tie", "Example", Dob, saint: "+Literal", phone: Phone);
        await Seed(client, "-Surname", "@Given", "2014-08-12", saint: "=2+2", phone: Phone);
        for (var index = 0; index < 25; index++)
            await Seed(client, "Roster", $"Fixture {index:D2}");
        using var page = await client.GetAsync($"{Children}/paged");
        var paged = await Json(page, HttpStatusCode.OK, "Read normal default page");
        Assert.Equal(25, paged.GetProperty("items").GetArrayLength());
        var children = await FeatureTestApi.ListRowsAsync(client, Children);
        Assert.Equal(28, children.Length);
        Assert.Equal(28, paged.GetProperty("totalCount").GetInt32());

        var names = new ChildExportWorkbookAssertions(await ChildExportWorkbookAssertions.Download(client, $"{Export}/names/workbook", "names"));
        names.Layout("Children Names", "Children", "Names only", 3, "Calibri", 11, false, false,
            ["Saint name", "Surname and middle name", "Given name"]);
        var roster = new ChildExportWorkbookAssertions(await ChildExportWorkbookAssertions.Download(client, $"{Export}/roster/workbook", "roster"));
        roster.Layout("Children Roster", "Children", "Extended roster", 5, "Arial", 12, true, true,
            ["Child ID", "Given name", "Surname and middle name", "Saint name", "Date of birth", "Parent phone"]);
        names.DataFont(3, "Calibri", 11, false, false);
        roster.DataFont(5, "Arial", 12, true, true);
        Assert.Equal(28, names.DataCells(3).Where(cell => ((string?)cell.Attribute("r"))?.StartsWith('B') == true).Count());
        Assert.Equal(28, roster.DataCells(5).Where(cell => ((string?)cell.Attribute("r"))?.StartsWith('A') == true).Count());

        var namesPackage = string.Join('\n', names.Parts.Values);
        for (var index = 0; index < children.Length; index++)
        {
            var child = children[index];
            var n = 4 + index;
            var r = 6 + index;
            var id = child.GetProperty("id").GetGuid().ToString();
            var dob = child.GetProperty("dateOfBirth").GetString()!;
            var saint = FeatureTestApi.Str(child, "saintName");
            var surname = FeatureTestApi.Str(child, "surnameAndMiddleName");
            var given = FeatureTestApi.Str(child, "givenName");
            var phone = FeatureTestApi.Str(child, "parentPhone");
            names.Literal($"A{n}", saint);
            names.Literal($"B{n}", surname);
            names.Literal($"C{n}", given);
            roster.Literal($"A{r}", id);
            roster.Literal($"B{r}", given);
            roster.Literal($"C{r}", surname);
            roster.Literal($"D{r}", saint);
            var date = DateTime.ParseExact(dob, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
            if (date.Year < 1900)
                roster.Literal($"E{r}", dob);
            else
                roster.Date($"E{r}", date);
            roster.Literal($"F{r}", phone);
            Assert.DoesNotContain(id, namesPackage, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(dob, namesPackage, StringComparison.Ordinal);
            if (phone is not null)
                Assert.DoesNotContain(phone, namesPackage, StringComparison.Ordinal);
        }
        Assert.All(names.DataCells(3), cell =>
            Assert.Matches("^[A-C][0-9]+$", (string)cell.Attribute("r")!));
        Assert.All(roster.DataCells(5), cell =>
            Assert.Matches("^[A-F][0-9]+$", (string)cell.Attribute("r")!));
    }

    [Theory]
    [InlineData("names", 3)]
    [InlineData("roster", 6)]
    public async Task Export_defines_explicit_visible_width_for_every_mapped_column(string template, int mapped)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture, "EXPORT");
        var bytes = await ChildExportWorkbookAssertions.Download(client, $"{Export}/{template}/workbook", template);
        new ChildExportWorkbookAssertions(bytes).VisibleColumns(Enumerable.Range(1, mapped).ToArray());
    }

    [Fact]
    public async Task Roster_serials_follow_the_Excel_1900_epoch()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture, "EXPORT");
        await Seed(client, given: "A", dob: "1899-12-31");
        await Seed(client, given: "B", dob: "1900-01-01");
        await Seed(client, given: "C", dob: "1900-02-28");
        await Seed(client, given: "D", dob: "1900-03-01");
        var bytes = await ChildExportWorkbookAssertions.Download(client, $"{Export}/roster/workbook", "roster");
        var workbook = new ChildExportWorkbookAssertions(bytes);
        workbook.Literal("E6", "1899-12-31");
        workbook.Date("E7", new DateTime(1900, 1, 1));
        workbook.Date("E8", new DateTime(1900, 2, 28));
        workbook.Date("E9", new DateTime(1900, 3, 1));
    }

    [Theory]
    [InlineData("names", false, "SaintName,SurnameAndMiddleName,GivenName")]
    [InlineData("roster", false, "Id,GivenName,SurnameAndMiddleName,SaintName,DateOfBirth,ParentPhone")]
    [InlineData("names", true, "SaintName")]
    [InlineData("roster", true, "DateOfBirth,ParentPhone")]
    public async Task Export_uses_one_ordered_SQL_read_with_only_selected_payload_fields(
        string template, bool partial, string payloadFields)
    {
        using var fixture = new CatalogApiFactory();
        var sql = new ExportSql();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(sql));
            if (!partial)
                return;

            var original = Assert.Single(services, entry => entry.ServiceType == typeof(IChildExportTemplates));
            Assert.NotNull(original.ImplementationType);
            services.Remove(original);
            services.AddSingleton<IChildExportTemplates>(provider => new PartialExportTemplates(
                (IChildExportTemplates)ActivatorUtilities.CreateInstance(provider, original.ImplementationType)));
        }));
        using var client = await AuthorizedAsync(fixture, "EXPORT", host);
        var first = await Seed(client, "Same", "Same", "2014-08-12", "Canonical first", "0901234501");
        var second = await Seed(client, "Same", "Same", Dob, "Canonical second", "0901234502");
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        await using var setIds = db.CreateCommand();
        setIds.CommandText = """
            UPDATE Children SET Id = '00000000-0000-0000-0000-000000000001' WHERE Id = @first;
            UPDATE Children SET Id = 'ffffffff-0000-0000-0000-000000000000' WHERE Id = @second;
            """;
        setIds.Parameters.AddWithValue("@first", first);
        setIds.Parameters.AddWithValue("@second", second);
        Assert.Equal(2, await setIds.ExecuteNonQueryAsync());
        var native = CatalogSql.ReadStrings(db, "SELECT SaintName FROM Children ORDER BY Id");
        Assert.Equal(new[] { "Canonical second", "Canonical first" }, native);
        var expected = CatalogSql.ReadStrings(db, """
            SELECT SaintName FROM Children
            ORDER BY GivenName, SurnameAndMiddleName, CONVERT(varchar(36), Id) COLLATE Latin1_General_BIN
            """);
        Assert.Equal(new[] { "Canonical first", "Canonical second" }, expected);

        var bytes = await ChildExportWorkbookAssertions.Download(client, $"{Export}/{template}/workbook", template);
        var workbook = new ChildExportWorkbookAssertions(bytes);
        if (template == "names" || !partial)
        {
            var column = template == "names" ? (partial ? 'B' : 'A') : 'D';
            var start = template == "names" ? 4 : 6;
            for (var i = 0; i < expected.Count; i++)
                workbook.Literal($"{column}{start + i}", expected[i]);
        }
        else
        {
            workbook.Date("E6", new DateTime(2014, 8, 12));
            workbook.Date("E7", new DateTime(2014, 2, 3));
            workbook.Literal("F6", "0901234501");
            workbook.Literal("F7", "0901234502");
        }

        var command = Assert.Single(sql.ChildrenSelects);
        var split = Regex.Split(command, @"\bFROM\b", RegexOptions.IgnoreCase);
        Assert.Equal(2, split.Length);
        var projected = Regex.Matches(split[0], @"\[[^\]]+\]\.\[([^\]]+)\]")
            .Select(match => match.Groups[1].Value).Distinct().Order(StringComparer.Ordinal);
        Assert.DoesNotContain("COUNT(", command, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("OFFSET ", command, StringComparison.OrdinalIgnoreCase);
        Assert.Matches(@"(?is)ORDER\s+BY.+\[GivenName\].+\[SurnameAndMiddleName\].+\[Id\].+Latin1_General_BIN", command);
        Assert.Equal(payloadFields.Split(',').Order(StringComparer.Ordinal), projected);
    }

    [Theory]
    [InlineData("names")]
    [InlineData("roster")]
    public async Task Sparse_export_places_layout_and_values_only_in_mapped_columns(string template)
    {
        using var fixture = new CatalogApiFactory();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            var original = Assert.Single(services, entry => entry.ServiceType == typeof(IChildExportTemplates));
            Assert.NotNull(original.ImplementationType);
            services.Remove(original);
            services.AddSingleton<IChildExportTemplates>(provider => new PartialExportTemplates(
                (IChildExportTemplates)ActivatorUtilities.CreateInstance(provider, original.ImplementationType)));
        }));
        using var client = await AuthorizedAsync(fixture, "EXPORT", host);
        await Seed(client, saint: "Saint One", phone: "0901234501");
        await Seed(client, given: "Second", saint: "Saint Two", phone: "0901234502");
        var workbook = new ChildExportWorkbookAssertions(await ChildExportWorkbookAssertions.Download(
            client, $"{Export}/{template}/workbook", template));
        if (template == "names")
        {
            workbook.Literal("B1", "Children");
            workbook.Literal("B2", "Names only");
            workbook.Literal("B3", "Saint name");
            workbook.ExactCoordinates(["B1", "B2", "B3", "B4", "B5"]);
        }
        else
        {
            workbook.Literal("E1", "Children");
            workbook.Literal("E2", "Extended roster");
            workbook.Literal("E5", "Date of birth");
            workbook.Literal("F5", "Parent phone");
            workbook.ExactCoordinates(["E1", "E2", "E5", "F5", "E6", "F6", "E7", "F7"]);
        }
    }

    [Fact]
    public void Export_reader_exposes_an_async_row_stream()
    {
        var operation = Assert.Single(typeof(IChildExportReader).GetMethods());
        Assert.Equal(typeof(IAsyncEnumerable<ExportRow>), operation.ReturnType);
    }

    private sealed class PartialExportTemplates(IChildExportTemplates inner) : IChildExportTemplates
    {
        public IReadOnlyList<PublishedExportTemplate> List() => inner.List().Select(SelectFields).ToArray();
        public PublishedExportTemplate? Find(string templateId) =>
            inner.Find(templateId) is { } template ? SelectFields(template) : null;

        private static PublishedExportTemplate SelectFields(PublishedExportTemplate template) => template with
        {
            Columns = template.Columns.Where(column => template.Id == "names"
                ? column.Field == ChildExportField.SaintName
                : column.Field is ChildExportField.DateOfBirth or ChildExportField.ParentPhone)
                .Select(column => template.Id == "names" ? column with { Index = 2 } : column).ToArray()
        };
    }

    private sealed class ExportSql : DbCommandInterceptor
    {
        internal ConcurrentQueue<string> ChildrenSelects { get; } = new();
        internal ConcurrentQueue<DbDataReader> ChildrenReaders { get; } = new();

        public override ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command, CommandExecutedEventData eventData,
            DbDataReader result, CancellationToken cancellationToken = default)
        {
            if (IsChildrenSelect(command))
                ChildrenReaders.Enqueue(result);
            return ValueTask.FromResult(result);
        }

        public override InterceptionResult<DbDataReader> ReaderExecuting(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result)
        {
            Observe(command);
            return result;
        }

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            Observe(command);
            return ValueTask.FromResult(result);
        }

        public override ValueTask<InterceptionResult<object>> ScalarExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<object> result,
            CancellationToken cancellationToken = default)
        {
            Observe(command);
            return ValueTask.FromResult(result);
        }

        private void Observe(DbCommand command)
        {
            if (IsChildrenSelect(command))
                ChildrenSelects.Enqueue(command.CommandText);
        }

        private static bool IsChildrenSelect(DbCommand command) =>
            Regex.IsMatch(command.CommandText, @"\bFROM\s+\[(?:dbo\]\.\[)?Children\]", RegexOptions.IgnoreCase);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Completed_download_holds_shared_admission_through_copy_and_releases_it(bool abort)
    {
        using var fixture = new CatalogApiFactory();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(35));
        using var connection = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token);
        var copy = new ExportCopyBarrier();
        var sql = new ExportSql();
        using var stage = new WorkspaceProbe();
        var reads = new RequestBodyProbes();
        var held = reads.Add("admitted-upload", hold: true);
        var uploadBytes = Basic(NewRow());
        var import = reads.Add("while-copying");
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(sql));
            services.AddSingleton<IStartupFilter>(copy);
            services.AddSingleton<IStartupFilter>(reads);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT", "EXPORT");
        await Seed(client);
        Task<HttpResponseMessage>? heldUpload = null;
        HttpStatusCode importStatus;
        using var downloadRequest = new HttpRequestMessage(HttpMethod.Get, $"{Export}/names/workbook");
        var download = client.SendAsync(downloadRequest, HttpCompletionOption.ResponseHeadersRead, connection.Token);
        HttpResponseMessage? response = null;
        try
        {
            await copy.Copying.Task.WaitAsync(deadline.Token);
            response = await download.WaitAsync(deadline.Token);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.True(response.Headers.CacheControl?.NoStore);
            Assert.Equal(Media, response.Content.Headers.ContentType?.MediaType);
            Assert.Equal("names.xlsx", response.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
            Assert.True(response.Content.Headers.ContentLength > 0);
            Assert.Empty(response.Headers.AcceptRanges);
            Assert.True(Assert.Single(sql.ChildrenReaders).IsClosed);
            if (stage.Attached)
            {
                Assert.Equal(response.Content.Headers.ContentLength!.Value, Assert.Single(stage.Lengths()));
                Assert.Equal((response.Content.Headers.ContentLength.Value, 1), WorkspaceProbe.Usage(host.Services));
                var ready = Assert.Single(stage.Events, point => point.Point == "export-ready");
                Assert.Equal(response.Content.Headers.ContentLength.Value, ready.Length);
                Assert.Equal(copy.WriteToken, ready.Token);
            }
            heldUpload = Send(client, "admitted-upload", false, uploadBytes, deadline.Token);
            await held.Held.Task.WaitAsync(deadline.Token);
            var expectedFiles = stage.Lengths();
            var expectedUsage = stage.Attached ? WorkspaceProbe.Usage(host.Services) : default;
            var expectedEvents = stage.Events.Count;
            if (stage.Attached)
            {
                var length = response.Content.Headers.ContentLength!.Value;
                Assert.Equal(new[] { held.Bytes, length }.Order(), expectedFiles);
                Assert.Equal((held.Bytes + length, 2), expectedUsage);
            }
            using var request = new HttpRequestMessage(HttpMethod.Post, $"{Import}/basic/preview?report=detailed")
            {
                Content = new ByteArrayContent(Basic(NewRow()))
            };
            request.Headers.Add("X-Test-Body", "while-copying");
            request.Content.Headers.ContentType = new(Media);
            using var attempted = await client.SendAsync(request, deadline.Token);
            importStatus = attempted.StatusCode;
            if (stage.Attached)
            {
                Assert.Equal(expectedFiles, stage.Lengths());
                Assert.Equal(expectedUsage, WorkspaceProbe.Usage(host.Services));
                Assert.Equal(expectedEvents, stage.Events.Count);
            }
            if (importStatus == HttpStatusCode.ServiceUnavailable)
                await IdentityAccessTests.AssertProblemAsync(attempted, HttpStatusCode.ServiceUnavailable, "excel_busy");

            if (abort)
            {
                using var tail = await response.Content.ReadAsStreamAsync(connection.Token);
                var read = tail.ReadAsync(new byte[1024], connection.Token).AsTask();
                connection.Cancel();
                await Assert.ThrowsAnyAsync<OperationCanceledException>(() => read);
                response.Dispose();
                await copy.Aborted.Task.WaitAsync(deadline.Token);
            }
            else
            {
                copy.Release.TrySetResult();
                var bytes = await response.Content.ReadAsByteArrayAsync(deadline.Token);
                Assert.Equal(response.Content.Headers.ContentLength, bytes.LongLength);
                new ChildExportWorkbookAssertions(bytes).Literal("C4", "Example");
            }
        }
        finally
        {
            copy.Release.TrySetResult();
            held.Release.TrySetResult();
            response?.Dispose();
        }

        await copy.Completed.Task.WaitAsync(deadline.Token);
        Assert.NotNull(heldUpload);
        using var preview = await heldUpload;
        Summary(await Json(preview, HttpStatusCode.OK, "Live admitted upload during response copy"), 1, 0, 0, 0);
        if (stage.Attached)
            await stage.AssertDrained(host.Services, deadline.Token);
        using var retry = await Preview(client, Basic(NewRow()));
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy import after response completion"), 1, 0, 0, 0);
        Assert.Equal((HttpStatusCode.ServiceUnavailable, 0), (importStatus, import.Reads));
        stage.RequireCapability();
    }

    [Theory]
    [InlineData("output-limit")]
    [InlineData("zip-close")]
    [InlineData("unexpected")]
    public async Task Late_export_failure_precedes_attachment_and_releases_stage(string fault)
    {
        using var fixture = new CatalogApiFactory();
        const string rowMarker = "Valid synthetic row";
        using var stage = new WorkspaceProbe { OutputLimit = fault == "output-limit" ? 1024 : 512L * 1024 * 1024 };
        using var diagnostics = new WorkbookDiagnostics();
        var sql = new ExportSql();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(sql));
        }).ConfigureLogging(diagnostics.Configure));
        using var client = await AuthorizedAsync(fixture, "EXPORT", host);
        await Seed(client, given: rowMarker);
        var readyToClose = false;
        var finalizationWrite = false;
        stage.At = e =>
        {
            if (e.Point == "export-before-zip-close")
            {
                readyToClose = true;
                if (fault == "unexpected")
                    throw new InvalidOperationException(WorkspaceProbe.PrivateFailure);
            }

            if (readyToClose && e.Point == "stage-before-write" && fault == "zip-close")
            {
                finalizationWrite = true;
                throw new IOException(WorkspaceProbe.PrivateFailure);
            }
        };
        var url = $"{Export}/names/workbook";
        diagnostics.Clear();
        using var result = await client.GetAsync(url);
        Assert.Single(sql.ChildrenSelects);
        if (!stage.Attached)
            new ChildExportWorkbookAssertions(await result.Content.ReadAsByteArrayAsync()).Literal("C4", rowMarker);
        stage.RequireCapability();
        var code = fault == "unexpected" ? "server_error" : "storage_busy";
        await AssertUnstartedFailure(result, fault == "unexpected" ? HttpStatusCode.InternalServerError : HttpStatusCode.ServiceUnavailable,
            code, stage.Root);
        Assert.True(Assert.Single(sql.ChildrenReaders).IsClosed);
        diagnostics.AssertSafe(code, stage.Root, rowMarker);
        if (fault != "output-limit")
            Assert.True(readyToClose);
        if (fault == "zip-close")
            Assert.True(finalizationWrite, "A real quota-controlled write must occur during ZIP close.");
        Assert.DoesNotContain(stage.Events, e => e.Point == "export-ready");
        await stage.AssertDrained(host.Services);
        stage.At = null;

        using var retry = await PreviewAfterExportFault(fixture, host);
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy workbook operation after failed export"), 1, 0, 0, 0);
        if (fault != "output-limit")
            await ChildExportWorkbookAssertions.Download(client, url, "names");
        await stage.AssertDrained(host.Services);
    }

    [Fact]
    public async Task Export_output_quota_can_fail_on_the_final_ZIP_write()
    {
        using var fixture = new CatalogApiFactory();
        using var controlStage = new WorkspaceProbe();
        using var controlHost = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(controlStage.Configure));
        using var control = await AuthorizedAsync(fixture, "EXPORT", controlHost);
        await Seed(control);
        var url = $"{Export}/names/workbook";
        var expected = await ChildExportWorkbookAssertions.Download(control, url, "names");
        new ChildExportWorkbookAssertions(expected).Literal("C4", "Example");
        if (controlStage.Attached)
            await controlStage.AssertDrained(controlHost.Services);

        using var limitedStage = new WorkspaceProbe { OutputLimit = expected.LongLength - 1 };
        var sql = new ExportSql();
        using var limitedHost = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            limitedStage.Configure(services);
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(sql));
        }));
        using var limited = await AuthorizedAsync(fixture, "EXPORT", limitedHost);
        using var rejected = await limited.GetAsync(url);
        limitedStage.RequireCapability();
        await AssertUnstartedFailure(rejected, HttpStatusCode.ServiceUnavailable, "storage_busy", limitedStage.Root);
        var close = Assert.Single(limitedStage.Events, e => e.Point == "export-before-zip-close");
        Assert.InRange(close.Length, 1, limitedStage.OutputLimit);
        Assert.DoesNotContain(limitedStage.Events, e => e.Point == "export-ready");
        Assert.All(limitedStage.Events.Where(e => e.Point == "stage-after-write"),
            e => Assert.InRange(e.Length, 1, limitedStage.OutputLimit));
        Assert.True(Assert.Single(sql.ChildrenReaders).IsClosed);
        await limitedStage.AssertDrained(limitedHost.Services);
        await ChildExportWorkbookAssertions.Download(control, url, "names");
    }

    [Fact]
    public async Task Held_import_counts_toward_export_aggregate_quota_and_capacity_recovers()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe { AggregateLimit = 8192 };
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(35));
        var probes = new RequestBodyProbes();
        var live = probes.Add("aggregate", hold: true);
        live.PrefixLength = 8191;
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT", "EXPORT");
        await Seed(client);
        var url = $"{Export}/names/workbook";
        var control = await ChildExportWorkbookAssertions.Download(client, url, "names");
        Assert.InRange(control.Length, 2, 8192);
        var upload = Send(client, "aggregate", false, new byte[8192], deadline.Token);
        try
        {
            await live.Held.Task.WaitAsync(deadline.Token);
            Assert.True(live.Bytes > 8192 - control.Length);
            if (stage.Attached)
                Assert.Equal((live.Bytes, 1), WorkspaceProbe.Usage(host.Services));
            using var failed = await client.GetAsync(url, deadline.Token);
            stage.RequireCapability();
            await AssertUnstartedFailure(failed, HttpStatusCode.ServiceUnavailable, "storage_busy", stage.Root);
            Assert.Equal(live.Bytes, Assert.Single(stage.Lengths()));
            Assert.Equal((live.Bytes, 1), WorkspaceProbe.Usage(host.Services));
        }
        finally
        {
            live.Release.TrySetResult();
        }

        using var rejected = await upload;
        await Json(rejected, HttpStatusCode.UnprocessableEntity, "Reject malformed workbook after releasing aggregate quota");
        await stage.AssertDrained(host.Services, deadline.Token);
        var retry = await ChildExportWorkbookAssertions.Download(client, url, "names");
        new ChildExportWorkbookAssertions(retry).Literal("C4", "Example");
    }

    [Theory]
    [InlineData("pre-start")]
    [InlineData("copy-deadline")]
    [InlineData("copy-fault")]
    public async Task Export_deadline_and_copy_fault_release_without_an_appended_problem(string failure)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(35));
        var clock = new UploadClock();
        const string rowMarker = "Private export row marker";
        using var diagnostics = new WorkbookDiagnostics();
        var copy = new ExportCopyBarrier { FailCopy = failure == "copy-fault" };
        var armedAtStart = 0;
        CancellationToken startedBudget = default;
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
            if (failure != "pre-start")
                services.AddSingleton<IStartupFilter>(copy);
            services.AddKeyedSingleton<Func<HttpContext, IResult, IResult>>(WorkspaceProbe.ResultFilterKey,
                (_, _) => (context, result) =>
                {
                    if (failure == "pre-start" && context.Request.Headers.ContainsKey("X-Test-Expire"))
                        clock.Expire();
                    return result;
                });
        }).ConfigureLogging(diagnostics.Configure));
        stage.At = e =>
        {
            if (e.Point == "export-before-zip-close")
            {
                armedAtStart = clock.Armed;
                startedBudget = e.Token;
            }
        };
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "EXPORT");
        await Seed(client, given: rowMarker);
        var url = $"{Export}/names/workbook";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("X-Test-Expire", "yes");
        diagnostics.Clear();
        var download = client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, deadline.Token);
        try
        {
            if (failure == "pre-start")
            {
                using var result = await download;
                stage.RequireCapability();
                await AssertUnstartedFailure(result, HttpStatusCode.ServiceUnavailable, "excel_busy", stage.Root);
            }
            else
            {
                await copy.Copying.Task.WaitAsync(deadline.Token);
                using var result = await download;
                Assert.Equal(HttpStatusCode.OK, result.StatusCode);
                Assert.True(result.Content.Headers.ContentLength > 0);
                await using var body = await result.Content.ReadAsStreamAsync(deadline.Token);
                if (failure == "copy-deadline" && stage.Attached)
                    clock.Expire();
                else
                    copy.Release.TrySetResult();
                stage.RequireCapability();
                using var tail = new MemoryStream();
                await Assert.ThrowsAnyAsync<IOException>(() => body.CopyToAsync(tail, deadline.Token));
                Assert.Equal(0, tail.Length);
                await copy.Completed.Task.WaitAsync(deadline.Token);
                Assert.Equal(startedBudget, copy.WriteToken);
            }
        }
        finally
        {
            copy.Release.TrySetResult();
        }

        Assert.Equal(1, armedAtStart);
        Assert.Equal(1, clock.Created);
        Assert.Equal(0, clock.Armed);
        await stage.AssertDrained(host.Services, deadline.Token);
        if (failure == "copy-fault")
            diagnostics.AssertSafe("export_copy_failed", stage.Root, rowMarker);
        copy.FailCopy = false;
        var bytes = await ChildExportWorkbookAssertions.Download(client, url, "names");
        new ChildExportWorkbookAssertions(bytes).Literal("C4", rowMarker);
    }

    private static async Task AssertUnstartedFailure(HttpResponseMessage response, HttpStatusCode status, string code, string root)
    {
        await response.Content.LoadIntoBufferAsync();
        await IdentityAccessTests.AssertProblemAsync(response, status, code, WorkspaceProbe.PrivateFailure);
        Assert.Null(response.Content.Headers.ContentDisposition);
        Assert.DoesNotContain(root, await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        Assert.False((await response.Content.ReadAsByteArrayAsync()).AsSpan().StartsWith("PK"u8));
    }

    private static async Task<HttpResponseMessage> PreviewAfterExportFault(CatalogApiFactory fixture,
        Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> host)
    {
        using var client = await AuthorizedAsync(fixture, "IMPORT", host);
        return await Preview(client, Basic(NewRow()));
    }

    [Fact]
    public async Task Disconnect_during_generation_releases_a_live_stage_and_the_producer()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(35));
        using var abort = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token);
        var reached = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var unwound = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var requests = new RequestBodyProbes();
        var watch = requests.Add("generation-abort");
        var enabled = true;
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(requests);
            services.RemoveAll<IChildExportReader>();
            services.AddScoped<IChildExportReader>(_ =>
            {
                var proxy = DispatchProxy.Create<IChildExportReader, ExportRowSource>();
                ((ExportRowSource)(object)proxy).Rows = new GeneratedExportRows
                {
                    Count = 1,
                    DuringGeneration = async ct =>
                    {
                        if (!enabled)
                            return;
                        reached.TrySetResult();
                        try
                        {
                            await Task.Delay(Timeout.InfiniteTimeSpan, ct);
                        }
                        finally
                        {
                            unwound.TrySetResult();
                        }
                    }
                };
                return proxy;
            });
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "EXPORT");
        using var request = new HttpRequestMessage(HttpMethod.Get, $"{Export}/names/workbook");
        request.Headers.Add("X-Test-Body", "generation-abort");
        var download = client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, abort.Token);
        try
        {
            await reached.Task.WaitAsync(deadline.Token);
            if (stage.Attached)
            {
                var length = Assert.Single(stage.Lengths());
                Assert.Equal((length, 1), WorkspaceProbe.Usage(host.Services));
            }
            Assert.False(download.IsCompleted);
        }
        finally
        {
            abort.Cancel();
        }

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => download);
        await unwound.Task.WaitAsync(deadline.Token);
        await watch.Completed.Task.WaitAsync(deadline.Token);
        stage.RequireCapability();
        await stage.AssertDrained(host.Services, deadline.Token);
        enabled = false;
        var retryObservation = requests.Add("generation-retry");
        client.DefaultRequestHeaders.Add("X-Test-Body", "generation-retry");
        var retry = await ChildExportWorkbookAssertions.Download(client, $"{Export}/names/workbook", "names");
        await retryObservation.Completed.Task.WaitAsync(deadline.Token);
        new ChildExportWorkbookAssertions(retry).Literal("C4", "Synthetic");
        await stage.AssertDrained(host.Services, deadline.Token);
    }

    [Theory]
    [InlineData(1_048_573)]
    [InlineData(1_048_574)]
    public async Task Names_export_respects_the_last_Excel_row_and_recovers_after_capacity_rejection(int rows)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var clock = new UploadClock();
        int? armedDuringWrite = null;
        stage.At = e =>
        {
            if (e.Point == "stage-before-write")
                armedDuringWrite ??= clock.Armed;
        };
        var source = new GeneratedExportRows { Count = rows };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
            services.RemoveAll<IChildExportReader>();
            services.AddScoped<IChildExportReader>(_ =>
            {
                var proxy = DispatchProxy.Create<IChildExportReader, ExportRowSource>();
                ((ExportRowSource)(object)proxy).Rows = source;
                return proxy;
            });
        }));
        using var client = await AuthorizedAsync(fixture, "EXPORT", host);
        var url = $"{Export}/names/workbook";
        using var result = await client.GetAsync(url);
        if (rows == 1_048_573)
        {
            await FeatureTestApi.RequireAsync(result, HttpStatusCode.OK, "Export through the last Excel row");
            using var zip = new ZipArchive(await result.Content.ReadAsStreamAsync());
            var sheet = Assert.Single(zip.Entries, entry => entry.FullName.StartsWith("xl/worksheets/", StringComparison.Ordinal)
                && entry.FullName.EndsWith(".xml", StringComparison.Ordinal));
            using var xml = XmlReader.Create(sheet.Open(), new XmlReaderSettings { CloseInput = true });
            var lastRow = 0;
            var actualRows = 0;
            while (xml.Read())
            {
                if (xml.NodeType != XmlNodeType.Element || xml.LocalName != "row" || xml.NamespaceURI != Sheet.NamespaceName)
                    continue;
                lastRow = int.Parse(xml.GetAttribute("r")!, System.Globalization.CultureInfo.InvariantCulture);
                actualRows++;
            }
            Assert.Equal(1_048_576, actualRows);
            Assert.Equal(1_048_576, lastRow);
        }
        else
        {
            await IdentityAccessTests.AssertProblemAsync(result, HttpStatusCode.UnprocessableEntity, "export_capacity_exceeded");
            Assert.Null(result.Content.Headers.ContentDisposition);
            Assert.False((await result.Content.ReadAsByteArrayAsync()).AsSpan().StartsWith("PK"u8));
            if (stage.Attached)
                await stage.AssertDrained(host.Services);
            Assert.Equal(0, clock.Armed);
            source.Count = 1;
            var bytes = await ChildExportWorkbookAssertions.Download(client, url, "names");
            new ChildExportWorkbookAssertions(bytes).Literal("C4", "Synthetic");
        }

        Assert.Equal<int?>(1, armedDuringWrite);
        Assert.Equal(rows == 1_048_573 ? 1 : 2, clock.Created);
        Assert.Equal(0, clock.Armed);
    }

    public class ExportRowSource : DispatchProxy
    {
        internal GeneratedExportRows Rows { get; set; } = null!;

        protected override object? Invoke(MethodInfo? method, object?[]? args)
        {
            if (method!.ReturnType == typeof(Task<IReadOnlyList<ExportRow>>))
                return Rows.ReadLegacyAsync(args!.OfType<CancellationToken>().Single());
            if (method.ReturnType == typeof(IAsyncEnumerable<ExportRow>))
                return Rows.StreamAsync(args!.OfType<CancellationToken>().Single());
            throw new InvalidOperationException("Unexpected export reader contract.");
        }
    }

    internal sealed class GeneratedExportRows : IReadOnlyList<ExportRow>
    {
        private static readonly ExportRow Row = new([new(null, null), new(null, null), new("Synthetic", null)]);
        public int Count { get; set; }
        internal Func<CancellationToken, Task>? DuringGeneration { get; init; }

        internal async Task<IReadOnlyList<ExportRow>> ReadLegacyAsync(CancellationToken ct)
        {
            if (DuringGeneration is not null)
                await DuringGeneration(ct);
            return this;
        }
        public ExportRow this[int index] => Row;
        public IEnumerator<ExportRow> GetEnumerator() => Enumerable.Repeat(Row, Count).GetEnumerator();
        System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() => GetEnumerator();

        internal async IAsyncEnumerable<ExportRow> StreamAsync([EnumeratorCancellation] CancellationToken ct)
        {
            await Task.CompletedTask;
            foreach (var row in this)
            {
                ct.ThrowIfCancellationRequested();
                yield return row;
                if (DuringGeneration is not null)
                    await DuringGeneration(ct);
            }
        }
    }

    private sealed class ExportCopyBarrier : IStartupFilter
    {
        internal CancellationToken WriteToken;
        internal bool FailCopy;
        internal TaskCompletionSource Copying { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Aborted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Completed { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use(async (context, run) =>
            {
                if (context.Request.Path != $"{Export}/names/workbook")
                {
                    await run(context);
                    return;
                }

                var original = context.Response.Body;
                context.Response.Body = new PausedCopy(original, context, this);
                try
                {
                    await run(context);
                }
                finally
                {
                    context.Response.Body = original;
                    Completed.TrySetResult();
                }
            });
            next(app);
        };
    }

    private sealed class PausedCopy(Stream inner, HttpContext context, ExportCopyBarrier barrier) : Stream
    {
        public override bool CanRead => false;
        public override bool CanSeek => false;
        public override bool CanWrite => true;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() => throw new NotSupportedException();
        public override Task FlushAsync(CancellationToken ct) => inner.FlushAsync(ct);
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException("Use asynchronous response writes.");
        public override Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken ct) =>
            WriteAsync(buffer.AsMemory(offset, count), ct).AsTask();

        public override async ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken ct = default)
        {
            await inner.FlushAsync(context.RequestAborted);
            barrier.WriteToken = ct;
            barrier.Copying.TrySetResult();
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct, context.RequestAborted);
            try
            {
                await barrier.Release.Task.WaitAsync(linked.Token);
                if (barrier.FailCopy)
                    throw new IOException(WorkspaceProbe.PrivateFailure);
                await inner.WriteAsync(buffer, linked.Token);
            }
            catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
            {
                barrier.Aborted.TrySetResult();
                throw;
            }
        }
    }

    [Fact]
    public async Task Empty_export_has_layout_only()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture, "EXPORT");
        var workbook = new ChildExportWorkbookAssertions(
            await ChildExportWorkbookAssertions.Download(client, $"{Export}/names/workbook", "names"));
        workbook.Layout("Children Names", "Children", "Names only", 3, "Calibri", 11, false, false,
            ["Saint name", "Surname and middle name", "Given name"]);
        Assert.DoesNotContain(workbook.DataCells(3), cell => !string.IsNullOrEmpty(workbook.Value(cell)));
    }

    [Fact]
    public async Task Unrepresentable_selected_cell_fails_before_attachment_and_does_not_echo_data()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        using var client = await AuthorizedAsync(fixture, "EXPORT", host);
        await Seed(client, given: "A legal first row");
        var rejected = await Seed(client, given: "Z bad row");
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        FeatureSql.Execute(db, "UPDATE Children SET GivenName = CONCAT('Z private marker', NCHAR(1)) WHERE Id = @id",
            ("@id", rejected));
        using var result = await client.GetAsync($"{Export}/names/workbook");
        await IdentityAccessTests.AssertProblemAsync(result, HttpStatusCode.UnprocessableEntity,
            "export_capacity_exceeded", "Z private marker");
        Assert.Null(result.Content.Headers.ContentDisposition);
        Assert.Equal(2, Snapshot(db).Count);
        if (stage.Attached)
            await stage.AssertDrained(host.Services);
        FeatureSql.Execute(db, "UPDATE Children SET GivenName = 'Z valid retry' WHERE Id = @id", ("@id", rejected));
        var retry = await ChildExportWorkbookAssertions.Download(client, $"{Export}/names/workbook", "names");
        new ChildExportWorkbookAssertions(retry).Literal("C5", "Z valid retry");
    }
}
