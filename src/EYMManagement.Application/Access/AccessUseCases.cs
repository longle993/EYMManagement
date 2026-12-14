using EYMManagement.Application.Catalog;

namespace EYMManagement.Application.Access;

public sealed class AccessUseCases(IAccessAccountStore accounts, IAccessRoleStore roles)
{
    public const int SessionSeconds = 900;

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

    public Task<CreatedRole> CreateRoleAsync(string name, CancellationToken ct)
    {
        AccessRules.RequireRoleName(name);
        return roles.CreateAsync(name, ct);
    }

    public Task AssignAsync(string userId, string roleId, CancellationToken ct) =>
        roles.AssignAsync(AccessRules.RequireId(userId, "userId"), AccessRules.RequireId(roleId, "roleId"), ct);

    public Task SetGrantAsync(string roleId, string function, string action, bool enabled, CancellationToken ct) =>
        roles.SetGrantAsync(AccessRules.RequireId(roleId, "roleId"), function, action, enabled, ct);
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
