using System.Security.Cryptography;
using System.Text.Json;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.WebUtilities;

namespace EYMManagement.Infrastructure.Catalog.Workbook.Import;

internal sealed class CatalogImportPreviewProtector(IDataProtectionProvider provider) : ICatalogImportPreviewProtector
{
    private readonly IDataProtector _catechists = provider.CreateProtector("EYMManagement.Catechists.Import.Preview.v1");
    private readonly IDataProtector _classrooms = provider.CreateProtector("EYMManagement.Classrooms.Import.Preview.v1");

    public string Protect(WorkbookScreen screen, ChildImportPreviewGrant grant)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(grant);
        var token = WebEncoders.Base64UrlEncode(Protector(screen).Protect(payload));
        return token.Length <= WorkbookPackageProfile.TokenCharLimit ? token : "";
    }

    public ChildImportPreviewGrant? Unprotect(WorkbookScreen screen, string token)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > WorkbookPackageProfile.TokenCharLimit)
            return null;

        try
        {
            var payload = Protector(screen).Unprotect(WebEncoders.Base64UrlDecode(token));
            var grant = JsonSerializer.Deserialize<ChildImportPreviewGrant>(payload);
            return grant is
            {
                ActorId.Length: > 0 and <= 256,
                TemplateId.Length: > 0 and <= 256,
                Revision.Length: > 0 and <= 256,
                Mode.Length: > 0 and <= 256,
                WorkbookDigest.Length: 32,
                StateDigest.Length: 32,
                Nonce.Length: 16
            } ? grant : null;
        }
        catch (Exception error) when (error is CryptographicException or FormatException or JsonException)
        {
            return null;
        }
    }

    private IDataProtector Protector(WorkbookScreen screen) => screen switch
    {
        WorkbookScreen.Catechists => _catechists,
        WorkbookScreen.Classrooms => _classrooms,
        _ => throw new ArgumentOutOfRangeException(nameof(screen))
    };
}
