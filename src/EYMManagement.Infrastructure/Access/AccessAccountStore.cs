using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessAccountStore(
    IUnitOfWork unitOfWork,
    UserManager<AccessUser> users,
    SignInManager<AccessUser> signIn,
    IPasswordHasher<AccessUser> hasher,
    AccessAuditContext audit,
    CatalogDbContext db,
    AccessPolicyReader policy,
    ICurrentActor actor) : IAccessAccountStore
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
            Status = AccessStatus.Active,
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
            if (user is null || user.Status != AccessStatus.Active || await users.IsLockedOutAsync(user))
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

    public async Task ResetPasswordAsync(Guid userId, string password, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        await policy.RequireAdministratorAsync(actor, ct);
        var user = await FindLockedAccountAsync(userId, ct);
        if (user.Status != AccessStatus.Active)
            throw new CatalogException("account_inactive");

        var token = await users.GeneratePasswordResetTokenAsync(user);
        user.AccessFailedCount = 0;
        user.LockoutEnd = null;
        var result = await users.ResetPasswordAsync(user, token, password);
        if (!result.Succeeded)
            throw new CatalogException(result.Errors.Any(error => error.Code == "ConcurrencyFailure")
                ? "storage_busy"
                : "validation_failed");

        await transaction.CommitAsync(ct);
    }

    public async Task RetireAsync(Guid userId, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        await policy.RequireAdministratorAsync(actor, ct);
        var user = await FindLockedAccountAsync(userId, ct);
        if (user.Status == AccessStatus.Inactive)
            return;

        if (await policy.IsAdministratorAsync(userId, ct))
            await policy.RequireAnotherAdministratorAsync(userId, ct);

        user.Status = AccessStatus.Inactive;
        if (!(await users.UpdateAsync(user)).Succeeded)
            throw new CatalogException("storage_busy");

        await transaction.CommitAsync(ct);
    }

    private async Task<AccessUser> FindLockedAccountAsync(Guid userId, CancellationToken ct) =>
        await SqlServerUnitOfWork.MapAsync(() => db.Set<AccessUser>()
            .FromSqlInterpolated($"SELECT * FROM [AccessUser] WITH (UPDLOCK, ROWLOCK, HOLDLOCK) WHERE [Id] = {userId}")
            .SingleOrDefaultAsync(ct), ct) ?? throw new CatalogException("resource_not_found");
}
