using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.WebUtilities;

namespace EYMManagement.Api.Tests.Acceptance;

internal sealed class TestIssuer : IDisposable
{
    private readonly RSA _key = RSA.Create(2048);

    internal string Token()
    {
        var now = DateTimeOffset.UtcNow.AddSeconds(-1);
        var header = JsonSerializer.SerializeToUtf8Bytes(new { alg = "RS256", typ = "at+jwt", kid = "retired-fixture-key" });
        var payload = JsonSerializer.SerializeToUtf8Bytes(new Dictionary<string, object>
        {
            ["iss"] = "https://issuer.eymmanagement.test/",
            ["aud"] = "https://api.eymmanagement.test",
            ["sub"] = "retired-fixture-account",
            ["iat"] = now.ToUnixTimeSeconds(),
            ["exp"] = now.AddMinutes(4).ToUnixTimeSeconds(),
            ["https://eymmanagement.example/roles"] = new[] { "Administrator" },
            ["permissions"] = new[] { "catalog:manage" }
        });
        var input = WebEncoders.Base64UrlEncode(header) + "." + WebEncoders.Base64UrlEncode(payload);
        var signature = _key.SignData(Encoding.ASCII.GetBytes(input), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        return input + "." + WebEncoders.Base64UrlEncode(signature);
    }

    public void Dispose() => _key.Dispose();
}
