using EYMManagement.Application.Catalog;

namespace EYMManagement.Application.Access;

public readonly record struct AccountCatechistPair(Guid AccountId, Guid CatechistId);

public interface IAccountCatechistLinkStore
{
    Task AssignAsync(AccountCatechistPair pair, CancellationToken ct);
    Task UnlinkAsync(AccountCatechistPair expectedPair, CancellationToken ct);
}

public readonly record struct PermissionKey(string Function, string Action);

public sealed record RegisteredAccount(Guid Id, string Username);

public sealed record VerifiedAccount(Guid Id, string Username, string SecurityStamp);

public sealed record CreatedRole(Guid Id, string Name);

public sealed record AccessPermissionDto(string Function, string Action);

public sealed record AccessMeResponse(
    string Username,
    bool IsAdministrator,
    IReadOnlyList<AccessPermissionDto> Permissions);

public sealed record AccessRoleSummaryDto(Guid Id, string Name);

public sealed record AccessUserSummaryDto(
    Guid Id,
    string Username,
    IReadOnlyList<AccessRoleSummaryDto> Roles,
    Guid? CatechistId);

public sealed record AccessRoleDetailDto(
    Guid Id,
    string Name,
    IReadOnlyList<AccessPermissionDto> SupportedPermissions,
    IReadOnlyList<AccessPermissionDto> GrantedPermissions);

public interface IAccessAccountStore
{
    Task<RegisteredAccount> RegisterAsync(string username, string password, CancellationToken ct);
    Task<VerifiedAccount> VerifyPasswordAsync(string username, string password, CancellationToken ct);
    Task ResetPasswordAsync(Guid userId, string password, CancellationToken ct);
    Task RetireAsync(Guid userId, CancellationToken ct);
}

public interface IAccessRoleStore
{
    Task<CreatedRole> CreateAsync(string name, CancellationToken ct);
    Task SetMembershipAsync(Guid userId, Guid roleId, bool enabled, CancellationToken ct);
    Task RetireAsync(Guid roleId, CancellationToken ct);
    Task SetGrantAsync(Guid roleId, string function, string action, bool enabled, CancellationToken ct);
}

public interface IAccessPolicyReader
{
    Task<bool> IsAdministratorAsync(Guid accountId, CancellationToken ct);
    Task<bool> HasGrantAsync(Guid accountId, string function, string action, CancellationToken ct);
    Task<bool> HasAnyGrantAsync(Guid accountId, string function, IReadOnlyCollection<string> actions, CancellationToken ct);
}

public interface IAccessReadStore
{
    Task<AccessMeResponse?> GetMeAsync(Guid accountId, CancellationToken ct);
    Task<PageFiltered<AccessUserSummaryDto>> ListUsersAsync(string? query, int page, int pageSize, CancellationToken ct);
    Task<PageFiltered<AccessRoleSummaryDto>> ListRolesAsync(string? query, int page, int pageSize, CancellationToken ct);
    Task<AccessRoleDetailDto?> GetRoleDetailAsync(Guid roleId, CancellationToken ct);
}

public interface IAccessSessionStore
{
    Task<Guid?> FindCurrentAccountAsync(byte[] tokenDigest, DateTime utcNow, CancellationToken ct);
}

public interface IAccessRenewalEpoch
{
    Guid? Current { get; }
}

public sealed record PreparedAccessToken<TResult>(byte[] AccessDigest, TResult Result);

public enum SessionRevocationOutcome
{
    Revoked,
    AlreadyEnded,
    NotFound
}

public enum TargetedSessionRevocationOutcome
{
    Confirmed,
    Unconfirmed
}

public sealed record TargetedSessionRevocationResult(
    TargetedSessionRevocationOutcome Outcome,
    bool ClearCookie);

public enum OpenRenewableOutcome
{
    Issued,
    AttemptUnavailable,
    InvalidAccount
}

public sealed record OpenRenewableResult(
    OpenRenewableOutcome Outcome,
    Guid? FamilyId,
    bool PriorFamilyRevoked);

public sealed record AttemptCloseResult(
    TargetedSessionRevocationOutcome Outcome,
    bool ClearAttemptCookie,
    Guid? IssuedFamilyIdToClear);

public interface IAccessSessionLifecycleStore
{
    Task<Guid> PrepareLoginAttemptAsync(
        byte[] secretDigest,
        DateTime issuanceExpiresAt,
        CancellationToken ct);

    Task<OpenRenewableResult> OpenRenewablePreparedAsync(
        Guid accountId,
        string securityStamp,
        DateTime accessExpiresAt,
        DateTime familyExpiresAt,
        byte[] accessDigest,
        byte[] refreshDigest,
        Guid? attemptId,
        byte[]? attemptSecretDigest,
        Guid? priorFamilyId,
        byte[]? priorRefreshDigest,
        CancellationToken ct);

    Task<bool> TryCloseUnusedAttemptOnRejectionAsync(
        Guid attemptId,
        byte[] attemptSecretDigest,
        CancellationToken ct);

    Task<AttemptCloseResult> CloseLoginAttemptAsync(
        Guid attemptId,
        byte[]? attemptSecretDigest,
        IReadOnlyList<byte[]> candidateRefreshDigests,
        CancellationToken ct);

    Task<TResult?> RotateAsync<TResult>(
        byte[] presentedRefreshDigest,
        byte[] replacementRefreshDigest,
        Func<Guid, Guid, DateTime, DateTime, int, DateTime, PreparedAccessToken<TResult>> prepareGrant,
        Guid? expectedFamilyId,
        CancellationToken ct) where TResult : class;

    Task<SessionRevocationOutcome> RevokeByRefreshDigestAsync(byte[] refreshDigest, CancellationToken ct);

    Task<TargetedSessionRevocationResult> RevokeTargetedAsync(
        Guid targetFamilyId,
        byte[]? presentedRefreshDigest,
        CancellationToken ct);

    Task<SessionRevocationOutcome> RevokeByAccessDigestAsync(byte[] verifiedAccessDigest, CancellationToken ct);
}

public interface IAccessBootstrap
{
    Task EnsureAsync(CancellationToken ct);
}
