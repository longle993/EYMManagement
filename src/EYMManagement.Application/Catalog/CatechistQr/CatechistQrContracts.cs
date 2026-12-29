using System.Security.Cryptography;

namespace EYMManagement.Application.Catalog;

public sealed class QrToken
{
    public const string Prefix = "eym-qr-v1.";
    public const int SecretByteLength = 32;
    public const int EncodedSecretLength = 43;
    public const int TotalLength = 53;

    private QrToken(byte[] digest) => Digest = digest;

    public byte[] Digest { get; }

    public static bool TryParse(string? raw, out QrToken? token)
    {
        token = null;
        if (raw is null || raw.Length != TotalLength || !raw.StartsWith(Prefix, StringComparison.Ordinal))
            return false;

        var payload = raw.AsSpan(Prefix.Length);
        byte[] secret;
        try
        {
            secret = DecodeBase64Url(payload);
        }
        catch (FormatException)
        {
            return false;
        }

        if (secret.Length != SecretByteLength)
            return false;

        if (!string.Equals(EncodeBase64Url(secret), payload.ToString(), StringComparison.Ordinal))
            return false;

        token = new QrToken(SHA256.HashData(secret));
        return true;
    }

    public static string Format(ReadOnlySpan<byte> secret)
    {
        if (secret.Length != SecretByteLength)
            throw new ArgumentException("QR secret must be 32 bytes.", nameof(secret));

        return Prefix + EncodeBase64Url(secret);
    }

    public override string ToString() => "[redacted-qr-token]";

    private static string EncodeBase64Url(ReadOnlySpan<byte> bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] DecodeBase64Url(ReadOnlySpan<char> input)
    {
        var paddedLength = input.Length + ((4 - (input.Length % 4)) % 4);
        var chars = new char[paddedLength];
        for (var i = 0; i < input.Length; i++)
        {
            var c = input[i];
            if (c is '+' or '/' or '=')
                throw new FormatException("Non-canonical base64url character.");
            chars[i] = c switch
            {
                '-' => '+',
                '_' => '/',
                _ => c
            };
        }

        for (var i = input.Length; i < paddedLength; i++)
            chars[i] = '=';

        return Convert.FromBase64CharArray(chars, 0, chars.Length);
    }
}

public sealed record CatechistQrRosterItem(Guid CatechistId, string DisplayName, bool Issued);

public sealed record CatechistQrIssueResult(Guid CatechistId, string Outcome, string? Reason);

public sealed record CatechistQrIssueResponse(IReadOnlyList<CatechistQrIssueResult> Results);

public sealed record CatechistQrExportSkip(Guid CatechistId, string? DisplayName, string Reason);

public sealed record CatechistQrExportPdfResult(byte[]? PdfBytes, IReadOnlyList<CatechistQrExportSkip> Skipped);

public sealed record CatechistQrExportResponse(string? PdfBase64, IReadOnlyList<CatechistQrExportSkip> Skipped);

public sealed record CatechistSelfQrResponse(string State);

public interface ICatechistQrStore
{
    Task<PageFiltered<CatechistQrRosterItem>> ListRosterAsync(
        string? query, string? status, CatalogPage page, CancellationToken ct);
    Task<CatechistQrIssueResponse> IssueMissingAsync(IReadOnlyList<Guid> catechistIds, CancellationToken ct);
    Task ReissueAsync(Guid catechistId, CancellationToken ct);
    Task<byte[]> RenderCatechistPngAsync(Guid catechistId, CancellationToken ct);
    Task<CatechistQrExportPdfResult> ExportGroupAsync(IReadOnlyList<Guid> catechistIds, CancellationToken ct);
    Task<CatechistSelfQrResponse> ReadMineAsync(Guid accountId, CancellationToken ct);
    Task<byte[]> RenderMinePngAsync(Guid accountId, CancellationToken ct);
}

internal static class CatechistQrValidation
{
    public const int MaxQueryLength = 100;
    public const int MaxBatchSize = 100;

    public static bool HasValidSelection(IReadOnlyList<Guid>? ids)
    {
        if (ids is null || ids.Count is < 1 or > MaxBatchSize)
            return false;

        var seen = new HashSet<Guid>(ids.Count);
        foreach (var id in ids)
        {
            if (id == Guid.Empty || !seen.Add(id))
                return false;
        }

        return true;
    }

    public static bool IsValidRosterStatus(string? status) =>
        string.IsNullOrWhiteSpace(status) ||
        string.Equals(status, "issued", StringComparison.Ordinal) ||
        string.Equals(status, "unissued", StringComparison.Ordinal);
}
