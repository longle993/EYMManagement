using System.Collections.Concurrent;
using System.Net;
using System.Net.Security;
using System.Reflection;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using static EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using System.Net.Http.Headers;
using System.Text.Json;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildExcelTransportTests
{
    [Theory]
    [InlineData("text/csv", null)]
    [InlineData(Media, "gzip")]
    [InlineData("multipart/form-data; boundary=test", null)]
    [InlineData("application/json", null)]
    public async Task Excel_post_only_accepts_raw_XLSX_and_preserves_report_privacy(string media, string? encoding)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = Basic(NewRow(given: "Private worksheet value"));
        using var detailed = await Preview(client, bytes, media: media, encoding: encoding);
        var body = await Json(detailed, HttpStatusCode.UnsupportedMediaType, "Preview media selection");
        Summary(body, 0, 0, 0, 1, complete: false);
        var issue = Assert.Single(body.GetProperty("errors").EnumerateArray());
        Assert.Equal("unsupported_workbook_media_type", issue.GetProperty("code").GetString());
        Assert.False(issue.TryGetProperty("row", out _));
        Assert.False(issue.TryGetProperty("column", out _));
        Assert.DoesNotContain("Private worksheet value", body.GetRawText());
        Assert.True(detailed.Headers.CacheControl?.NoStore);
        using var summary = await Preview(client, bytes, query: "report=summary-only", media: media, encoding: encoding);
        var reduced = await Json(summary, HttpStatusCode.UnsupportedMediaType, "Summarized media error");
        Assert.True(JsonElement.DeepEquals(body.GetProperty("summary"), reduced.GetProperty("summary")));
        Assert.False(reduced.TryGetProperty("errors", out _));
        using var confirm = await Upload(client, $"{Import}/basic/confirm?mode={NonOverwrite}", bytes, media, encoding: encoding);
        await AssertProblemAsync(confirm, HttpStatusCode.UnsupportedMediaType, "unsupported_workbook_media_type");
        using var badOptions = await Preview(client, bytes, query: "report=wrong-option", media: media, encoding: encoding);
        await AssertProblemAsync(badOptions, HttpStatusCode.BadRequest, "invalid_excel_request");
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Fact]
    public async Task OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media()
    {
        using var fixture = new CatalogApiFactory(environment: "Development");
        using var client = OpenClient(fixture);
        using var response = await client.GetAsync("/openapi/v1.json");
        var document = await Json(response, HttpStatusCode.OK, "Existing OpenAPI document");
        var paths = document.GetProperty("paths");
        var expected = new (string Path, string Method, bool Input, bool File)[]
        {
            (Import, "get", false, false),
            ($"{Import}/{{templateId}}/blank", "get", false, true),
            ($"{Import}/{{templateId}}/preview", "post", true, false),
            ($"{Import}/{{templateId}}/confirm", "post", true, false),
            (Export, "get", false, false),
            ($"{Export}/{{templateId}}/workbook", "get", false, true)
        };
        Assert.Equal(expected.Select(candidate => candidate.Path).OrderBy(p => p, StringComparer.Ordinal),
            paths.EnumerateObject().Where(path => path.Name.StartsWith(Children + "/import/", StringComparison.Ordinal)
                || path.Name.StartsWith(Children + "/export/", StringComparison.Ordinal)).Select(path => path.Name)
                .OrderBy(p => p, StringComparer.Ordinal));
        foreach (var (path, method, input, file) in expected)
        {
            var operation = Assert.Single(paths.GetProperty(path).EnumerateObject(),
                property => property.Name is "get" or "post" or "put" or "delete" or "patch");
            Assert.Equal(method, operation.Name);
            var responses = operation.Value.GetProperty("responses");
            Assert.True(responses.TryGetProperty("200", out var success));
            Assert.True(responses.TryGetProperty("401", out _));
            Assert.True(responses.TryGetProperty("403", out _));
            if (file)
                Assert.True(success.GetProperty("content").TryGetProperty(Media, out _));
            if (input)
            {
                var content = operation.Value.GetProperty("requestBody").GetProperty("content");
                Assert.Equal(Media, Assert.Single(content.EnumerateObject()).Name);
                Assert.True(responses.TryGetProperty("415", out _));
                Assert.True(responses.TryGetProperty("413", out _));
            }
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Two_partial_uploads_hold_admission_and_third_request_never_reads(bool confirmThird)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(25));
        var probes = new RequestBodyProbes();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        var partialPreview = probes.Add("first", hold: true);
        var partialConfirm = probes.Add("second", hold: true);
        var rejected = probes.Add("third");
        var bytes = Basic(NewRow());
        var first = Send(client, "first", confirm: false, bytes, deadline.Token);
        var second = Send(client, "second", confirm: true, bytes, deadline.Token);
        HttpStatusCode thirdStatus;
        try
        {
            await Task.WhenAll(partialPreview.Held.Task, partialConfirm.Held.Task).WaitAsync(deadline.Token);
            Assert.True(partialPreview.Bytes > 0);
            Assert.True(partialConfirm.Bytes > 0);
            var before = stage.Attached ? WorkspaceProbe.Usage(host.Services) : default;
            var eventsBefore = stage.Events.Count;
            if (stage.Attached)
            {
                Assert.Equal(new[] { partialPreview.Bytes, partialConfirm.Bytes }.Order(), stage.Lengths());
                Assert.Equal((partialPreview.Bytes + partialConfirm.Bytes, 2), before);
            }
            using var third = await Send(client, "third", confirmThird, bytes, deadline.Token);
            thirdStatus = third.StatusCode;
            if (stage.Attached)
            {
                Assert.Equal(before, WorkspaceProbe.Usage(host.Services));
                Assert.Equal(eventsBefore, stage.Events.Count);
            }
            if (thirdStatus == HttpStatusCode.ServiceUnavailable)
                await AssertProblemAsync(third, HttpStatusCode.ServiceUnavailable, "excel_busy");
        }
        finally
        {
            partialPreview.Release.TrySetResult();
            partialConfirm.Release.TrySetResult();
        }

        using var preview = await first;
        Summary(await Json(preview, HttpStatusCode.OK, "Original admitted preview"), 1, 0, 0, 0);
        using var confirm = await second;
        await AssertProblemAsync(confirm, HttpStatusCode.Conflict, "import_preview_required");
        using var retry = await Preview(client, bytes);
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy request after release"), 1, 0, 0, 0);
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        Assert.Equal((HttpStatusCode.ServiceUnavailable, 0L, 0), (thirdStatus, rejected.Bytes, rejected.Reads));
        stage.RequireCapability();
        await stage.AssertDrained(host.Services, deadline.Token);
    }

    [Theory]
    [InlineData("missing", false, "text/plain", null, HttpStatusCode.NotFound, "template_not_found")]
    [InlineData("basic", false, "text/plain", null, HttpStatusCode.BadRequest, "invalid_excel_request")]
    [InlineData("basic", true, "text/plain", null, HttpStatusCode.UnsupportedMediaType, "unsupported_workbook_media_type")]
    [InlineData("basic", true, Media, "gzip", HttpStatusCode.UnsupportedMediaType, "unsupported_workbook_media_type")]
    [InlineData("basic", true, Media, null, HttpStatusCode.RequestEntityTooLarge, "workbook_too_large")]
    public async Task Rejected_media_or_declared_large_body_resolves_status_without_reading(
        string template, bool confirm, string media, string? encoding, HttpStatusCode status, string code)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var probes = new RequestBodyProbes();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        var observed = probes.Add("no-read");
        var oversize = status == HttpStatusCode.RequestEntityTooLarge;
        var bytes = oversize ? new byte[BodyLimit + 1] : Basic(NewRow());
        using var result = await Send(client, "no-read", confirm, bytes, default, template,
            query: confirm ? "mode=non-overwrite" : "report=invalid", media: media, encoding: encoding);
        await AssertProblemAsync(result, status, code);
        Assert.True(result.Headers.CacheControl?.NoStore);
        Assert.Equal(0, observed.Reads);
        Assert.Equal(0, observed.Bytes);
        stage.RequireCapability();
        Assert.Empty(stage.Events);
        await stage.AssertDrained(host.Services);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Actual_chunked_bytes_win_over_options_or_missing_preview_only_above_cap(bool confirm)
    {
        using var fixture = new CatalogApiFactory();
        var probes = new RequestBodyProbes();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<IStartupFilter>(probes);
            // Leave framing headroom so this test observes the application cap over real chunked HTTP.
            services.PostConfigure<KestrelServerOptions>(options => options.Limits.MaxRequestBodySize = BodyLimit + 65536);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        var atCap = probes.Add("at-cap");
        var overCap = probes.Add("over-cap");
        var query = confirm ? "mode=non-overwrite" : "report=invalid";
        using var exact = await Send(client, "at-cap", confirm, new byte[BodyLimit], default, query: query, chunked: true);
        await AssertProblemAsync(exact, confirm ? HttpStatusCode.Conflict : HttpStatusCode.BadRequest,
            confirm ? "import_preview_required" : "invalid_excel_request");
        Assert.Equal(BodyLimit, atCap.Bytes);
        using var over = await Send(client, "over-cap", confirm, new byte[BodyLimit + 1], default, query: query, chunked: true);
        await AssertProblemAsync(over, HttpStatusCode.RequestEntityTooLarge, "workbook_too_large");
        Assert.Equal(BodyLimit + 1, overCap.Bytes);
        Assert.True(over.Headers.CacheControl?.NoStore);
        using var retry = await Preview(client, Basic(NewRow()));
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy preview after transport limits"), 1, 0, 0, 0);
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Fact]
    public async Task Aborting_partial_upload_completes_server_processing_and_allows_healthy_retry()
    {
        using var fixture = new CatalogApiFactory();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(25));
        using var abort = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token);
        var probes = new RequestBodyProbes();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<IStartupFilter>(probes)));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        var observed = probes.Add("abort", hold: true);
        var bytes = Basic(NewRow());
        var upload = Send(client, "abort", confirm: false, bytes, abort.Token);
        try
        {
            await observed.Held.Task.WaitAsync(deadline.Token);
            Assert.True(observed.Bytes > 0);
            abort.Cancel();
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => upload);
            await observed.Completed.Task.WaitAsync(deadline.Token);
        }
        finally
        {
            observed.Release.TrySetResult();
        }

        var admission = host.Services.GetRequiredService<IWorkbookAdmission>();
        await using (var first = await admission.EnterAsync(deadline.Token))
        await using (var second = await admission.EnterAsync(deadline.Token))
            Assert.True(observed.Bytes < bytes.Length);
        using var retry = await Preview(client, bytes);
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy preview after request abort"), 1, 0, 0, 0);
    }

    [Fact]
    public async Task Preview_reader_borrows_one_seekable_read_only_stream_at_zero_with_exact_upload_bytes()
    {
        using var fixture = new CatalogApiFactory();
        var expected = Basic(NewRow());
        var expectedHash = SHA256.HashData(expected);
        var readerReached = false;
        Stream? borrowed = null;
        bool openAfterRead = false;
        var calls = new ReaderCalls
        {
            BeforeRead = stream =>
            {
                readerReached = true;
                borrowed = stream;
                if (stream is null)
                    return;
                Assert.True(stream.CanRead);
                Assert.True(stream.CanSeek);
                Assert.False(stream.CanWrite);
                Assert.Equal(0, stream.Position);
                Assert.Equal(expected.Length, stream.Length);
                Assert.Equal(expectedHash, SHA256.HashData(stream));
                stream.Position = 0;
            },
            AfterRead = stream => openAfterRead = stream?.CanRead == true
        };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            var original = Assert.Single(services, service => service.ServiceType == typeof(IChildImportWorkbookReader));
            Assert.NotNull(original.ImplementationType);
            services.Remove(original);
            services.AddSingleton(provider =>
            {
                var probe = DispatchProxy.Create<IChildImportWorkbookReader, ImportReaderProbe>();
                ((ImportReaderProbe)(object)probe).Configure(
                    ActivatorUtilities.CreateInstance(provider, original.ImplementationType), calls);
                return probe;
            });
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        using var response = await Preview(client, expected);
        Summary(await Json(response, HttpStatusCode.OK, "Preview staged workbook"), 1, 0, 0, 0);
        Assert.True(readerReached);
        Assert.True(borrowed is not null, "The real reader received workbook bytes without a borrowed stream.");
        Assert.True(openAfterRead, "The reader must leave ownership with the caller.");
        Assert.False(borrowed.CanRead);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Authorization_rejects_unread_upload_before_Excel_work(bool authenticated)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var probes = new RequestBodyProbes();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = host.CreateClient();
        if (authenticated)
            await AuthorizeKestrelClientAsync(fixture, host, client);
        var observed = probes.Add("denied");
        using var response = await Send(client, "denied", confirm: false, Basic(NewRow()), default);
        Assert.Equal(authenticated ? HttpStatusCode.Forbidden : HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, observed.Reads);
        Assert.Equal(0, observed.Bytes);
        stage.RequireCapability();
        Assert.Empty(stage.Events);
        await stage.AssertDrained(host.Services);
    }

    [Fact]
    public async Task Workbook_deadline_is_armed_before_the_first_body_read_and_releases_after_timeout()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(25));
        var probes = new RequestBodyProbes();
        var clock = new UploadClock();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        var observed = probes.Add("deadline", hold: true);
        var seenAtFirstRead = 0;
        observed.OnFirstRead = () => seenAtFirstRead = clock.Armed;
        var bytes = Basic(NewRow());
        var upload = Send(client, "deadline", confirm: false, bytes, deadline.Token);
        try
        {
            await observed.Held.Task.WaitAsync(deadline.Token);
            Assert.True(observed.Bytes > 0);
            if (seenAtFirstRead == 1)
                clock.Expire();
            else
                observed.Release.TrySetResult();

            using var result = await upload;
            if (result.StatusCode == HttpStatusCode.ServiceUnavailable)
                await AssertProblemAsync(result, HttpStatusCode.ServiceUnavailable, "excel_busy");
            Assert.Equal((1, HttpStatusCode.ServiceUnavailable), (seenAtFirstRead, result.StatusCode));
        }
        finally
        {
            observed.Release.TrySetResult();
        }

        await observed.Completed.Task.WaitAsync(deadline.Token);
        stage.RequireCapability();
        await stage.AssertDrained(host.Services, deadline.Token);
        Assert.False(observed.DisposedByApplication);
        var admission = host.Services.GetRequiredService<IWorkbookAdmission>();
        await using (var one = await admission.EnterAsync(deadline.Token))
        await using (var two = await admission.EnterAsync(deadline.Token))
            Assert.Equal(0, clock.Armed);
        using var retry = await Preview(client, bytes);
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy preview after deadline"), 1, 0, 0, 0);
    }

    internal sealed class UploadClock : TimeProvider
    {
        private readonly ConcurrentBag<DeadlineTimer> timers = [];
        private long utcTicks = DateTimeOffset.UtcNow.UtcTicks;
        internal int Created => timers.Count;
        internal object Original => Assert.Single(timers);
        internal int Armed => timers.Count(timer => timer.Active);
        public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref utcTicks), TimeSpan.Zero);

        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
        {
            if (dueTime != TimeSpan.FromSeconds(60) || period != Timeout.InfiniteTimeSpan)
                return base.CreateTimer(callback, state, dueTime, period);
            var timer = new DeadlineTimer(callback, state);
            timers.Add(timer);
            return timer;
        }

        internal void Expire()
        {
            Interlocked.Add(ref utcTicks, TimeSpan.FromSeconds(60).Ticks);
            Assert.Single(timers, timer => timer.Active).Fire();
        }

        private sealed class DeadlineTimer(TimerCallback callback, object? state) : ITimer
        {
            private int active = 1;
            internal bool Active => Volatile.Read(ref active) == 1;

            internal void Fire()
            {
                if (Interlocked.Exchange(ref active, 0) == 1)
                    callback(state);
            }

            public bool Change(TimeSpan dueTime, TimeSpan period) =>
                throw new InvalidOperationException("An operation deadline must not be reset.");

            public void Dispose() => Interlocked.Exchange(ref active, 0);
            public ValueTask DisposeAsync()
            {
                Dispose();
                return ValueTask.CompletedTask;
            }
        }
    }

    [Theory]
    [InlineData("success")]
    [InlineData("overrun")]
    [InlineData("malformed")]
    [InlineData("create")]
    [InlineData("write")]
    [InlineData("abort")]
    public async Task Staged_upload_accounts_for_real_bytes_and_releases_on_exit(string outcome)
    {
        using var fixture = new CatalogApiFactory();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        using var abort = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token);
        const string rowMarker = "Private import row marker";
        var valid = Basic(NewRow(given: rowMarker));
        using var stage = new WorkspaceProbe { InputLimit = valid.Length };
        using var diagnostics = new WorkbookDiagnostics();
        var probes = new RequestBodyProbes();
        var seenInReader = new List<Stream?>();
        var reader = new ReaderCalls { BeforeRead = stream => seenInReader.Add(stream) };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
            ReplaceReader(services, reader);
        }).ConfigureLogging(diagnostics.Configure));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        using (var warm = await Preview(client, valid))
            Summary(await Json(warm, HttpStatusCode.OK, "Healthy exact-cap upload"), 1, 0, 0, 0);
        Assert.Single(seenInReader);
        if (stage.Attached)
            await stage.AssertDrained(host.Services, deadline.Token);
        stage.Events.Clear();
        seenInReader.Clear();
        stage.At = observed =>
        {
            if (observed.Point == "stage-before-write")
            {
                Assert.True(observed.Length > Assert.Single(stage.Lengths()));
                Assert.Equal((observed.Length, 1), WorkspaceProbe.Usage(host.Services));
            }
            if ((outcome == "create" && observed.Point == "stage-before-create") ||
                (outcome == "write" && observed.Point == "stage-before-write" && stage.Lengths().Single() > 0))
                throw new IOException(WorkspaceProbe.PrivateFailure);
        };
        var hold = outcome != "create";
        var watched = probes.Add("staged", hold);
        watched.ReadBoundary = valid.Length;
        var payload = outcome switch
        {
            "overrun" => valid.Append((byte)0x42).ToArray(),
            "malformed" => new byte[valid.Length],
            _ => valid
        };
        diagnostics.Clear();
        var upload = Send(client, "staged", false, payload, abort.Token, chunked: true);
        try
        {
            if (hold)
            {
                await watched.Held.Task.WaitAsync(deadline.Token);
                Assert.InRange(watched.Bytes, 1, valid.Length - 1);
                if (stage.Attached)
                {
                    Assert.Equal(watched.Bytes, Assert.Single(stage.Lengths()));
                    Assert.Equal((watched.Bytes, 1), WorkspaceProbe.Usage(host.Services));
                }
                if (outcome == "abort")
                {
                    var chargedPrefix = watched.Bytes;
                    abort.Cancel();
                    await Assert.ThrowsAnyAsync<OperationCanceledException>(() => upload);
                    await watched.Completed.Task.WaitAsync(deadline.Token);
                    Assert.Equal(chargedPrefix, watched.Bytes);
                    Assert.Empty(seenInReader);
                }
            }
        }
        finally
        {
            watched.Release.TrySetResult();
        }

        if (outcome != "abort")
        {
            using var response = await upload;
            stage.RequireCapability();
            switch (outcome)
            {
                case "success":
                    Summary(await Json(response, HttpStatusCode.OK, "Valid preview at exact staging cap"), 1, 0, 0, 0);
                    var ready = Assert.Single(stage.Events, e => e.Point == "input-ready");
                    Assert.Equal(valid.Length, ready.Length);
                    Assert.Equal(SHA256.HashData(valid), ready.Digest);
                    var readerStream = Assert.Single(seenInReader);
                    Assert.NotNull(readerStream);
                    Assert.Same(ready.Stream, readerStream);
                    Assert.False(readerStream.CanRead);
                    var parsers = stage.Events.Where(e => e.Point is "input-preflight" or "input-sdk").ToArray();
                    Assert.Equal(new[] { "input-preflight", "input-sdk" }, parsers.Select(e => e.Point));
                    Assert.All(parsers, parser =>
                    {
                        Assert.Same(ready.Stream, parser.Stream);
                        Assert.Equal(0, parser.Length); // Captured position at parser entry.
                        Assert.Equal(watched.FirstReadToken, parser.Token);
                    });
                    break;
                case "overrun":
                    await AssertProblemAsync(response, HttpStatusCode.RequestEntityTooLarge, "workbook_too_large");
                    Assert.Empty(seenInReader);
                    break;
                case "malformed":
                    var report = await Json(response, HttpStatusCode.UnprocessableEntity, "Reject a malformed staged workbook");
                    Assert.Equal("invalid_package", Assert.Single(report.GetProperty("errors").EnumerateArray())
                        .GetProperty("code").GetString());
                    break;
                default:
                    await AssertProblemAsync(response, HttpStatusCode.ServiceUnavailable, "storage_busy", WorkspaceProbe.PrivateFailure);
                    Assert.Empty(seenInReader);
                    break;
            }
        }
        await watched.Completed.Task.WaitAsync(deadline.Token);
        Assert.False(watched.DisposedByApplication);
        stage.RequireCapability();
        var writes = stage.Events.Where(e => e.Point == "stage-after-write").ToArray();
        Assert.All(writes, e => Assert.InRange(e.Length, 1, valid.Length));
        if (outcome == "overrun")
            Assert.Equal(valid.Length, writes.Max(e => e.Length));
        if (outcome == "write")
            Assert.Equal(watched.Bytes, Assert.Single(writes).Length);
        if (outcome is "create" or "write")
            diagnostics.AssertSafe("storage_busy", stage.Root, rowMarker);
        await stage.AssertDrained(host.Services, deadline.Token);
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Empty(RowVersions(db));
        Assert.Equal(0, Receipts(db));
        stage.At = null;
        using var retry = await Preview(client, valid);
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy preview after staged request"), 1, 0, 0, 0);
    }

    [Fact]
    public async Task Original_upload_budget_expires_after_ingestion_at_the_reader_boundary()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        var probes = new RequestBodyProbes();
        var observed = probes.Add("downstream");
        var clock = new UploadClock();
        object? atFirstRead = null;
        var expire = true;
        var reached = false;
        observed.OnFirstRead = () => atFirstRead = clock.Armed == 1 ? clock.Original : null;
        var reader = new ReaderCalls
        {
            BeforeRead = _ =>
            {
                reached = true;
                if (expire && atFirstRead is not null)
                {
                    Assert.Same(atFirstRead, clock.Original);
                    clock.Expire();
                }
            }
        };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
            ReplaceReader(services, reader);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        var bytes = Basic(NewRow());
        using var response = await Send(client, "downstream", false, bytes, deadline.Token);
        Assert.Equal(bytes.Length, observed.Bytes);
        Assert.True(reached);
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Empty(RowVersions(db));
        Assert.Equal(0, Receipts(db));
        if (response.StatusCode == HttpStatusCode.ServiceUnavailable)
            await AssertProblemAsync(response, HttpStatusCode.ServiceUnavailable, "excel_busy");
        Assert.True(atFirstRead is not null && response.StatusCode == HttpStatusCode.ServiceUnavailable,
            "The reader must run under the original pre-read deadline and time out before starting JSON.");
        Assert.Equal(1, clock.Created);
        Assert.Equal(0, clock.Armed);
        stage.RequireCapability();
        await stage.AssertDrained(host.Services, deadline.Token);
        expire = false;
        using var retry = await Preview(client, bytes);
        Summary(await Json(retry, HttpStatusCode.OK, "Healthy preview after downstream deadline"), 1, 0, 0, 0);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Unexecuted_result_releases_its_operation_at_response_completion(bool export)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var probes = new RequestBodyProbes();
        var watched = probes.Add("unexecuted");
        var clock = new UploadClock();
        var suppressed = 0;
        var finished = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
            services.AddKeyedSingleton<Func<HttpContext, IResult, IResult>>(WorkspaceProbe.ResultFilterKey,
                (_, _) => (context, result) =>
                {
                    if (!context.Request.Headers.ContainsKey("X-Test-Body"))
                        return result;
                    Interlocked.Increment(ref suppressed);
                    Assert.Equal(1, clock.Armed);
                    Assert.Equal(export ? 1 : 0, stage.Files().Length);
                    Assert.Equal(export ? 1 : 0, WorkspaceProbe.Usage(context.RequestServices).Artifacts);
                    context.Response.OnCompleted(() =>
                    {
                        finished.TrySetResult();
                        return Task.CompletedTask;
                    });
                    return Results.NoContent();
                });
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT", "EXPORT");
        using var request = new HttpRequestMessage(export ? HttpMethod.Get : HttpMethod.Post,
            export ? $"{Export}/names/workbook" : $"{Import}/basic/preview?report=detailed");
        request.Headers.Add("X-Test-Body", "unexecuted");
        if (!export)
        {
            request.Content = new ByteArrayContent(Basic(NewRow()));
            request.Content.Headers.ContentType = new(Media);
        }
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        using var response = await client.SendAsync(request, deadline.Token);
        await watched.ResponseCompleted.Task.WaitAsync(deadline.Token);
        if (suppressed == 0)
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(suppressed == 1, "The reached endpoint did not offer its owned result to the result filter.");
        await finished.Task.WaitAsync(deadline.Token);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(response.Content.Headers.ContentDisposition);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync(deadline.Token));
        await stage.AssertDrained(host.Services, deadline.Token);
        Assert.Equal(0, clock.Armed);
        using var recovery = await Preview(client, Basic(NewRow()));
        Summary(await Json(recovery, HttpStatusCode.OK, "Healthy preview after unexecuted result"), 1, 0, 0, 0);
    }

    [Fact]
    public async Task Failed_delete_retains_inventory_and_bytes_until_a_later_operation_recovers_them()
    {
        using var fixture = new CatalogApiFactory();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        var valid = Basic(NewRow());
        using var stage = new WorkspaceProbe { ArtifactLimit = 2, AggregateLimit = 2 * valid.Length };
        var reads = new RequestBodyProbes();
        var upload = reads.Add("active-during-recovery", hold: true);
        var failDelete = true;
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(reads);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        stage.At = e =>
        {
            if (e.Point == "stage-before-delete" && Volatile.Read(ref failDelete))
                throw new IOException(WorkspaceProbe.PrivateFailure);
        };
        using (var primary = await Preview(client, valid))
        {
            Summary(await Json(primary, HttpStatusCode.OK, "Deletion failure preserves the preview outcome"), 1, 0, 0, 0);
            Assert.DoesNotContain(WorkspaceProbe.PrivateFailure, await primary.Content.ReadAsStringAsync());
        }
        stage.RequireCapability();
        var retained = Assert.Single(stage.Files());
        Assert.Equal((valid.LongLength, 1), WorkspaceProbe.Usage(host.Services));
        Assert.Equal(valid.LongLength, new FileInfo(retained).Length);
        await WorkspaceProbe.AssertSlotsReleased(host.Services, deadline.Token);

        var held = Send(client, "active-during-recovery", false, valid, deadline.Token);
        try
        {
            await upload.Held.Task.WaitAsync(deadline.Token);
            var active = Assert.Single(stage.Files(), path => path != retained);
            Assert.Equal((valid.LongLength + upload.Bytes, 2), WorkspaceProbe.Usage(host.Services));
            var previousEvents = stage.Events.Count;
            using (var full = await Preview(client, valid))
                await AssertProblemAsync(full, HttpStatusCode.ServiceUnavailable, "storage_busy", stage.Root);
            Assert.Equal((valid.LongLength + upload.Bytes, 2), WorkspaceProbe.Usage(host.Services));
            Assert.DoesNotContain(stage.Events.Skip(previousEvents), e => e.Point == "stage-after-write");
            Assert.InRange(stage.Events.Skip(previousEvents).Count(e => e.Point == "stage-before-delete"), 0, 16);

            Volatile.Write(ref failDelete, false);
            var beforeRecovery = stage.Events.Count;
            using var retry = await Preview(client, valid);
            Summary(await Json(retry, HttpStatusCode.OK, "Recover retained file while another stage is live"), 1, 0, 0, 0);
            Assert.False(File.Exists(retained));
            Assert.Equal(active, Assert.Single(stage.Files()));
            Assert.DoesNotContain(stage.Events.Skip(beforeRecovery),
                e => e.Point == "stage-before-delete" && e.Length == upload.Bytes);
            Assert.Equal(upload.Bytes, new FileInfo(active).Length);
            Assert.Equal((upload.Bytes, 1), WorkspaceProbe.Usage(host.Services));
        }
        finally
        {
            upload.Release.TrySetResult();
        }

        using var completed = await held;
        Summary(await Json(completed, HttpStatusCode.OK, "Active stage still usable after recovery"), 1, 0, 0, 0);
        await stage.AssertDrained(host.Services, deadline.Token);
    }

    [Fact]
    public async Task One_recovery_pass_bounds_deletions_and_preserves_an_active_lease()
    {
        const int retainedCount = 17;
        const int deletionLimit = 16;
        using var fixture = new CatalogApiFactory();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(35));
        var valid = Basic(NewRow());
        using var stage = new WorkspaceProbe { ArtifactLimit = retainedCount + 2 };
        var probes = new RequestBodyProbes();
        var activeUpload = probes.Add("held-lease", hold: true);
        var denyDelete = true;
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await AuthorizedKestrelAsync(fixture, host, "IMPORT");
        stage.At = e =>
        {
            if (e.Point == "stage-before-delete" && Volatile.Read(ref denyDelete))
                throw new IOException(WorkspaceProbe.PrivateFailure);
        };

        for (var index = 0; index < retainedCount; index++)
        {
            var label = $"retain-{index}";
            var request = probes.Add(label);
            using var response = await Send(client, label, false, valid, deadline.Token);
            Summary(await Json(response, HttpStatusCode.OK, "Preview with injected deletion failure"), 1, 0, 0, 0);
            await request.Completed.Task.WaitAsync(deadline.Token);
            stage.RequireCapability();
            Assert.Equal((valid.LongLength * (index + 1), index + 1), WorkspaceProbe.Usage(host.Services));
        }

        var retained = stage.Files();
        Assert.Equal(retainedCount, retained.Length);
        Assert.All(retained, path => Assert.Equal(valid.LongLength, new FileInfo(path).Length));

        var held = Send(client, "held-lease", false, valid, deadline.Token);
        try
        {
            await activeUpload.Held.Task.WaitAsync(deadline.Token);
            var active = Assert.Single(stage.Files().Except(retained));
            var prefix = activeUpload.Bytes;
            Assert.InRange(prefix, 1, valid.Length - 1);
            Assert.Equal(prefix, new FileInfo(active).Length);
            Assert.Equal((valid.LongLength * retainedCount + prefix, retainedCount + 1),
                WorkspaceProbe.Usage(host.Services));

            Volatile.Write(ref denyDelete, false);
            var firstRecovery = stage.Events.Count;
            var trigger = probes.Add("bounded-recovery");
            using (var recovered = await Send(client, "bounded-recovery", false, valid, deadline.Token))
                Summary(await Json(recovered, HttpStatusCode.OK, "Preview triggering one bounded recovery pass"), 1, 0, 0, 0);
            await trigger.Completed.Task.WaitAsync(deadline.Token);

            // The trigger's own deletion follows its creation and is outside the recovery pass.
            var events = stage.Events.Skip(firstRecovery).ToArray();
            Assert.Single(events, e => e.Point == "stage-before-create");
            var attempts = events.TakeWhile(e => e.Point != "stage-before-create")
                .Where(e => e.Point == "stage-before-delete").ToArray();
            Assert.InRange(attempts.Length, 1, deletionLimit);
            Assert.All(attempts, e => Assert.Equal(valid.LongLength, e.Length));
            var residue = stage.Files().Except([active]).ToArray();
            Assert.InRange(residue.Length, 1, retainedCount - 1);
            Assert.All(residue, path => Assert.Contains(path, retained));
            Assert.Equal(retainedCount - attempts.Length, residue.Length);
            Assert.Equal(prefix, new FileInfo(active).Length);
            Assert.Equal((valid.LongLength * residue.Length + prefix, residue.Length + 1),
                WorkspaceProbe.Usage(host.Services));

            var later = probes.Add("recover-residue");
            using (var recovered = await Send(client, "recover-residue", false, valid, deadline.Token))
                Summary(await Json(recovered, HttpStatusCode.OK, "Later preview recovers the retained residue"), 1, 0, 0, 0);
            await later.Completed.Task.WaitAsync(deadline.Token);
            Assert.Equal(active, Assert.Single(stage.Files()));
            Assert.Equal(prefix, new FileInfo(active).Length);
            Assert.Equal((prefix, 1), WorkspaceProbe.Usage(host.Services));
        }
        finally
        {
            activeUpload.Release.TrySetResult();
        }

        using var completed = await held;
        Summary(await Json(completed, HttpStatusCode.OK, "Held upload still completes after both recovery passes"), 1, 0, 0, 0);
        await activeUpload.Completed.Task.WaitAsync(deadline.Token);
        await stage.AssertDrained(host.Services, deadline.Token);
    }

    internal sealed class WorkbookDiagnostics : ILoggerProvider, ISupportExternalScope
    {
        private readonly ConcurrentQueue<(string? EventName, string[] Values, string Text)> entries = new();
        private IExternalScopeProvider scopes = new LoggerExternalScopeProvider();

        internal void Configure(ILoggingBuilder logging) =>
            logging.AddProvider(this).AddFilter<WorkbookDiagnostics>(null, LogLevel.Trace);

        internal void Clear() => entries.Clear();

        internal void AssertSafe(string code, string root, string rowMarker)
        {
            var captured = entries.ToArray();
            Assert.True(captured.Any(entry => entry.EventName == code || entry.Values.Contains(code)),
                $"Expected the structured workbook diagnostic '{code}'.");
            foreach (var privateValue in new[] { root, rowMarker, WorkspaceProbe.PrivateFailure })
            {
                Assert.False(captured.Any(entry => entry.Text.Contains(privateValue, StringComparison.OrdinalIgnoreCase)),
                    "The failed workbook request logged a staging path, row marker, or private exception text.");
            }
        }

        public ILogger CreateLogger(string categoryName) => new CaptureLogger(this);
        public void SetScopeProvider(IExternalScopeProvider scopeProvider) => scopes = scopeProvider;
        public void Dispose() { }

        private sealed class CaptureLogger(WorkbookDiagnostics capture) : ILogger
        {
            public IDisposable BeginScope<TState>(TState state) where TState : notnull => capture.scopes.Push(state);
            public bool IsEnabled(LogLevel logLevel) => logLevel != LogLevel.None;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
                Func<TState, Exception?, string> formatter)
            {
                var values = state is IEnumerable<KeyValuePair<string, object?>> properties
                    ? properties.Select(property => property.Value?.ToString() ?? "").ToArray()
                    : Array.Empty<string>();
                var text = new List<string?> { eventId.Name, formatter(state, exception), exception?.ToString() };
                text.AddRange(values);
                capture.scopes.ForEachScope((scope, parts) =>
                {
                    parts.Add(scope?.ToString());
                    if (scope is IEnumerable<KeyValuePair<string, object?>> scopeProperties)
                        parts.AddRange(scopeProperties.Select(property => property.Value?.ToString()));
                }, text);
                capture.entries.Enqueue((eventId.Name, values, string.Join("\n", text)));
            }
        }
    }

    internal sealed class WorkspaceProbe : IDisposable
    {
        private const string OptionsName =
            "EYMManagement.Infrastructure.Catalog.Children.Workbook.WorkbookWorkspace+ProbeOptions";
        internal const string PrivateFailure = "Synthetic private workspace failure";
        internal const string ResultFilterKey = "Children.Workbook.ResultFilter";
        internal const string StageFilePattern = "*.stage";
        internal string Root { get; } = Directory.CreateTempSubdirectory("eym-workbook-tests-").FullName;
        internal long InputLimit { get; init; } = BodyLimit;
        internal long OutputLimit { get; init; } = 512L * 1024 * 1024;
        internal long AggregateLimit { get; init; } = 1024L * 1024 * 1024;
        internal int ArtifactLimit { get; init; } = 64;
        internal string? RootOverride { get; init; }
        internal Func<string, FileAttributes>? ReadAttributes { get; init; }
        internal ConcurrentQueue<StageEvent> Events { get; } = new();
        internal Action<StageEvent>? At { get; set; }
        internal bool Attached { get; private set; }

        internal void Configure(IServiceCollection services)
        {
            var options = typeof(EYMManagement.Infrastructure.Persistence.CatalogDbContext)
                .Assembly.GetType(OptionsName);
            if (options is null)
                return;

            var callback = (Action<string, Stream?, long, byte[]?, CancellationToken>)((point, stream, length, digest, ct) =>
            {
                var observed = new StageEvent(point, stream, length, digest, ct);
                Events.Enqueue(observed);
                At?.Invoke(observed);
            });
            var instance = Activator.CreateInstance(options,
                BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance, null,
                [RootOverride ?? Root, InputLimit, OutputLimit, AggregateLimit, ArtifactLimit, callback], null)!;
            if (ReadAttributes is not null)
            {
                var attributeProbe = options.GetProperty("ReadAttributes",
                    BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance);
                Assert.True(attributeProbe is not null, "Expected a workbook ancestry metadata probe.");
                attributeProbe!.SetValue(instance, ReadAttributes);
            }
            services.AddSingleton(options, instance);
            Attached = true;
        }

        internal void RequireCapability() => Assert.True(Attached,
            "The reached workbook route has no private staging, accounting and fault observation binding.");

        internal string[] Files() => Directory.GetFiles(Root, StageFilePattern);
        internal long[] Lengths() => Files().Select(path => new FileInfo(path).Length).Order().ToArray();

        internal static (long Bytes, int Artifacts) Usage(IServiceProvider services)
        {
            var workspace = services.GetRequiredService<IWorkbookAdmission>();
            var inspect = workspace.GetType().GetMethod("GetStageUsage",
                BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance);
            Assert.NotNull(inspect);
            return Assert.IsType<ValueTuple<long, int>>(inspect.Invoke(workspace, null));
        }

        internal async Task AssertDrained(IServiceProvider services, CancellationToken ct = default)
        {
            Assert.Empty(Files());
            Assert.Equal((0L, 0), Usage(services));
            await AssertSlotsReleased(services, ct);
        }

        internal static async Task AssertSlotsReleased(IServiceProvider services, CancellationToken ct = default)
        {
            var admission = services.GetRequiredService<IWorkbookAdmission>();
            await using var first = await admission.EnterAsync(ct);
            await using var second = await admission.EnterAsync(ct);
            var busy = await Assert.ThrowsAsync<CatalogException>(async () =>
            {
                await using var unexpected = await admission.EnterAsync(ct);
            });
            Assert.Equal("excel_busy", busy.Code);
        }

        public void Dispose() => Directory.Delete(Root, recursive: true);
    }

    internal sealed record StageEvent(string Point, Stream? Stream, long Length, byte[]? Digest, CancellationToken Token);

    [Fact]
    public async Task Artifact_reservation_counts_before_creation_and_excludes_an_overlapping_request()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe { ArtifactLimit = 1 };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        var files = host.Services.GetRequiredService<IWorkbookFiles>();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        await using var firstOperation = await files.BeginAsync(deadline.Token, CancellationToken.None);
        await using var secondOperation = await files.BeginAsync(deadline.Token, CancellationToken.None);
        var entered = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var createCalls = 0;
        stage.At = e =>
        {
            if (e.Point == "stage-before-create" && Interlocked.Increment(ref createCalls) == 1)
            {
                entered.TrySetResult();
                release.Task.WaitAsync(deadline.Token).GetAwaiter().GetResult();
            }
        };
        var first = Task.Run(async () => await files.CreateOutputAsync(firstOperation.Token));
        try
        {
            await entered.Task.WaitAsync(deadline.Token);
            Assert.Empty(stage.Files());
            Assert.Equal((0L, 1), WorkspaceProbe.Usage(host.Services));
            var failure = await Assert.ThrowsAsync<CatalogException>(async () =>
            {
                await using var unexpected = await files.CreateOutputAsync(secondOperation.Token);
            });
            Assert.Equal("storage_busy", failure.Code);
            Assert.Empty(stage.Files());
        }
        finally
        {
            release.TrySetResult();
            await using var completed = await first;
        }

        Assert.Equal((0L, 0), WorkspaceProbe.Usage(host.Services));
        await using (var followUp = await files.CreateOutputAsync(secondOperation.Token))
        {
            Assert.Single(stage.Files());
            Assert.Equal((0L, 1), WorkspaceProbe.Usage(host.Services));
        }
        Assert.Empty(stage.Files());
        Assert.Equal((0L, 0), WorkspaceProbe.Usage(host.Services));
    }

    [Fact]
    public async Task Overlapping_recovery_passes_assign_one_owner_to_each_retained_charge()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe { ArtifactLimit = 3 };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        var files = host.Services.GetRequiredService<IWorkbookFiles>();
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        await using var firstOperation = await files.BeginAsync(deadline.Token, CancellationToken.None);
        await using var secondOperation = await files.BeginAsync(deadline.Token, CancellationToken.None);
        stage.At = e =>
        {
            if (e.Point == "stage-before-delete")
                throw new CatalogException("storage_busy");
        };
        await using (var retained = await files.CreateOutputAsync(firstOperation.Token))
            await retained.Destination.WriteAsync("retained"u8.ToArray(), firstOperation.Token);
        var original = Assert.Single(stage.Files());
        Assert.Equal((8L, 1), WorkspaceProbe.Usage(host.Services));

        var entered = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var recoveryAttempts = 0;
        stage.At = e =>
        {
            if (e.Point == "stage-before-delete" && e.Length == 8 &&
                Interlocked.Increment(ref recoveryAttempts) == 1)
            {
                entered.TrySetResult();
                release.Task.WaitAsync(deadline.Token).GetAwaiter().GetResult();
            }
        };

        var first = Task.Run(async () => await files.CreateOutputAsync(firstOperation.Token));
        IExportStage? overlapping = null;
        try
        {
            await entered.Task.WaitAsync(deadline.Token);
            overlapping = await files.CreateOutputAsync(secondOperation.Token);
            await overlapping.Destination.WriteAsync("live"u8.ToArray(), secondOperation.Token);
            Assert.Equal(1, Volatile.Read(ref recoveryAttempts));
            Assert.Contains(original, stage.Files());
            Assert.Equal((12L, 2), WorkspaceProbe.Usage(host.Services));
        }
        finally
        {
            release.TrySetResult();
            try
            {
                await using var completed = await first;
            }
            finally
            {
                if (overlapping is not null)
                {
                    try
                    {
                        if (Volatile.Read(ref recoveryAttempts) == 1)
                        {
                            Assert.DoesNotContain(original, stage.Files());
                            Assert.Single(stage.Files());
                            Assert.Equal((4L, 1), WorkspaceProbe.Usage(host.Services));
                        }
                    }
                    finally
                    {
                        await overlapping.DisposeAsync();
                    }
                }
            }
        }

        Assert.Empty(stage.Files());
        Assert.Equal((0L, 0), WorkspaceProbe.Usage(host.Services));
    }

    [Fact]
    public async Task Root_binding_rejects_unsafe_ancestor_metadata_before_creating_the_leaf()
    {
        using var outer = new WorkspaceProbe();
        var parent = Path.Combine(outer.Root, "ordinary-parent");
        Directory.CreateDirectory(parent);
        var leaf = Path.Combine(parent, "stage-root");
        var inspected = new ConcurrentQueue<string>();
        using var stage = new WorkspaceProbe
        {
            RootOverride = leaf,
            ReadAttributes = path =>
            {
                inspected.Enqueue(path);
                return File.GetAttributes(path) |
                    (string.Equals(path, parent, StringComparison.OrdinalIgnoreCase) ? FileAttributes.ReparsePoint : 0);
            }
        };
        using var fixture = new CatalogApiFactory();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        var files = host.Services.GetRequiredService<IWorkbookFiles>();
        var rejected = await Assert.ThrowsAsync<CatalogException>(async () =>
        {
            await using var operation = await files.BeginAsync(CancellationToken.None, CancellationToken.None);
        });
        Assert.Equal("storage_busy", rejected.Code);
        Assert.Contains(inspected, path => string.Equals(path, parent, StringComparison.OrdinalIgnoreCase));
        Assert.Empty(Directory.EnumerateFileSystemEntries(parent));
        Assert.Equal((0L, 0), WorkspaceProbe.Usage(host.Services));
        await WorkspaceProbe.AssertSlotsReleased(host.Services);
    }

    [Fact]
    public async Task Failed_inventory_bind_leaves_no_charge_and_can_retry_after_inventory_is_reduced()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe { ArtifactLimit = 1 };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        var files = host.Services.GetRequiredService<IWorkbookFiles>();
        var withinLimit = Path.Combine(stage.Root, "01.stage");
        var excess = Path.Combine(stage.Root, "02.stage");
        await File.WriteAllBytesAsync(withinLimit, "one"u8.ToArray());
        await File.WriteAllBytesAsync(excess, "two"u8.ToArray());

        var failure = await Assert.ThrowsAsync<CatalogException>(async () =>
        {
            await using var rejected = await files.BeginAsync(CancellationToken.None, CancellationToken.None);
        });
        Assert.Equal("storage_busy", failure.Code);
        Assert.Equal((0L, 0), WorkspaceProbe.Usage(host.Services));
        Assert.Equal(2, stage.Files().Length);

        File.Delete(excess);
        await using var retry = await files.BeginAsync(CancellationToken.None, CancellationToken.None);
        Assert.Equal(withinLimit, Assert.Single(stage.Files()));
        Assert.Equal((3L, 1), WorkspaceProbe.Usage(host.Services));
        var full = await Assert.ThrowsAsync<CatalogException>(async () =>
        {
            await using var overflow = await files.CreateOutputAsync(retry.Token);
        });
        Assert.Equal("storage_busy", full.Code);
    }

    [Fact]
    public async Task Failed_inventory_adoption_releases_ownership_and_allows_same_workspace_retry()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe { ArtifactLimit = 1 };
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        var files = host.Services.GetRequiredService<IWorkbookFiles>();
        stage.RequireCapability();
        var retained = Path.Combine(stage.Root, "retained.stage");
        await File.WriteAllBytesAsync(retained, "old"u8.ToArray());
        stage.At = e =>
        {
            if (e.Point == "inventory-adoption-checkpoint")
                throw new IOException(WorkspaceProbe.PrivateFailure);
        };

        var failure = await Assert.ThrowsAsync<CatalogException>(async () =>
        {
            await using var rejected = await files.BeginAsync(CancellationToken.None, CancellationToken.None);
        });
        Assert.Equal("storage_busy", failure.Code);
        Assert.Single(stage.Events, e => e.Point == "inventory-adoption-checkpoint");
        Assert.Equal((0L, 0), WorkspaceProbe.Usage(host.Services));
        Assert.Equal(retained, Assert.Single(stage.Files()));
        using (var ownership = File.Open(Path.Combine(stage.Root, "owner.lock"), FileMode.Open,
                   FileAccess.ReadWrite, FileShare.None))
        {
            Assert.True(ownership.CanWrite);
        }
        await WorkspaceProbe.AssertSlotsReleased(host.Services);

        stage.At = null;
        await File.WriteAllBytesAsync(retained, "repaired"u8.ToArray());
        await using (var retry = await files.BeginAsync(CancellationToken.None, CancellationToken.None))
        {
            Assert.Equal(retained, Assert.Single(stage.Files()));
            Assert.Equal((8L, 1), WorkspaceProbe.Usage(host.Services));
            var full = await Assert.ThrowsAsync<CatalogException>(async () =>
            {
                await using var overflow = await files.CreateOutputAsync(retry.Token);
            });
            Assert.Equal("storage_busy", full.Code);
        }
        await WorkspaceProbe.AssertSlotsReleased(host.Services);
    }

    [Fact]
    public async Task Confirm_cleanup_access_denial_preserves_commit_and_releases_admission()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        using var client = await AuthorizedAsync(fixture, host: host);
        var bytes = Basic(NewRow());
        var token = await PreviewToken(client, bytes);
        var denyOnce = 1;
        stage.At = e =>
        {
            if (e.Point == "stage-before-delete" && Interlocked.Exchange(ref denyOnce, 0) == 1)
                throw new UnauthorizedAccessException(WorkspaceProbe.PrivateFailure);
        };

        using var confirmed = await Confirm(client, bytes, token);
        using var db = OpenCatalogConnection(fixture);
        Assert.Single(Snapshot(db));
        Assert.Equal(1, Receipts(db));
        await WorkspaceProbe.AssertSlotsReleased(host.Services);
        Counts(await Json(confirmed, HttpStatusCode.OK, "Preserve committed confirmation outcome"), 1, 0, 0);
        Assert.Single(stage.Files());
        Assert.Equal((bytes.LongLength, 1), WorkspaceProbe.Usage(host.Services));

        using var replay = await Confirm(client, bytes, token);
        Counts(await Json(replay, HttpStatusCode.OK, "Replay committed confirmation and recover retained charge"), 1, 0, 0);
        Assert.Single(Snapshot(db));
        Assert.Equal(1, Receipts(db));
        await stage.AssertDrained(host.Services);
    }

    [Theory]
    [InlineData(Login, false)]
    [InlineData(Children, false)]
    [InlineData(Login, true)]
    [InlineData(Children, true)]
    public async Task Ordinary_Kestrel_JSON_uses_existing_body_limit_and_problem_contract(string route, bool useSmallHostLimit)
    {
        var access = route == Login;
        using var certificate = access ? CreateLoopbackCertificate() : null;
        using var fixture = new CatalogApiFactory();
        using var host = fixture.WithWebHostBuilder(_ => { });
        host.UseKestrel(options =>
        {
            options.Listen(IPAddress.Loopback, 0, listener =>
            {
                if (certificate is not null)
                    listener.UseHttps(certificate);
            });
            if (useSmallHostLimit)
                options.Limits.MaxRequestBodySize = 4096;
        });
        using var addressClient = host.CreateClient();
        using var client = certificate is null
            ? addressClient
            : new HttpClient(new HttpClientHandler
            {
                ServerCertificateCustomValidationCallback = (_, server, _, errors) =>
                    server is not null && server.RawData.AsSpan().SequenceEqual(certificate.RawData)
                    && (errors & ~SslPolicyErrors.RemoteCertificateChainErrors) == SslPolicyErrors.None
            }) { BaseAddress = addressClient.BaseAddress };
        await AuthorizeWorkbookClientAsync(fixture, host, client, "IMPORT");

        var workbook = Basic(NewRow());
        using (var preview = await Preview(client, workbook))
            Summary(await Json(preview, HttpStatusCode.OK, "Eligible workbook inside either host limit"), 1, 0, 0, 0);

        var json = access
            ? """{"username":"synthetic-unknown-user","password":"synthetic-password"}"""
            : JsonSerializer.Serialize(FeatureTestApi.PersonBody("children", null, "Synthetic", "Large", Dob, null));
        var padded = json.PadRight(useSmallHostLimit ? 4097 : BodyLimit + 1, ' ');
        using var request = new HttpRequestMessage(HttpMethod.Post, route)
        {
            Version = HttpVersion.Version11,
            Content = new StringContent(padded, System.Text.Encoding.UTF8, "application/json")
        };
        if (access)
            request.Headers.Add("Origin", LoginOrigin);
        request.Headers.ExpectContinue = true;
        using var response = await client.SendAsync(request);
        if (useSmallHostLimit)
        {
            var problem = await AssertProblemAsync(response, HttpStatusCode.RequestEntityTooLarge, "http_error");
            Assert.Equal("/problems/http_error", problem.GetProperty("type").GetString());
            Assert.Equal("The request could not be completed.", problem.GetProperty("title").GetString());
        }
        else if (access)
            await AssertProblemAsync(response, HttpStatusCode.Unauthorized, "invalid_credentials");
        else
            await FeatureTestApi.RequireAsync(response, HttpStatusCode.Created, "Ordinary catalog JSON larger than the workbook limit");

        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(!useSmallHostLimit && !access ? 1 : 0, Snapshot(db).Count);
        Assert.Equal(0, Receipts(db));
    }

    private static X509Certificate2 CreateLoopbackCertificate()
    {
        using var key = RSA.Create(2048);
        var request = new CertificateRequest("CN=127.0.0.1", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        var names = new SubjectAlternativeNameBuilder();
        names.AddIpAddress(IPAddress.Loopback);
        request.CertificateExtensions.Add(names.Build());
        var now = DateTimeOffset.UtcNow;
        using var generated = request.CreateSelfSigned(now.AddMinutes(-1), now.AddHours(1));
        // Schannel needs a key container for server credentials. The default import
        // keeps it available for the certificate lifetime without installing trust.
        return X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pkcs12), password: null);
    }

    [Fact]
    public async Task Thrown_framework_413_uses_the_existing_binding_problem_contract()
    {
        const string marker = "Synthetic framework binding failure";
        var handler = typeof(Program).Assembly.GetType("EYMManagement.Api.Errors.CatalogProblemHandler", throwOnError: true)!;
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseTestServer();
        await using var app = builder.Build();
        app.UseMiddleware(handler);
        app.Run(context =>
        {
            context.TraceIdentifier = Guid.NewGuid().ToString();
            throw new Microsoft.AspNetCore.Http.BadHttpRequestException(marker, StatusCodes.Status413PayloadTooLarge);
        });
        await app.StartAsync();

        using var client = app.GetTestClient();
        using var response = await client.GetAsync("/");
        var problem = await AssertProblemAsync(response, HttpStatusCode.RequestEntityTooLarge, "binding_failed", marker);
        Assert.Equal("/problems/binding_failed", problem.GetProperty("type").GetString());
    }

    private const int BodyLimit = 5 * 1024 * 1024;

    internal static async Task<HttpResponseMessage> Send(HttpClient client, string probe, bool confirm,
        byte[] bytes, CancellationToken ct, string template = "basic", string? query = null,
        string media = Media, string? encoding = null, bool chunked = false)
    {
        var operation = confirm ? "confirm" : "preview";
        query ??= confirm ? "mode=non-overwrite" : "report=detailed";
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{Import}/{template}/{operation}?{query}")
        {
            Version = HttpVersion.Version11,
            Content = new ByteArrayContent(bytes)
        };
        request.Headers.Add("X-Test-Body", probe);
        request.Headers.TransferEncodingChunked = chunked;
        request.Headers.ExpectContinue = !chunked;
        request.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(media);
        if (encoding is not null)
            request.Content.Headers.ContentEncoding.Add(encoding);
        return await client.SendAsync(request, ct);
    }

    internal sealed class RequestBodyProbes : IStartupFilter
    {
        private readonly ConcurrentDictionary<string, BodyObservation> observations = new(StringComparer.Ordinal);

        internal BodyObservation Add(string label, bool hold = false)
        {
            var observation = new BodyObservation(hold);
            Assert.True(observations.TryAdd(label, observation));
            return observation;
        }

        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use(async (context, run) =>
            {
                var label = context.Request.Headers["X-Test-Body"].ToString();
                if (!observations.TryGetValue(label, out var observation))
                {
                    await run(context);
                    return;
                }

                context.Response.OnCompleted(() =>
                {
                    observation.ResponseCompleted.TrySetResult();
                    return Task.CompletedTask;
                });
                var original = context.Request.Body;
                context.Request.Body = new ObservedBody(original, observation, context.RequestAborted);
                try
                {
                    await run(context);
                }
                finally
                {
                    context.Request.Body = original;
                    observation.Completed.TrySetResult();
                }
            });
            next(app);
        };
    }

    internal sealed class BodyObservation(bool hold)
    {
        internal TaskCompletionSource Held { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Completed { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource ResponseCompleted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal bool Hold { get; } = hold;
        internal bool DisposedByApplication;
        internal CancellationToken FirstReadToken;
        internal long? ReadBoundary { get; set; }
        internal int PrefixLength { get; set; } = 32;
        internal Action? OnFirstRead { get; set; }
        internal int Reads;
        internal long Bytes;
    }

    private sealed class ObservedBody(Stream inner, BodyObservation observation, CancellationToken aborted) : Stream
    {
        public override bool CanRead => inner.CanRead;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException("Use asynchronous body reads.");
        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) =>
            ReadAsync(buffer.AsMemory(offset, count), ct).AsTask();

        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default)
        {
            var call = Interlocked.Increment(ref observation.Reads);
            if (call == 1)
            {
                observation.FirstReadToken = ct;
                observation.OnFirstRead?.Invoke();
            }
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(ct, aborted);
            if (observation.Hold && (observation.PrefixLength > 32
                ? observation.Bytes >= observation.PrefixLength : call == 2))
            {
                observation.Held.TrySetResult();
                await observation.Release.Task.WaitAsync(linked.Token);
            }

            if (observation.Hold && call == 1 && observation.PrefixLength <= 32)
                buffer = buffer[..Math.Min(buffer.Length, observation.PrefixLength)];
            if (observation.Hold && observation.PrefixLength > 32 && observation.Bytes < observation.PrefixLength)
                buffer = buffer[..(int)Math.Min(buffer.Length, observation.PrefixLength - observation.Bytes)];
            if (observation.ReadBoundary is long boundary && boundary > observation.Bytes)
                buffer = buffer[..(int)Math.Min(buffer.Length, boundary - observation.Bytes)];
            var read = await inner.ReadAsync(buffer, linked.Token);
            Interlocked.Add(ref observation.Bytes, read);
            return read;
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
                observation.DisposedByApplication = true;
            base.Dispose(disposing);
        }
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Real_Kestrel_enforces_the_5_MiB_limit_for_fixed_and_chunked_requests(bool confirm, bool chunked)
    {
        using var fixture = new CatalogApiFactory();
        using var host = fixture.WithWebHostBuilder(_ => { });
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = host.CreateClient();
        await AuthorizeKestrelClientAsync(fixture, host, client);
        using (var grant = await client.PutAsync(Grant(fixture.AdministratorId(), "CHILD", "IMPORT"), null))
        {
            if (grant.StatusCode == HttpStatusCode.NotFound)
                await AssertProblemAsync(grant, HttpStatusCode.NotFound, "resource_not_found");
            else
                await FeatureTestApi.RequireAsync(grant, HttpStatusCode.NoContent, "Set Kestrel caller grant");
        }

        // Transport must reject the byte limit before attempting to parse the invalid package.
        var path = confirm ? "confirm?mode=non-overwrite" : "preview?report=detailed";
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{Import}/basic/{path}")
        {
            Version = HttpVersion.Version11,
            Content = new ByteArrayContent(new byte[BodyLimit + 1])
        };
        request.Headers.TransferEncodingChunked = chunked;
        request.Headers.ExpectContinue = !chunked;
        request.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(Media);
        using var result = await client.SendAsync(request);
        await AssertProblemAsync(result, HttpStatusCode.RequestEntityTooLarge, "workbook_too_large");
        Assert.True(result.Headers.CacheControl?.NoStore);
        using var db = OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }
}
