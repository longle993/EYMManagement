using System.Text;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.WebUtilities;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportPreviewProtector(IDataProtectionProvider provider) : IChildImportPreviewProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("EYMManagement.Children.Import.Preview.v1");

    public string Protect(ChildImportPreviewGrant grant)
    {
        using var buffer = new MemoryStream();
        using var writer = new BinaryWriter(buffer, Encoding.UTF8, leaveOpen: true);
        writer.Write((byte)1);
        Write(writer, grant.ActorId);
        Write(writer, "children");
        Write(writer, "import");
        Write(writer, grant.TemplateId);
        Write(writer, grant.Revision);
        Write(writer, grant.Mode);
        writer.Write(grant.WorkbookDigest);
        writer.Write(grant.StateDigest);
        writer.Write(grant.ExpiresAtUtc.UtcDateTime.Ticks);
        writer.Write(grant.Nonce);
        writer.Flush();
        var encoded = WebEncoders.Base64UrlEncode(_protector.Protect(buffer.ToArray()));
        return encoded.Length <= WorkbookPackageProfile.TokenCharLimit ? encoded : "";
    }

    public ChildImportPreviewGrant? Unprotect(string token)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > WorkbookPackageProfile.TokenCharLimit)
            return null;
        try
        {
            var payload = _protector.Unprotect(WebEncoders.Base64UrlDecode(token));
            using var reader = new BinaryReader(new MemoryStream(payload), Encoding.UTF8);
            if (reader.ReadByte() != 1)
                return null;
            var actor = Read(reader);
            if (Read(reader) != "children" || Read(reader) != "import")
                return null;
            var template = Read(reader);
            var revision = Read(reader);
            var mode = Read(reader);
            var workbook = reader.ReadBytes(32);
            var state = reader.ReadBytes(32);
            var expires = new DateTimeOffset(reader.ReadInt64(), TimeSpan.Zero);
            var nonce = reader.ReadBytes(16);
            if (workbook.Length != 32 || state.Length != 32 || nonce.Length != 16 || reader.BaseStream.Position != reader.BaseStream.Length)
                return null;
            return new ChildImportPreviewGrant(actor, template, revision, mode, workbook, state, expires, nonce);
        }
        catch (Exception)
        {
            return null;
        }
    }

    private static void Write(BinaryWriter writer, string value)
    {
        var bytes = Encoding.UTF8.GetBytes(value);
        writer.Write(bytes.Length);
        writer.Write(bytes);
    }

    private static string Read(BinaryReader reader)
    {
        var length = reader.ReadInt32();
        if (length is < 0 or > 256)
            throw new InvalidDataException();
        return Encoding.UTF8.GetString(reader.ReadBytes(length));
    }
}
