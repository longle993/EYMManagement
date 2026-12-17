namespace EYMManagement.Application.Catalog;

public sealed record ChildImportPreviewGrant(
    string ActorId,
    string TemplateId,
    string Revision,
    string Mode,
    byte[] WorkbookDigest,
    byte[] StateDigest,
    DateTimeOffset ExpiresAtUtc,
    byte[] Nonce);

public interface IChildImportPreviewProtector
{
    string Protect(ChildImportPreviewGrant grant);
    ChildImportPreviewGrant? Unprotect(string token);
}
