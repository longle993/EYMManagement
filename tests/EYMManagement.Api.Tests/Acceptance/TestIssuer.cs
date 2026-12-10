using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.IdentityModel.Tokens;

namespace EYMManagement.Api.Tests.Acceptance;

internal sealed class TestIssuer : IDisposable
{
    public const string Authority = "https://issuer.eymmanagement.test/";
    public const string Audience = "https://api.eymmanagement.test";

    private readonly RSA _key = RSA.Create(2048);
    private readonly string _keyId = Guid.NewGuid().ToString("N");
    private readonly object _signingLock = new();

    public string Token(
        string subject = "admin",
        bool administrator = true,
        bool catalog = true,
        string? issuer = null,
        string? audience = null,
        DateTimeOffset? issuedAt = null,
        DateTimeOffset? expiresAt = null,
        string tokenType = "at+jwt",
        bool omitSubject = false,
        bool duplicateSubject = false,
        string signingAlgorithm = "RS256",
        bool omitIssuedAt = false,
        bool omitExpiration = false,
        string? role = null,
        string? permission = null)
    {
        var iat = issuedAt ?? DateTimeOffset.UtcNow.AddSeconds(-1);
        var expiry = expiresAt ?? iat.AddMinutes(4);
        var claims = new Dictionary<string, object>
        {
            ["iss"] = issuer ?? Authority,
            ["aud"] = audience ?? Audience,
            ["jti"] = Guid.NewGuid().ToString("N"),
            ["client_id"] = "test-client"
        };
        if (!omitIssuedAt)
            claims["iat"] = iat.ToUnixTimeSeconds();
        if (!omitExpiration)
            claims["exp"] = expiry.ToUnixTimeSeconds();
        if (!omitSubject)
            claims["sub"] = duplicateSubject ? new[] { subject, "another-subject" } : subject;
        if (administrator || role is not null)
            claims["https://eymmanagement.example/roles"] = new[] { role ?? "Administrator" };
        if (catalog || permission is not null)
            claims["permissions"] = new[] { permission ?? "catalog:manage" };

        var header = JsonSerializer.SerializeToUtf8Bytes(new { alg = signingAlgorithm, typ = tokenType, kid = _keyId });
        var payload = JsonSerializer.SerializeToUtf8Bytes(claims);
        var input = Base64UrlEncoder.Encode(header) + "." + Base64UrlEncoder.Encode(payload);
        var digest = signingAlgorithm switch
        {
            "RS256" => HashAlgorithmName.SHA256,
            "RS384" => HashAlgorithmName.SHA384,
            _ => throw new ArgumentOutOfRangeException(nameof(signingAlgorithm))
        };
        byte[] signature;
        lock (_signingLock)
            signature = _key.SignData(Encoding.ASCII.GetBytes(input), digest, RSASignaturePadding.Pkcs1);
        return input + "." + Base64UrlEncoder.Encode(signature);
    }

    public HttpMessageHandler CreateBackchannel(bool exposeSigningKeys)
    {
        RSAParameters publicKey;
        lock (_signingLock)
            publicKey = _key.ExportParameters(includePrivateParameters: false);
        var jwk = new
        {
            kid = _keyId,
            kty = "RSA",
            use = "sig",
            alg = "RS256",
            e = Base64UrlEncoder.Encode(publicKey.Exponent!),
            n = Base64UrlEncoder.Encode(publicKey.Modulus!)
        };
        return new Backchannel(new { keys = exposeSigningKeys ? new[] { jwk } : [] });
    }

    public void Dispose() => _key.Dispose();

    private sealed class Backchannel(object keySet) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var response = request.RequestUri?.AbsoluteUri switch
            {
                Authority + ".well-known/openid-configuration" => Json(new
                {
                    issuer = Authority,
                    jwks_uri = Authority + ".well-known/jwks.json"
                }),
                Authority + ".well-known/jwks.json" => Json(keySet),
                _ => new HttpResponseMessage(HttpStatusCode.NotFound)
            };
            return Task.FromResult(response);
        }

        private static HttpResponseMessage Json(object body) => new(HttpStatusCode.OK)
        {
            Content = JsonContent.Create(body)
        };
    }
}
