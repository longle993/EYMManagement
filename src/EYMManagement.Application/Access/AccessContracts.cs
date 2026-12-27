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
}

public interface IAccessRoleStore
{
    Task<CreatedRole> CreateAsync(string name, CancellationToken ct);
    Task AssignAsync(Guid userId, Guid roleId, CancellationToken ct);
    Task SetGrantAsync(Guid roleId, string function, string action, bool enabled, CancellationToken ct);
}

public interface IAccessPolicyReader
{
    Task<bool> IsAdministratorAsync(Guid accountId, CancellationToken ct);
    Task<bool> HasGrantAsync(Guid accountId, string function, string action, CancellationToken ct);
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
    Task CreateAsync(byte[] tokenDigest, Guid accountId, string securityStamp, DateTime expiresAt, CancellationToken ct);
    Task<Guid?> FindCurrentAccountAsync(byte[] tokenDigest, DateTime utcNow, CancellationToken ct);
}

public interface IAccessBootstrap
{
    Task EnsureAsync(CancellationToken ct);
}
