using EYMManagement.Application.Catalog;

namespace EYMManagement.Application.Access;

public sealed class AccessUseCases(
    IAccessAccountStore accounts,
    IAccessRoleStore roles,
    IAccessReadStore reads,
    IAccountCatechistLinkStore links)
{
    public const int SessionSeconds = 900;
    private const int DefaultPage = 1;
    private const int DefaultPageSize = 25;
    private const int MaxPageSize = 100;
    private const int MaxSearchLength = 64;

    public Task<RegisteredAccount> RegisterAsync(string username, string password, CancellationToken ct)
    {
        AccessRules.RequireUsername(username);
        AccessRules.RequirePassword(password);
        return accounts.RegisterAsync(username, password, ct);
    }

    public Task<VerifiedAccount> VerifyAsync(string username, string password, CancellationToken ct)
    {
        AccessRules.RequireUsername(username);
        AccessRules.RequirePassword(password);
        return accounts.VerifyPasswordAsync(username, password, ct);
    }

    public Task ResetPasswordAsync(string userId, string password, CancellationToken ct)
    {
        var id = AccessRules.RequireId(userId, "userId");
        AccessRules.RequirePassword(password);
        return accounts.ResetPasswordAsync(id, password, ct);
    }

    public Task RetireAccountAsync(string userId, CancellationToken ct) =>
        accounts.RetireAsync(AccessRules.RequireId(userId, "userId"), ct);

    public Task<CreatedRole> CreateRoleAsync(string name, CancellationToken ct)
    {
        AccessRules.RequireRoleName(name);
        return roles.CreateAsync(name, ct);
    }

    public Task RetireRoleAsync(string roleId, CancellationToken ct) =>
        roles.RetireAsync(AccessRules.RequireId(roleId, "roleId"), ct);

    public Task SetMembershipAsync(string userId, string roleId, bool enabled, CancellationToken ct) =>
        roles.SetMembershipAsync(AccessRules.RequireId(userId, "userId"), AccessRules.RequireId(roleId, "roleId"),
            enabled, ct);

    public Task AssignCatechistAsync(string userId, string catechistId, CancellationToken ct) =>
        links.AssignAsync(ParseCatechistPair(userId, catechistId), ct);

    public Task UnlinkCatechistAsync(string userId, string catechistId, CancellationToken ct) =>
        links.UnlinkAsync(ParseCatechistPair(userId, catechistId), ct);

    private static AccountCatechistPair ParseCatechistPair(string userId, string catechistId) =>
        new(AccessRules.RequireId(userId, "userId"), AccessRules.RequireId(catechistId, "catechistId"));

    public Task SetGrantAsync(string roleId, string function, string action, bool enabled, CancellationToken ct) =>
        roles.SetGrantAsync(AccessRules.RequireId(roleId, "roleId"), function, action, enabled, ct);

    public async Task<AccessMeResponse> GetMeAsync(Guid accountId, CancellationToken ct) =>
        await reads.GetMeAsync(accountId, ct)
        ?? throw new CatalogException("unauthenticated");

    public Task<PageFiltered<AccessUserSummaryDto>> ListUsersAsync(
        string? query, int? page, int? pageSize, CancellationToken ct)
    {
        var (resolvedQuery, resolvedPage, resolvedPageSize) = ValidateListArgs(query, page, pageSize);
        return reads.ListUsersAsync(resolvedQuery, resolvedPage, resolvedPageSize, ct);
    }

    public Task<PageFiltered<AccessRoleSummaryDto>> ListRolesAsync(
        string? query, int? page, int? pageSize, CancellationToken ct)
    {
        var (resolvedQuery, resolvedPage, resolvedPageSize) = ValidateListArgs(query, page, pageSize);
        return reads.ListRolesAsync(resolvedQuery, resolvedPage, resolvedPageSize, ct);
    }

    public async Task<AccessRoleDetailDto> GetRoleDetailAsync(string roleId, CancellationToken ct) =>
        await reads.GetRoleDetailAsync(AccessRules.RequireId(roleId, "roleId"), ct)
        ?? throw new CatalogException("resource_not_found");

    private static (string? Query, int Page, int PageSize) ValidateListArgs(string? query, int? page, int? pageSize)
    {
        var resolvedPage = page ?? DefaultPage;
        var resolvedPageSize = pageSize ?? DefaultPageSize;
        if (resolvedPage < 1)
            throw CatalogException.Validation("page", "Page must be at least 1.");
        if (resolvedPageSize is < 1 or > MaxPageSize)
            throw CatalogException.Validation("pageSize", $"Page size must be between 1 and {MaxPageSize}.");

        var trimmed = string.IsNullOrWhiteSpace(query) ? null : query.Trim();
        if (trimmed is { Length: > MaxSearchLength })
            throw CatalogException.Validation("q", $"Search query cannot exceed {MaxSearchLength} characters.");

        return (trimmed, resolvedPage, resolvedPageSize);
    }
}

public static class AccessRules
{
    public static void RequireUsername(string username)
    {
        if (username is not { Length: >= 3 and <= 64 } || !IsAlphabet(username, allowSpace: false))
            throw CatalogException.Validation("username", "Enter a username of 3 to 64 letters, digits, dots, underscores, or hyphens.");
    }

    public static void RequireRoleName(string name)
    {
        if (name is not { Length: >= 1 and <= 64 } || name.Trim() != name || !IsAlphabet(name, allowSpace: true))
            throw CatalogException.Validation("name", "Enter a role name of 1 to 64 letters, digits, dots, underscores, hyphens, or interior spaces.");
    }

    public static void RequirePassword(string password)
    {
        if (password is not { Length: >= 15 and <= 128 })
            throw CatalogException.Validation("password", "Enter a password of 15 to 128 characters.");
    }

    public static Guid RequireId(string value, string field)
    {
        if (!Guid.TryParse(value, out var id))
            throw CatalogException.Validation(field, "Enter a valid identifier.");
        return id;
    }

    private static bool IsAlphabet(string value, bool allowSpace)
    {
        foreach (var character in value)
        {
            var allowed = character is (>= 'A' and <= 'Z') or (>= 'a' and <= 'z') or (>= '0' and <= '9') or '.' or '_' or '-';
            if (!allowed && !(allowSpace && character == ' '))
                return false;
        }

        return value.Length > 0;
    }
}
