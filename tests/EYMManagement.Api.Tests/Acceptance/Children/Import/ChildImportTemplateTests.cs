using System.Net;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance;

[Collection("Configured diagnostics")]
public sealed class ChildImportTemplateTests
{
    [Theory]
    [InlineData("childId")]
    [InlineData("surnameAndMiddleName")]
    [InlineData("givenName")]
    [InlineData("dateOfBirth")]
    public void Startup_rejects_clear_on_required_mapping_with_sanitized_diagnostics(string field)
    {
        using var fixture = new CatalogApiFactory();
        var template = BasicDeploymentTemplate();
        using var legalHost = WithImportBundle(fixture, DeploymentBundle(template));
        using var legalClient = OpenClient(legalHost);
        template.Root!.Element("columns")!.Elements("column")
            .Single(column => (string?)column.Attribute("field") == field)
            .SetAttributeValue("blank", "clear");

        using var invalidHost = WithImportBundle(fixture, DeploymentBundle(template));
        using var capture = new StringWriter();
        var originalOut = Console.Out;
        var originalError = Console.Error;
        var writer = TextWriter.Synchronized(capture);
        Exception? failure;
        try
        {
            Console.SetOut(writer);
            Console.SetError(writer);
            failure = Record.Exception(() =>
            {
                using var client = OpenClient(invalidHost);
            });
        }
        finally
        {
            Console.SetOut(originalOut);
            Console.SetError(originalError);
        }

        Assert.True(failure is not null, "Host served an Import bundle with an illegal clear on a required mapping.");
        var messages = capture + Environment.NewLine +
            string.Join(Environment.NewLine, EnumerateExceptions(failure).Select(error => error.Message));
        Assert.Contains("template", messages, StringComparison.OrdinalIgnoreCase);
        Assert.False(new[] { "<importTemplate", "<column", "blank=\"clear\"", "Synthetic basic deployment",
            fixture.ContentRootPath, fixture.CatalogConnectionString }.Any(value =>
                messages.Contains(value, StringComparison.OrdinalIgnoreCase)),
            "Startup diagnostics exposed fixture XML, file paths, or connection details.");
        Assert.DoesNotMatch(@"(?m)^\s+at\s", messages);
    }

    [Fact]
    public async Task Import_inventory_has_default_first_distinct_revisions_and_legal_modes()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        using var result = await client.GetAsync(Import);
        var reply = await Json(result, HttpStatusCode.OK, "Import template inventory");
        var items = reply.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(new[] { "basic", "family-details" }, items.Select(x => x.GetProperty("id").GetString()));
        Assert.Single(items, x => x.GetProperty("isDefault").GetBoolean());
        Assert.True(items[0].GetProperty("isDefault").GetBoolean());
        var revisions = new HashSet<string>();
        foreach (var item in items)
        {
            Assert.Equal(new[] { "allowedModes", "defaultMode", "id", "isDefault", "label", "revision" },
                item.EnumerateObject().Select(p => p.Name).OrderBy(x => x, StringComparer.Ordinal));
            Assert.False(string.IsNullOrWhiteSpace(item.GetProperty("label").GetString()));
            var revision = item.GetProperty("revision").GetString()!;
            Assert.Matches("^[a-fA-F0-9]{64}$", revision);
            Assert.True(revisions.Add(revision));
            Assert.Equal(NonOverwrite, item.GetProperty("defaultMode").GetString());
            Assert.Equal(new[] { NonOverwrite, Overwrite }, item.GetProperty("allowedModes").EnumerateArray()
                .Select(x => x.GetString()).OrderBy(x => x, StringComparer.Ordinal));
        }
    }
}
