using System.Security.Cryptography;
using System.Text;
using EYMManagement.Api.Access;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace EYMManagement.Api.Security;

internal sealed record IssuedRenewableGrant(
    LoginResponse Response,
    string RefreshToken,
    Guid FamilyId,
    DateTimeOffset FamilyExpiresAt,
    bool PriorFamilyRevoked = false);

internal sealed record PreparedLoginAttemptToken(
    Guid AttemptId,
    string AttemptSecret,
    DateTimeOffset IssuanceExpiresAt);

internal sealed record PreparedLoginIssueOutcome(
    OpenRenewableOutcome Outcome,
    IssuedRenewableGrant? Grant);

internal sealed class SessionTokenIssuer(
    AccessUseCases access,
    IAccessSessionStore sessions,
    IAccessSessionLifecycleStore lifecycle,
    TimeProvider clock,
    AccessJwtSettings jwt)
{
    public const int RenewableSessionDays = 7;
    public const int LoginAttemptMinutes = 2;
    private readonly JsonWebTokenHandler _tokens = new() { SetDefaultTimesOnTokenCreation = false };

    public async Task<PreparedLoginAttemptToken> PrepareLoginAttemptAsync(CancellationToken ct)
    {
        var issued = DateTimeOffset.FromUnixTimeSeconds(clock.GetUtcNow().ToUnixTimeSeconds());
        var expires = issued.AddMinutes(LoginAttemptMinutes);
        var (secret, digest) = CreateRefreshCredential();
        var attemptId = await lifecycle.PrepareLoginAttemptAsync(digest, expires.UtcDateTime, ct);
        return new PreparedLoginAttemptToken(attemptId, secret, expires);
    }

    public Task<VerifiedAccount> VerifyCredentialsAsync(string username, string password, CancellationToken ct) =>
        access.VerifyAsync(username, password, ct);

    public async Task<PreparedLoginIssueOutcome> IssueRenewableForVerifiedAccountAsync(
        VerifiedAccount account,
        Guid? attemptId,
        byte[]? attemptSecretDigest,
        Guid? priorFamilyId,
        byte[]? priorRefreshDigest,
        CancellationToken ct)
    {
        var issued = DateTimeOffset.FromUnixTimeSeconds(clock.GetUtcNow().ToUnixTimeSeconds());
        var accessExpires = issued.AddSeconds(AccessUseCases.SessionSeconds);
        var familyExpires = issued.AddDays(RenewableSessionDays);
        var (token, accessDigest) = CreateSignedJwt(account.Id, issued.UtcDateTime, accessExpires.UtcDateTime);
        var (refreshToken, refreshDigest) = CreateRefreshCredential();

        var result = await lifecycle.OpenRenewablePreparedAsync(
            account.Id,
            account.SecurityStamp,
            accessExpires.UtcDateTime,
            familyExpires.UtcDateTime,
            accessDigest,
            refreshDigest,
            attemptId,
            attemptSecretDigest,
            priorFamilyId,
            priorRefreshDigest,
            ct);

        if (result.Outcome != OpenRenewableOutcome.Issued || result.FamilyId is not { } familyId)
            return new PreparedLoginIssueOutcome(result.Outcome, null);

        return new PreparedLoginIssueOutcome(
            OpenRenewableOutcome.Issued,
            new IssuedRenewableGrant(
                new LoginResponse(JwtBearerDefaults.AuthenticationScheme, token, AccessUseCases.SessionSeconds),
                refreshToken,
                familyId,
                familyExpires,
                result.PriorFamilyRevoked));
    }

    public async Task<LoginResponse> LoginAsync(string username, string password, CancellationToken ct)
    {
        var account = await access.VerifyAsync(username, password, ct);
        var issued = DateTimeOffset.FromUnixTimeSeconds(clock.GetUtcNow().ToUnixTimeSeconds());
        var expires = issued.AddSeconds(AccessUseCases.SessionSeconds);
        var (token, accessDigest) = CreateSignedJwt(account.Id, issued.UtcDateTime, expires.UtcDateTime);
        await sessions.CreateAsync(
            accessDigest,
            account.Id,
            account.SecurityStamp,
            expires.UtcDateTime,
            ct);
        return new LoginResponse(JwtBearerDefaults.AuthenticationScheme, token, AccessUseCases.SessionSeconds);
    }

    public async Task<IssuedRenewableGrant> LoginRenewableAsync(string username, string password, CancellationToken ct)
    {
        var account = await access.VerifyAsync(username, password, ct);
        var issued = DateTimeOffset.FromUnixTimeSeconds(clock.GetUtcNow().ToUnixTimeSeconds());
        var accessExpires = issued.AddSeconds(AccessUseCases.SessionSeconds);
        var familyExpires = issued.AddDays(RenewableSessionDays);
        var (token, accessDigest) = CreateSignedJwt(account.Id, issued.UtcDateTime, accessExpires.UtcDateTime);
        var (refreshToken, refreshDigest) = CreateRefreshCredential();

        var familyId = await lifecycle.OpenRenewableAsync(
            account.Id,
            account.SecurityStamp,
            accessExpires.UtcDateTime,
            familyExpires.UtcDateTime,
            accessDigest,
            refreshDigest,
            ct);

        return new IssuedRenewableGrant(
            new LoginResponse(JwtBearerDefaults.AuthenticationScheme, token, AccessUseCases.SessionSeconds),
            refreshToken,
            familyId,
            familyExpires);
    }

    public Task<IssuedRenewableGrant?> RefreshAsync(
        byte[] presentedRefreshDigest,
        Guid? expectedFamilyId,
        CancellationToken ct)
    {
        var (replacementToken, replacementDigest) = CreateRefreshCredential();
        return lifecycle.RotateAsync(
            presentedRefreshDigest,
            replacementDigest,
            (accountId, familyId, issuedUtc, accessExpiresUtc, ttlSeconds, familyExpiresUtc) =>
            {
                var (token, accessDigest) = CreateSignedJwt(accountId, issuedUtc, accessExpiresUtc);
                return new PreparedAccessToken<IssuedRenewableGrant>(
                    accessDigest,
                    new IssuedRenewableGrant(
                        new LoginResponse(JwtBearerDefaults.AuthenticationScheme, token, ttlSeconds),
                        replacementToken,
                        familyId,
                        new DateTimeOffset(familyExpiresUtc, TimeSpan.Zero)));
            },
            expectedFamilyId,
            ct);
    }

    private (string Token, byte[] Digest) CreateSignedJwt(Guid accountId, DateTime issuedUtc, DateTime expiresUtc)
    {
        var jti = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(16));
        var token = _tokens.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = jwt.Issuer,
            Audience = jwt.Audience,
            IssuedAt = issuedUtc,
            NotBefore = issuedUtc,
            Expires = expiresUtc,
            TokenType = "JWT",
            Claims = new Dictionary<string, object>
            {
                ["sub"] = accountId.ToString("D"),
                ["jti"] = jti
            },
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(jwt.SigningKey), SecurityAlgorithms.HmacSha256)
        });
        return (token, SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }

    private static (string Value, byte[] Digest) CreateRefreshCredential()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return (WebEncoders.Base64UrlEncode(bytes), SHA256.HashData(bytes));
    }
}
