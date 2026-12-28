using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildImportPreviewTests
{
    [Fact]
    public async Task Published_template_restricts_recognized_modes_at_both_report_levels()
    {
        using var fixture = new CatalogApiFactory();
        var template = BasicDeploymentTemplate();
        template.Root!.Element("writeModes")!.Elements("mode").Single(mode => mode.Value == Overwrite).Remove();
        using var host = WithImportBundle(fixture, DeploymentBundle(template));
        using var client = await AuthorizedAsync(fixture, host: host);
        var published = await PublishedBasic(client);
        Assert.Equal(new[] { NonOverwrite }, published.GetProperty("allowedModes").EnumerateArray()
            .Select(mode => mode.GetString()));
        Assert.Equal(NonOverwrite, published.GetProperty("defaultMode").GetString());
        var id = await Seed(client);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var workbook = Basic([Text("A4", id.ToString()), Text("C4", "Proposed change"), ..NewRow(5)]);

        foreach (var reportLevel in new[] { "summary-only", "detailed" })
        {
            foreach (var modeOption in new[] { "", $"&mode={NonOverwrite}" })
            {
                using var accepted = await Preview(client, workbook, query: $"report={reportLevel}{modeOption}");
                var report = await Json(accepted, HttpStatusCode.OK, "Preview with an allowed mode");
                Assert.Equal(NonOverwrite, report.GetProperty("mode").GetString());
                Assert.Equal(published.GetProperty("revision").GetString(), report.GetProperty("templateRevision").GetString());
                Summary(report, 1, 0, 1, 0);
                Assert.Equal(reportLevel == "detailed", report.TryGetProperty("errors", out _));
            }

            using var rejected = await Preview(client, workbook, query: $"report={reportLevel}&mode={Overwrite}");
            var problem = await AssertProblemAsync(rejected, HttpStatusCode.BadRequest, "invalid_excel_request",
                id.ToString(), "Proposed change");
            Assert.False(problem.TryGetProperty("previewToken", out _));
            Assert.False(problem.TryGetProperty("expiresAtUtc", out _));
            Assert.False(rejected.Headers.Contains("X-Import-Preview"));
            Assert.Equal(before, Snapshot(db));
            Assert.Equal(0, Receipts(db));
        }
    }

    [Fact]
    public async Task Omitted_mode_uses_default_and_explicit_overwrite_changes_only_proposed_counts()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var workbook = Basic([Text("A4", id.ToString()), Text("C4", "Changed"), Text("B5", " \t "), ..NewRow(7)]);
        using var defaultResponse = await Preview(client, workbook, query: "report=summary-only");
        var selected = await Json(defaultResponse, HttpStatusCode.OK, "Use published default mode");
        Assert.Equal(NonOverwrite, selected.GetProperty("mode").GetString());
        Summary(selected, 1, 0, 1, 0);
        Assert.False(selected.TryGetProperty("errors", out _));
        using var explicitResponse = await Preview(client, workbook, query: $"report=detailed&mode={Overwrite}");
        var overwrite = await Json(explicitResponse, HttpStatusCode.OK, "Choose overwrite independently of reporting");
        Assert.Equal(Overwrite, overwrite.GetProperty("mode").GetString());
        Assert.Equal(selected.GetProperty("templateRevision").GetString(), overwrite.GetProperty("templateRevision").GetString());
        Summary(overwrite, 1, 1, 0, 0);
        Assert.Empty(overwrite.GetProperty("errors").EnumerateArray());
        using var emptyResponse = await Preview(client, workbook, query: "report=summary-only&mode=");
        var empty = await Json(emptyResponse, HttpStatusCode.BadRequest, "Reject an explicitly empty mode before preview");
        Assert.Equal("/problems/invalid_excel_request", empty.GetProperty("type").GetString());
        Assert.False(empty.TryGetProperty("previewToken", out _));
        Assert.False(empty.TryGetProperty("expiresAtUtc", out _));
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Theory]
    [InlineData(NonOverwrite)]
    [InlineData(Overwrite)]
    public async Task Repeated_normalized_and_unknown_ids_report_each_real_cell_and_block_valid_sibling(string mode)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var workbook = Basic([Text("A4", id.ToString()), Text("A7", $" {id.ToString().ToUpperInvariant()} "),
            Text("A8", FeatureTestApi.UnknownId.ToString()), Text("C8", "For an unknown Child"), ..NewRow(11)]);
        using var detailed = await Preview(client, workbook, query: $"report=detailed&mode={mode}");
        var report = await Json(detailed, HttpStatusCode.UnprocessableEntity, "Preview invalid IDs");
        Summary(report, 1, 0, 0, 3);
        var issues = report.GetProperty("errors").EnumerateArray().ToArray();
        Assert.Equal(new[] { (4, "A"), (7, "A"), (8, "A") }, Locations(issues));
        Assert.Equal(issues[0].GetProperty("code").GetString(), issues[1].GetProperty("code").GetString());
        Assert.NotEqual(issues[0].GetProperty("code").GetString(), issues[2].GetProperty("code").GetString());
        using var summary = await Preview(client, workbook, query: $"report=summary-only&mode={mode}");
        var summarized = await Json(summary, HttpStatusCode.UnprocessableEntity, "Same invalid IDs summarized");
        Summary(summarized, 1, 0, 0, 3);
        Assert.False(summarized.TryGetProperty("errors", out _));
        using var rejected = await Confirm(client, workbook, null, mode: mode);
        await AssertProblemAsync(rejected, HttpStatusCode.Conflict, "import_preview_required");
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Fact]
    public async Task Required_values_future_date_and_phone_are_counted_per_cell_without_echoing_values()
    {
        using var fixture = new CatalogApiFactory();
        var clock = new FixedTime(new DateTimeOffset(2026, 1, 1, 16, 59, 0, TimeSpan.Zero));
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
        }));
        using var client = await AuthorizedAsync(fixture, host: host);
        using var db = OpenCatalogConnection(fixture);
        var workbook = Family(Text("B6", "First"), Text("A7", "Second"), Text("D7", "2026-01-02"),
            Text("E7", "forbidden test phone"), Text("A8", "Valid"), Text("B8", "Sibling"), Text("D8", "2026-01-01"));
        using var detail = await Preview(client, workbook, "family-details", $"report=detailed&mode={Overwrite}");
        var report = await Json(detail, HttpStatusCode.UnprocessableEntity, "Domain validation report");
        Summary(report, 1, 0, 0, 5);
        Assert.Equal(new[] { (6, "A"), (6, "D"), (7, "B"), (7, "D"), (7, "E") },
            Locations(report.GetProperty("errors").EnumerateArray()));
        Assert.DoesNotContain("forbidden test phone", report.GetRawText());
        using var summary = await Preview(client, workbook, "family-details", $"report=summary-only&mode={Overwrite}");
        var whole = await Json(summary, HttpStatusCode.UnprocessableEntity, "Summarized domain validation");
        Assert.True(JsonElement.DeepEquals(report.GetProperty("summary"), whole.GetProperty("summary")));
        Assert.False(whole.TryGetProperty("errors", out _));
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    internal static (int, string)[] Locations(IEnumerable<JsonElement> issues) => issues
        .Select(issue => (issue.GetProperty("row").GetInt32(), issue.GetProperty("column").GetString()!)).ToArray();

    private sealed class FixedTime(DateTimeOffset instant) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => instant;
    }
}
