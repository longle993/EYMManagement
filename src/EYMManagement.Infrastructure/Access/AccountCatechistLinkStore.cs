using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Access;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccountCatechistLinkStore(
    CatalogDbContext db,
    IUnitOfWork unitOfWork,
    ICurrentActor actor,
    IAccessPolicyReader policy) : IAccountCatechistLinkStore, ICatechistAccountLinkReader
{
    public async Task AssignAsync(AccountCatechistPair pair, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        await RequireAdministratorAsync(ct);

        var status = await db.Set<AccessUser>().AsNoTracking()
            .Where(account => account.Id == pair.AccountId)
            .Select(account => (AccessStatus?)account.Status)
            .SingleOrDefaultAsync(ct);
        if (status is null || !await db.Set<Catechist>().AnyAsync(row => row.Id == pair.CatechistId, ct))
            throw new CatalogException("resource_not_found");

        var currentCatechistId = await db.Set<AccountCatechistLink>()
            .Where(link => link.AccountId == pair.AccountId)
            .Select(link => (Guid?)link.CatechistId)
            .SingleOrDefaultAsync(ct);
        if (currentCatechistId == pair.CatechistId)
            return;
        if (currentCatechistId is not null || await IsLinkedAsync(pair.CatechistId, ct))
            throw new CatalogException("account_catechist_link_conflict");
        if (status != AccessStatus.Active)
            throw new CatalogException("account_inactive");

        db.Add(new AccountCatechistLink(pair.AccountId, pair.CatechistId));
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }

    public async Task UnlinkAsync(AccountCatechistPair expectedPair, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        await RequireAdministratorAsync(ct);

        if (!await db.Set<AccessUser>().AnyAsync(account => account.Id == expectedPair.AccountId, ct))
            throw new CatalogException("resource_not_found");

        var link = await db.Set<AccountCatechistLink>()
            .SingleOrDefaultAsync(row => row.AccountId == expectedPair.AccountId, ct);
        if (link is null)
            return;
        if (link.CatechistId != expectedPair.CatechistId)
            throw new CatalogException("account_catechist_link_conflict");

        db.Add(new AccountCatechistUnlinkAudit(link.AccountId, link.CatechistId));
        db.Remove(link);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }

    public Task<bool> IsLinkedAsync(Guid catechistId, CancellationToken ct) =>
        db.Set<AccountCatechistLink>().AnyAsync(link => link.CatechistId == catechistId, ct);

    private async Task RequireAdministratorAsync(CancellationToken ct)
    {
        if (!await policy.IsAdministratorAsync(Guid.Parse(actor.Id), ct))
            throw new CatalogException("forbidden");
    }
}
