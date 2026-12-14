using EYMManagement.Application.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessSessionStore(CatalogDbContext db, AccessAuditContext audit, TimeProvider clock) : IAccessSessionStore
{
    public Task CreateAsync(byte[] tokenDigest, Guid accountId, string securityStamp, DateTime expiresAt, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            using var operation = audit.Push(AccessAuditContext.Login);
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var now = clock.GetUtcNow().UtcDateTime;
            await db.Set<AccessSession>()
                .Where(session => session.UserId == accountId && session.ExpiresAt <= now)
                .ExecuteDeleteAsync(ct);
            db.Set<AccessSession>().Add(new AccessSession
            {
                Digest = tokenDigest,
                UserId = accountId,
                AccountStamp = securityStamp,
                ExpiresAt = expiresAt,
                Status = Domain.Access.AccessStatus.Active
            });
            var saved = await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return saved;
        }, ct);

    public async Task<Guid?> FindCurrentAccountAsync(byte[] tokenDigest, DateTime utcNow, CancellationToken ct)
    {
        var accountId = await (
            from session in db.Set<AccessSession>().AsNoTracking()
            join user in db.Set<AccessUser>().AsNoTracking() on session.UserId equals user.Id
            where session.Digest == tokenDigest &&
                session.ExpiresAt > utcNow &&
                session.Status == Domain.Access.AccessStatus.Active &&
                user.Status == Domain.Access.AccessStatus.Active &&
                session.AccountStamp == user.SecurityStamp
            select (Guid?)user.Id).SingleOrDefaultAsync(ct);
        return accountId;
    }
}
