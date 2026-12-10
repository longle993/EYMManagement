namespace EYMManagement.Api.Security;

internal sealed record CatalogAuthOptions(string Authority, string Audience)
{
    public static CatalogAuthOptions Read(IConfiguration configuration)
    {
        var authority = configuration["CatalogAuth:Authority"];
        var audience = configuration["CatalogAuth:Audience"];
        if (!Uri.TryCreate(authority, UriKind.Absolute, out var issuer) ||
            issuer.Scheme != Uri.UriSchemeHttps ||
            string.IsNullOrEmpty(issuer.Host) ||
            !string.IsNullOrEmpty(issuer.UserInfo) ||
            !string.IsNullOrEmpty(issuer.Query) ||
            !string.IsNullOrEmpty(issuer.Fragment) ||
            string.IsNullOrWhiteSpace(audience))
        {
            throw new InvalidOperationException("Configure CatalogAuth:Authority as an HTTPS issuer and set CatalogAuth:Audience.");
        }

        return new CatalogAuthOptions(authority!, audience);
    }
}
