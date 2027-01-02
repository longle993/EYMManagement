using Microsoft.AspNetCore.Hosting;
using static EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests;
using System.Reflection;
using System.Text;
using System.Xml.Linq;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class TemplateTransportTests
{
    [Fact]
    public async Task OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter()
    {
        using var fixture = new CatalogApiFactory(environment: "Development");
        using var client = CatalogApiFactory.OpenClient(fixture);
        using var response = await client.GetAsync("/openapi/v1.json");
        var document = await Json(response, HttpStatusCode.OK, "Read existing OpenAPI document");
        var paths = document.GetProperty("paths");
        var expected = new (string Suffix, string Method, bool Upload, bool Download)[]
        {
            ("/import/templates", "get", false, false),
            ("/import/templates/{templateId}/blank", "get", false, true),
            ("/import/templates/{templateId}/preview", "post", true, false),
            ("/import/templates/{templateId}/confirm", "post", true, false),
            ("/export/templates", "get", false, false),
            ("/export/templates/{templateId}/workbook", "get", false, true)
        };

        foreach (var screen in new[] { Catechists, Classrooms })
        {
            var prefix = $"/api/catalog/{screen}";
            var actual = paths.EnumerateObject().Where(path =>
                path.Name.StartsWith(prefix + "/import/", StringComparison.Ordinal) ||
                path.Name.StartsWith(prefix + "/export/", StringComparison.Ordinal));
            Assert.Equal(expected.Select(route => prefix + route.Suffix).Order(StringComparer.Ordinal),
                actual.Select(path => path.Name).Order(StringComparer.Ordinal));
            foreach (var route in expected)
            {
                var pathItem = paths.GetProperty(prefix + route.Suffix);
                Assert.Empty(YearParameters(pathItem));
                var operation = Assert.Single(pathItem.EnumerateObject(),
                    property => property.Name is "get" or "post" or "put" or "delete" or "patch" or "head" or
                        "options" or "trace" or "query");
                Assert.Equal(route.Method, operation.Name);
                if (route.Upload)
                    AssertBinary(operation.Value.GetProperty("requestBody").GetProperty("content"));
                if (route.Download)
                    AssertBinary(operation.Value.GetProperty("responses").GetProperty("200").GetProperty("content"));

                var yearParameters = YearParameters(operation.Value);
                if (screen == Classrooms && route.Suffix == "/export/templates/{templateId}/workbook")
                {
                    var parameter = Assert.Single(yearParameters);
                    Assert.Equal("query", parameter.GetProperty("in").GetString());
                    if (parameter.TryGetProperty("required", out var required))
                        Assert.False(required.GetBoolean());
                    var schema = parameter.GetProperty("schema");
                    Assert.False(schema.TryGetProperty("$ref", out _), "The Classroom year schema must be inline.");
                    Assert.Equal("string", schema.GetProperty("type").GetString());
                    Assert.Equal("uuid", schema.GetProperty("format").GetString());
                }
                else
                {
                    Assert.Empty(yearParameters);
                }
            }
        }

        foreach (var (suffix, method, _, _) in expected)
        {
            var pathItem = paths.GetProperty("/api/catalog/children" + suffix);
            Assert.Empty(YearParameters(pathItem));
            Assert.Empty(YearParameters(pathItem.GetProperty(method)));
        }

        static void AssertBinary(System.Text.Json.JsonElement content)
        {
            var schema = content.GetProperty(Media).GetProperty("schema");
            Assert.Equal("string", schema.GetProperty("type").GetString());
            Assert.Equal("binary", schema.GetProperty("format").GetString());
        }

        static System.Text.Json.JsonElement[] YearParameters(System.Text.Json.JsonElement scope)
        {
            Assert.False(scope.TryGetProperty("$ref", out _), "Workbook path and operation metadata must be inline.");
            if (!scope.TryGetProperty("parameters", out var parameters))
                return [];

            var inline = parameters.EnumerateArray().ToArray();
            Assert.All(inline, parameter =>
            {
                Assert.Equal(System.Text.Json.JsonValueKind.Object, parameter.ValueKind);
                Assert.False(parameter.TryGetProperty("$ref", out _), "Workbook parameters must be inline.");
            });
            return inline.Where(parameter => parameter.GetProperty("name").GetString() == "academicYearId").ToArray();
        }
    }


    [Theory]
    [InlineData(Catechists)]
    [InlineData(Classrooms)]
    public async Task Both_published_layouts_round_trip_their_own_blank_workbooks(string screen)
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, screen, "IMPORT");
        using var list = await client.GetAsync(ImportPath(screen));
        var inventory = (await Json(list, HttpStatusCode.OK, "List import templates")).GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(new[] { "basic", "roster" }, inventory.Select(x => x.GetProperty("id").GetString()));
        Assert.True(inventory[0].GetProperty("isDefault").GetBoolean());
        Assert.False(inventory[1].GetProperty("isDefault").GetBoolean());
        var year = screen == Classrooms ? await FeatureTestApi.CreateYearAsync(client, 2026) : Guid.Empty;
        var division = screen == Classrooms ? await FeatureTestApi.CreateDivisionAsync(client, "Fixture division") : Guid.Empty;
        var layouts = new HashSet<string>(StringComparer.Ordinal);
        foreach (var item in inventory)
        {
            var template = item.GetProperty("id").GetString()!;
            Assert.Matches("^[a-fA-F0-9]{64}$", item.GetProperty("revision").GetString()!);
            var blank = await Blank(client, screen, template);
            var workbook = new ChildExportWorkbookAssertions(blank);
            var header = Header(workbook);
            layouts.Add($"{header}:{string.Join("|", workbook.Worksheet.Descendants(Sheet + "row").Single(row => (int)row.Attribute("r")! == header).Elements(Sheet + "c").Select(workbook.Value))}");
            Assert.DoesNotContain(workbook.DataCells(header), cell => !string.IsNullOrEmpty(workbook.Value(cell)));
            Assert.False(string.IsNullOrWhiteSpace(workbook.Value(workbook.Cell("A1"))));
            Assert.False(string.IsNullOrWhiteSpace(workbook.Value(workbook.Cell("A2"))));
            var cells = screen == Catechists ? Person(blank, 1) : Classroom(blank, 1, year, "A1", "Fixture room", division);
            using var preview = await Review(client, screen, WithCells(blank, cells), template: template);
            var report = await Json(preview, HttpStatusCode.OK, "Preview the matching published layout");
            Summary(report, 1, 0, 0, 0);
            Assert.Equal(NonOverwrite, report.GetProperty("mode").GetString());
            Assert.Equal(item.GetProperty("revision").GetString(), report.GetProperty("templateRevision").GetString());
        }
        Assert.Equal(2, layouts.Count);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(screen)));
    }

    [Theory]
    [InlineData(Catechists)]
    [InlineData(Classrooms)]
    public async Task Invalid_workbook_transport_and_options_offer_no_confirmation(string screen)
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, screen, "IMPORT");
        var blank = await Blank(client, screen);
        var url = ImportPath(screen) + "/basic/preview?report=detailed";
        using var wrongMedia = await Upload(client, url, blank, "text/plain");
        var media = await Json(wrongMedia, HttpStatusCode.UnsupportedMediaType, "Reject non-XLSX media");
        Assert.False(media.TryGetProperty("previewToken", out _));
        using var broken = await Upload(client, url, [0x00, 0x01], Media);
        var failed = await Json(broken, HttpStatusCode.UnprocessableEntity, "Reject invalid workbook structure");
        Assert.False(failed.TryGetProperty("previewToken", out _));
        Assert.All(failed.GetProperty("errors").EnumerateArray(), issue =>
        {
            Assert.False(issue.TryGetProperty("row", out _));
            Assert.False(issue.TryGetProperty("column", out _));
        });
        using var repeated = await Upload(client, url + "&report=summary-only", blank, Media);
        await AssertProblemAsync(repeated, HttpStatusCode.BadRequest, "invalid_excel_request");
        using var unknown = await Review(client, screen, blank, template: "unpublished");
        await AssertProblemAsync(unknown, HttpStatusCode.NotFound, "template_not_found");
    }
    [Fact]
    public async Task Recognized_mode_rejected_by_selected_deployment_template_without_writing()
    {
        using var fixture = new CatalogApiFactory();
        using var host = Deployment(fixture, false, "Restricted deployment");
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT", host);
        var item = await Published(client);
        Assert.Equal(new[] { NonOverwrite }, item.GetProperty("allowedModes").EnumerateArray().Select(mode => mode.GetString()));
        var blank = await Blank(client, Catechists);
        var data = WithCells(blank, DeploymentPerson(blank));
        using var allowed = await Review(client, Catechists, data, mode: NonOverwrite);
        Summary(await Json(allowed, HttpStatusCode.OK, "Allowed mode still previews"), 1, 0, 0, 0);
        using var rejected = await Review(client, Catechists, data, mode: Overwrite);
        await AssertProblemAsync(rejected, HttpStatusCode.BadRequest, "invalid_excel_request");
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
    }

    [Fact]
    public async Task Replacement_deployment_with_same_ID_rejects_previous_preview_revision()
    {
        using var fixture = new CatalogApiFactory();
        var keys = Directory.CreateDirectory(Path.Combine(fixture.ContentRootPath, "deployment-revision-keys"));
        using var previous = Deployment(fixture, true, "First publication", keys);
        using var current = Deployment(fixture, true, "Current publication", keys);
        using var first = await WorkbookClient(fixture, Catechists, "IMPORT", previous);
        using var second = fixture.CreateAuthorizedClient(current);
        var older = await Published(first);
        var newer = await Published(second);
        Assert.Equal(older.GetProperty("id").GetString(), newer.GetProperty("id").GetString());
        Assert.NotEqual(older.GetProperty("revision").GetString(), newer.GetProperty("revision").GetString());
        var blank = await Blank(first, Catechists);
        var data = WithCells(blank, DeploymentPerson(blank));
        var oldProof = await ReviewToken(first, Catechists, data);
        using var outdated = await Apply(second, Catechists, data, oldProof);
        await AssertProblemAsync(outdated, HttpStatusCode.Conflict, "import_preview_required", oldProof);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(second, FeatureTestApi.Collection(Catechists)));
        var currentProof = await ReviewToken(second, Catechists, data);
        using var applied = await Apply(second, Catechists, data, currentProof);
        Counts(await Json(applied, HttpStatusCode.OK, "Confirm against currently published revision"), 1, 0, 0);
    }

    private static XElement[] DeploymentPerson(byte[] blank) =>
        [Field(blank, 1, "Surname and middle name", "Fixture"), Field(blank, 1, "Given name", "Person"),
            Field(blank, 1, "Date of birth", "1997-01-02")];

    private static async Task<System.Text.Json.JsonElement> Published(HttpClient client)
    {
        using var response = await client.GetAsync(ImportPath(Catechists));
        var body = await Json(response, HttpStatusCode.OK, "Read substituted Catechist deployment");
        return Assert.Single(body.GetProperty("items").EnumerateArray(), item => item.GetProperty("id").GetString() == "basic");
    }

    private static WebApplicationFactory<Program> Deployment(CatalogApiFactory fixture, bool allowOverwrite, string subtitle,
        DirectoryInfo? keys = null) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            if (keys is not null)
                services.AddDataProtection().PersistKeysToFileSystem(keys).SetApplicationName("catechist-template-revision");
            var type = typeof(CatalogDbContext).Assembly.GetType(
                "EYMManagement.Infrastructure.Catalog.Workbook.CatalogImportDeploymentBundle");
            if (type is null)
                return; // The absent predecessor route still yields red.
            IReadOnlyList<ReadOnlyMemory<byte>> templates =
                [Encoding.UTF8.GetBytes(Template("basic", true, 3, "Fixture basic", subtitle, allowOverwrite)),
                 Encoding.UTF8.GetBytes(Template("roster", false, 5, "Fixture roster", "Alternate layout", true))];
            services.RemoveAll(type);
            services.AddSingleton(type, Activator.CreateInstance(type, BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance,
                binder: null, args: [Catechists, templates], culture: null)!);
        }));

    private static string Template(string id, bool defaultTemplate, int header, string sheet, string subtitle, bool allowOverwrite) => $$"""
        <importTemplate schemaVersion="1" screen="catechists" id="{{id}}" label="{{id}}" isDefault="{{(defaultTemplate ? "true" : "false")}}">
          <layout sheet="{{sheet}}" headerRow="{{header}}" fontFamily="Calibri" fontSize="11" bold="false" italic="false">
            <title>Catechist import</title><subtitle>{{subtitle}}</subtitle>
          </layout>
          <columns>
            <column index="1" field="catechistId" header="Catechist ID"/>
            <column index="2" field="surnameAndMiddleName" header="Surname and middle name"/>
            <column index="3" field="givenName" header="Given name"/>
            <column index="4" field="dateOfBirth" header="Date of birth"/>
          </columns>
          <writeModes keyField="catechistId" default="non-overwrite"><mode>non-overwrite</mode>{{(allowOverwrite ? "<mode>overwrite</mode>" : "")}}</writeModes>
        </importTemplate>
        """;

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Declared_and_chunked_oversize_are_rejected_with_bounded_reads(bool chunked)
    {
        const int limit = 5 * 1024 * 1024;
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var probes = new RequestBodyProbes();
        var reading = probes.Add("oversize");
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var client = await WorkbookClient(fixture, Catechists, "IMPORT", host, kestrel: true);
        using var response = await SendPreview(client, Catechists, new byte[limit + 128 * 1024], "oversize", chunked);
        await AssertProblemAsync(response, HttpStatusCode.RequestEntityTooLarge, "workbook_too_large");
        await reading.ResponseCompleted.Task.WaitAsync(TimeSpan.FromSeconds(10));
        if (chunked)
            Assert.InRange(reading.Bytes, limit, limit + 65536L);
        else
            Assert.Equal(0L, reading.Bytes);
        await stage.AssertDrained(host.Services);
    }

    [Fact]
    public async Task Child_and_catechist_share_admission_and_both_release_it_after_mixed_uploads()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new WorkspaceProbe();
        var probes = new RequestBodyProbes();
        var child = probes.Add("held-child", hold: true);
        var catechist = probes.Add("held-catechist", hold: true);
        var rejected = probes.Add("rejected");
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddSingleton<IStartupFilter>(probes);
        }));
        host.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        using var newClient = await WorkbookClient(fixture, Catechists, "IMPORT", host, kestrel: true);
        await SetGrantAsync(newClient, fixture.AdministratorId(), "CHILD", "IMPORT");
        var blank = await Blank(newClient, Catechists);
        var workbook = WithCells(blank, Person(blank, 1));

        Task<HttpResponseMessage>? childRequest = null;
        Task<HttpResponseMessage>? newRequest = null;
        try
        {
            childRequest = SendPreview(newClient, "children", Basic(NewRow()), "held-child", chunked: false);
            await child.Held.Task.WaitAsync(TimeSpan.FromSeconds(10));
            newRequest = SendPreview(newClient, Catechists, workbook, "held-catechist", chunked: false);
            await catechist.Held.Task.WaitAsync(TimeSpan.FromSeconds(10));
            using var busy = await SendPreview(newClient, Catechists, workbook, "rejected", chunked: false);
            await AssertProblemAsync(busy, HttpStatusCode.ServiceUnavailable, "excel_busy");
            Assert.Equal(0, rejected.Reads);
        }
        finally
        {
            child.Release.TrySetResult();
            catechist.Release.TrySetResult();
        }

        using var older = await childRequest!;
        using var newer = await newRequest!;
        Summary(await Json(older, HttpStatusCode.OK, "Complete admitted Children preview"), 1, 0, 0, 0);
        Summary(await Json(newer, HttpStatusCode.OK, "Complete admitted Catechist preview"), 1, 0, 0, 0);
        await Task.WhenAll(child.ResponseCompleted.Task, catechist.ResponseCompleted.Task).WaitAsync(TimeSpan.FromSeconds(10));
        await stage.AssertDrained(host.Services);
        using var healthy = await Review(newClient, Catechists, workbook);
        Summary(await Json(healthy, HttpStatusCode.OK, "Admission recovers"), 1, 0, 0, 0);
    }

    private static async Task<HttpResponseMessage> SendPreview(HttpClient client, string screen, byte[] bytes,
        string observation, bool chunked)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{ImportPath(screen)}/basic/preview?report=detailed")
        {
            Content = new ByteArrayContent(bytes)
        };
        request.Headers.Add("X-Test-Body", observation);
        request.Headers.TransferEncodingChunked = chunked;
        request.Headers.ExpectContinue = !chunked;
        request.Content.Headers.ContentType = new(Media);
        return await client.SendAsync(request);
    }

}
