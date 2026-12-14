using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Identity;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessAccountStore(
    IUnitOfWork unitOfWork,
    UserManager<AccessUser> users,
    SignInManager<AccessUser> signIn,
    IPasswordHasher<AccessUser> hasher,
    AccessAuditContext audit) : IAccessAccountStore
{
    private static readonly string DummyHash = new PasswordHasher<AccessUser>().HashPassword(new AccessUser(), new string('a', 15));

    public async Task<RegisteredAccount> RegisterAsync(string username, string password, CancellationToken ct)
    {
        await using var tx = await unitOfWork.BeginWriteAsync(ct);
        if (await users.FindByNameAsync(username) is not null)
            throw new CatalogException("duplicate_username");

        var user = new AccessUser
        {
            Id = Guid.NewGuid(),
            UserName = username,
            Status = Domain.Access.AccessStatus.Active,
            LockoutEnabled = true
        };
        var result = await users.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            throw new CatalogException(result.Errors.Any(error => error.Code == "DuplicateUserName")
                ? "duplicate_username"
                : "validation_failed");
        }

        await tx.CommitAsync(ct);
        return new RegisteredAccount(user.Id, user.UserName ?? username);
    }

    public async Task<VerifiedAccount> VerifyPasswordAsync(string username, string password, CancellationToken ct)
    {
        using (audit.Push(AccessAuditContext.Login))
        {
            var user = await users.FindByNameAsync(username);
            if (user is null || user.Status != Domain.Access.AccessStatus.Active || await users.IsLockedOutAsync(user))
            {
                hasher.VerifyHashedPassword(new AccessUser(), DummyHash, password);
                throw new CatalogException("invalid_credentials");
            }

            var result = await signIn.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true);
            if (!result.Succeeded || string.IsNullOrEmpty(user.SecurityStamp) || string.IsNullOrEmpty(user.UserName))
                throw new CatalogException("invalid_credentials");

            return new VerifiedAccount(user.Id, user.UserName, user.SecurityStamp);
        }
    }
}
