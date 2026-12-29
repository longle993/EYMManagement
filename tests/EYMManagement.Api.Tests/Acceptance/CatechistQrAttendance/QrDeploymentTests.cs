using System.Net;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;
using static EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance.QrFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance;

public sealed class QrDeploymentTests
{
    [Fact]
    public async Task Existing_ring_restarts_with_same_code_while_an_absent_certificate_refuses_replacement()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var initial = new QrFixture(owner);
        await initial.StartAsync();
        await initial.GrantAdminAsync("CATECHIST_QR", "ISSUE", "VIEW", "REISSUE");
        var person = await initial.CatechistAsync("Bền");
        await IssueAsync(initial.Admin, person);
        var path = $"{Codes}/{person:D}/image";
        var original = await PngAsync(initial.Admin, path);

        var attached = new Dictionary<string, string?>(initial.KeySettings)
        {
            ["CatechistQr:AllowInitializeKeyRing"] = "false"
        };
        await using (var replica = new QrFixture(owner, additionalSettings: attached))
        {
            await replica.StartAsync();
            Assert.Equal(original, await PngAsync(replica.Admin, path));
        }
        await using (var wrongHost = new QrFixture(owner, withCertificate: false,
            additionalSettings: new Dictionary<string, string?> { ["CatechistQr:AllowInitializeKeyRing"] = "false" },
            storageDirectory: initial.KeyDirectory))
        {
            await wrongHost.StartAsync();
            await ProblemAsync(wrongHost.Admin.GetAsync(path), HttpStatusCode.ServiceUnavailable, "qr_render_unavailable");
            await ProblemAsync(wrongHost.Admin.PostAsync($"{Codes}/{person:D}/reissue", null),
                HttpStatusCode.ServiceUnavailable, "qr_render_unavailable");
        }
        await using (var existingEmptyRing = new QrFixture(owner,
            additionalSettings: new Dictionary<string, string?> { ["CatechistQr:AllowInitializeKeyRing"] = "false" }))
        {
            await existingEmptyRing.StartAsync();
            await ProblemAsync(existingEmptyRing.Admin.PostAsync($"{Codes}/{person:D}/reissue", null),
                HttpStatusCode.ServiceUnavailable, "qr_render_unavailable");
            Assert.Empty(Directory.EnumerateFileSystemEntries(existingEmptyRing.KeyDirectory));
        }
        await using var restored = new QrFixture(owner, additionalSettings: attached);
        await restored.StartAsync();
        Assert.Equal(original, await PngAsync(restored.Admin, path));
    }
}
