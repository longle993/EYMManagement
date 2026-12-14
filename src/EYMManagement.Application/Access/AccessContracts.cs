namespace EYMManagement.Application.Access;

public readonly record struct PermissionKey(string Function, string Action);

public sealed record RegisteredAccount(Guid Id, string Username);

public sealed record VerifiedAccount(Guid Id, string Username, string SecurityStamp);

public sealed record CreatedRole(Guid Id, string Name);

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

public interface IAccessSessionStore
{
    Task CreateAsync(byte[] tokenDigest, Guid accountId, string securityStamp, DateTime expiresAt, CancellationToken ct);
    Task<Guid?> FindCurrentAccountAsync(byte[] tokenDigest, DateTime utcNow, CancellationToken ct);
}

public interface IAccessBootstrap
{
    Task EnsureAsync(CancellationToken ct);
}
