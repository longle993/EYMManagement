using System.Net;
using System.Net.Http.Json;
using System.Text;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;
using static EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance.QrFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance;

public sealed class QrLifecycleTests
{
    [Fact]
    public async Task Batch_issuance_export_and_replacement_preserve_or_replace_the_expected_codes()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE", "VIEW", "REISSUE", "EXPORT");
        var first = await qr.CatechistAsync("Ánh");
        var second = await qr.CatechistAsync("Đan");
        var missing = Guid.NewGuid();

        var issued = await IssueAsync(qr.Admin, first, missing);
        var firstResults = issued.GetProperty("results").EnumerateArray().ToArray();
        Assert.Equal(new[] { first, missing }, firstResults.Select(row => row.GetProperty("catechistId").GetGuid()));
        Assert.Equal(new[] { "issued", "failed" }, firstResults.Select(row => row.GetProperty("outcome").GetString()));
        Assert.Equal("not_found", firstResults[1].GetProperty("reason").GetString());
        var image = await PngAsync(qr.Admin, $"{Codes}/{first:D}/image");
        var firstCopy = await PngAsync(qr.Admin, $"{Codes}/{first:D}/export", download: true);
        Assert.Equal(image, firstCopy);
        var before = Counts(qr);

        var mixed = await JsonAsync(qr.Admin.PostAsJsonAsync($"{Codes}/export",
            new { catechistIds = new[] { second, first, missing } }), HttpStatusCode.OK);
        Assert.StartsWith("%PDF-", Encoding.ASCII.GetString(Convert.FromBase64String(
            mixed.GetProperty("pdfBase64").GetString()!)[..5]));
        Assert.Equal(new[] { "unissued", "not_found" },
            mixed.GetProperty("skipped").EnumerateArray().Select(row => row.GetProperty("reason").GetString()));
        var empty = await JsonAsync(qr.Admin.PostAsJsonAsync($"{Codes}/export",
            new { catechistIds = new[] { second, missing } }), HttpStatusCode.OK);
        Assert.Equal(System.Text.Json.JsonValueKind.Null, empty.GetProperty("pdfBase64").ValueKind);
        Assert.Equal(before, Counts(qr));

        var roster = await JsonAsync(qr.Admin.GetAsync($"{Roster}?q=dan&status=unissued"), HttpStatusCode.OK);
        var match = Assert.Single(roster.GetProperty("items").EnumerateArray());
        Assert.Equal(second, match.GetProperty("catechistId").GetGuid());
        Assert.False(match.GetProperty("issued").GetBoolean());

        var repeated = await IssueAsync(qr.Admin, first, second);
        Assert.Equal(new[] { "skipped", "issued" },
            repeated.GetProperty("results").EnumerateArray().Select(row => row.GetProperty("outcome").GetString()));
        Assert.Equal(image, await PngAsync(qr.Admin, $"{Codes}/{first:D}/image"));
        var secondImage = await PngAsync(qr.Admin, $"{Codes}/{second:D}/image");
        await SensitiveStatusAsync(qr.Admin.PostAsync($"{Codes}/{first:D}/reissue", null), HttpStatusCode.NoContent);
        Assert.NotEqual(image, await PngAsync(qr.Admin, $"{Codes}/{first:D}/image"));
        Assert.Equal(secondImage, await PngAsync(qr.Admin, $"{Codes}/{second:D}/image"));
        Assert.Equal(["2"], Counts(qr));
    }

    [Fact]
    public async Task Personal_QR_follows_the_current_link_and_exposes_only_the_linked_code()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE", "VIEW", "REISSUE");
        using var self = await qr.StaffAsync("qr-self");
        using var other = await qr.StaffAsync("qr-other");
        var first = await qr.CatechistAsync("Hạnh");
        var second = await qr.CatechistAsync("Mai");
        var link = $"{Users}/{qr.Factory.AccountId("qr-self"):D}/catechists/{first:D}";
        var otherLink = $"{Users}/{qr.Factory.AccountId("qr-other"):D}/catechists/{second:D}";

        await AssertStateAsync(self, "unlinked");
        await ProblemAsync(self.GetAsync($"{Self}/image"), HttpStatusCode.NotFound, "resource_not_found");
        await ExpectAsync(qr.Admin.PutAsync(link, null), HttpStatusCode.NoContent);
        await ExpectAsync(qr.Admin.PutAsync(otherLink, null), HttpStatusCode.NoContent);
        await AssertStateAsync(self, "unissued");
        await ProblemAsync(self.GetAsync($"{Self}/image"), HttpStatusCode.NotFound, "qr_not_issued");
        await IssueAsync(qr.Admin, first, second);
        await AssertStateAsync(self, "ready");
        var old = await PngAsync(self, $"{Self}/image");
        Assert.Equal(old, await PngAsync(qr.Admin, $"{Codes}/{first:D}/image"));
        Assert.Equal(await PngAsync(other, $"{Self}/image"), await PngAsync(qr.Admin, $"{Codes}/{second:D}/image"));
        await SensitiveStatusAsync(self.GetAsync($"{Codes}/{second:D}/image"), HttpStatusCode.Forbidden);

        await SensitiveStatusAsync(qr.Admin.PostAsync($"{Codes}/{first:D}/reissue", null), HttpStatusCode.NoContent);
        var current = await PngAsync(qr.Admin, $"{Codes}/{first:D}/image");
        Assert.NotEqual(old, current);
        Assert.Equal(current, await PngAsync(self, $"{Self}/image"));
        await ExpectAsync(qr.Admin.DeleteAsync(link), HttpStatusCode.NoContent);
        await AssertStateAsync(self, "unlinked");
        await ProblemAsync(self.GetAsync($"{Self}/image"), HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(current, await PngAsync(qr.Admin, $"{Codes}/{first:D}/image"));
    }

    [Fact]
    public async Task Single_and_bulk_deletion_remove_current_QR_rows_and_make_prior_tokens_unusable()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        var schedule = await qr.ScheduleAsync();
        var first = await qr.CatechistAsync("Xóa");
        var second = await qr.CatechistAsync("Hủy");
        var firstToken = await qr.SeedScanTokenAsync(first);
        var secondToken = await qr.SeedScanTokenAsync(second);
        await ExpectAsync(qr.Admin.DeleteAsync($"/api/catalog/catechists/{first:D}"), HttpStatusCode.NoContent);
        await ExpectAsync(qr.Admin.PostAsJsonAsync("/api/catalog/catechists/bulk-delete", new { ids = new[] { second } }),
            HttpStatusCode.NoContent);
        Assert.Equal(["0"], Counts(qr));

        qr.Clock.SetVietnam($"{Date}T07:59:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("delete-scanner", "QR_ATTENDANCE", "SCAN");
        foreach (var token in new[] { firstToken, secondToken })
            await ProblemAsync(ScanAsync(scanner, Lesson(schedule), token), HttpStatusCode.NotFound, "qr_code_unusable");
    }

    private static async Task AssertStateAsync(HttpClient client, string expected)
    {
        var status = await JsonAsync(client.GetAsync(Self), HttpStatusCode.OK);
        var state = Assert.Single(status.EnumerateObject());
        Assert.Equal("state", state.Name);
        Assert.Equal(expected, state.Value.GetString());
    }

    private static List<string> Counts(QrFixture qr)
    {
        using var sql = OpenCatalogConnection(qr.Factory);
        return CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM dbo.CatechistQrCodes");
    }
}
