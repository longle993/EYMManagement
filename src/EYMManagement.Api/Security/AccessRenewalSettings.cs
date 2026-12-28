using System.Diagnostics.CodeAnalysis;
using EYMManagement.Application.Access;

namespace EYMManagement.Api.Security;

internal sealed class AccessRenewalSettings : IAccessRenewalEpoch
{
    private AccessRenewalSettings(string? publicOrigin, Guid? epoch)
    {
        PublicOrigin = publicOrigin;
        Current = epoch;
    }

    public bool Enabled => Current.HasValue;

    public string? PublicOrigin { get; }

    public Guid? Current { get; }

    public static AccessRenewalSettings Create(IConfiguration configuration)
    {
        var originText = configuration["AccessRenewal:PublicOrigin"];
        var epochText = configuration["AccessRenewal:Epoch"];
        if (originText is null && epochText is null)
            return new AccessRenewalSettings(null, null);

        if (!TryValidateOrigin(originText, out var origin) || !TryValidateEpoch(epochText, out var epoch))
            throw new InvalidOperationException("Access renewal configuration is invalid.");

        return new AccessRenewalSettings(origin, epoch);
    }

    private static bool TryValidateOrigin([NotNullWhen(true)] string? value, [NotNullWhen(true)] out string? origin)
    {
        origin = null;
        if (string.IsNullOrWhiteSpace(value) || !string.Equals(value, value.Trim(), StringComparison.Ordinal))
            return false;

        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri))
            return false;

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.Ordinal) ||
            uri.HostNameType == UriHostNameType.Unknown ||
            string.IsNullOrEmpty(uri.Host) ||
            !string.IsNullOrEmpty(uri.UserInfo) ||
            !string.IsNullOrEmpty(uri.Query) ||
            !string.IsNullOrEmpty(uri.Fragment) ||
            !string.Equals(uri.AbsolutePath, "/", StringComparison.Ordinal))
            return false;

        var canonical = uri.GetLeftPart(UriPartial.Authority);
        if (!string.Equals(canonical, value, StringComparison.Ordinal))
            return false;

        origin = canonical;
        return true;
    }

    private static bool TryValidateEpoch([NotNullWhen(true)] string? value, out Guid epoch)
    {
        epoch = default;
        if (string.IsNullOrWhiteSpace(value) || !string.Equals(value, value.Trim(), StringComparison.Ordinal))
            return false;

        return Guid.TryParse(value, out epoch) && epoch != Guid.Empty;
    }
}
