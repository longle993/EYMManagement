using System.Net;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildExportTemplateTests
{
    [Fact]
    public async Task Export_inventory_is_default_first_and_discloses_only_public_descriptors()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture, "EXPORT");
        using var result = await client.GetAsync(Export);
        var reply = await Json(result, HttpStatusCode.OK, "Export template inventory");
        var items = reply.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(new[] { "names", "roster" }, items.Select(x => x.GetProperty("id").GetString()));
        Assert.Single(items, x => x.GetProperty("isDefault").GetBoolean());
        Assert.True(items[0].GetProperty("isDefault").GetBoolean());
        var revisions = new HashSet<string>();
        foreach (var item in items)
        {
            Assert.Equal(new[] { "id", "isDefault", "label", "revision" },
                item.EnumerateObject().Select(p => p.Name).OrderBy(x => x, StringComparer.Ordinal));
            Assert.False(string.IsNullOrWhiteSpace(item.GetProperty("label").GetString()));
            var revision = item.GetProperty("revision").GetString()!;
            Assert.Matches("^[a-fA-F0-9]{64}$", revision);
            Assert.True(revisions.Add(revision));
        }
    }
}
