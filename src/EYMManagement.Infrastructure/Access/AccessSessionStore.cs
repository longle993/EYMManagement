using System.Data;
using System.Security.Cryptography;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class DisabledAccessRenewalEpoch : IAccessRenewalEpoch
{
    internal static readonly DisabledAccessRenewalEpoch Instance = new();
    public Guid? Current => null;
}

internal sealed class AccessSessionStore(
    CatalogDbContext db,
    AccessAuditContext audit,
    TimeProvider clock,
    IAccessRenewalEpoch renewalEpoch)
    : IAccessSessionStore, IAccessSessionLifecycleStore
{
    private const int ExpiredFamilyCleanupBatchSize = 32;
    private const int ExpiredAttemptCleanupBatchSize = 32;

    public Task CreateAsync(byte[] tokenDigest, Guid accountId, string securityStamp, DateTime expiresAt, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            using var operation = audit.Push(AccessAuditContext.Login);
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var now = clock.GetUtcNow().UtcDateTime;
            await db.Set<AccessSession>()
                .Where(session => session.FamilyId == null && session.UserId == accountId && session.ExpiresAt <= now)
                .ExecuteDeleteAsync(ct);
            db.Set<AccessSession>().Add(new AccessSession
            {
                Digest = tokenDigest,
                UserId = accountId,
                AccountStamp = securityStamp,
                ExpiresAt = expiresAt,
                Status = AccessStatus.Active
            });
            var saved = await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return saved;
        }, ct);

    public async Task<Guid?> FindCurrentAccountAsync(byte[] tokenDigest, DateTime utcNow, CancellationToken ct)
    {
        var activeEpoch = renewalEpoch.Current;
        var accountId = await (
            from session in db.Set<AccessSession>().AsNoTracking()
            join user in db.Set<AccessUser>().AsNoTracking() on session.UserId equals user.Id
            join family in db.Set<AccessSessionFamily>().AsNoTracking() on session.FamilyId equals family.Id into families
            from family in families.DefaultIfEmpty()
            where session.Digest == tokenDigest &&
                session.ExpiresAt > utcNow &&
                session.Status == AccessStatus.Active &&
                user.Status == AccessStatus.Active &&
                session.AccountStamp == user.SecurityStamp &&
                (session.FamilyId == null ||
                    (family != null &&
                     activeEpoch != null &&
                     family.UserId == user.Id &&
                     family.AccountStamp == user.SecurityStamp &&
                     family.Epoch == activeEpoch.Value &&
                     family.RevokedAt == null &&
                     family.ExpiresAt > utcNow))
            select (Guid?)user.Id).SingleOrDefaultAsync(ct);
        return accountId;
    }

    public Task<Guid> PrepareLoginAttemptAsync(
        byte[] secretDigest,
        DateTime issuanceExpiresAt,
        CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (renewalEpoch.Current is not { } epoch)
                throw new InvalidOperationException("Session renewal is not enabled.");

            var now = WholeSecondsUtc(clock.GetUtcNow());
            await PruneExpiredAttemptsAsync(now, ct);

            using var operation = audit.Push(AccessAuditContext.SessionOpen);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            var attemptId = Guid.NewGuid();
            db.Set<AccessLoginAttempt>().Add(new AccessLoginAttempt
            {
                Id = attemptId,
                SecretDigest = secretDigest,
                Epoch = epoch,
                IssuanceExpiresAt = issuanceExpiresAt,
                Status = AccessLoginAttemptStatus.Pending,
                IssuedFamilyId = null,
                RetentionExpiresAt = issuanceExpiresAt
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return attemptId;
        }, ct);

    public async Task<Guid> OpenRenewableAsync(
        Guid accountId,
        string securityStamp,
        DateTime accessExpiresAt,
        DateTime familyExpiresAt,
        byte[] accessDigest,
        byte[] refreshDigest,
        CancellationToken ct)
    {
        var result = await OpenRenewablePreparedAsync(
            accountId,
            securityStamp,
            accessExpiresAt,
            familyExpiresAt,
            accessDigest,
            refreshDigest,
            attemptId: null,
            attemptSecretDigest: null,
            priorFamilyId: null,
            priorRefreshDigest: null,
            ct);
        if (result.Outcome != OpenRenewableOutcome.Issued || result.FamilyId is not { } familyId)
            throw new InvalidOperationException("Unable to open renewable session.");
        return familyId;
    }

    public Task<OpenRenewableResult> OpenRenewablePreparedAsync(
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
        CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (renewalEpoch.Current is not { } epoch)
                throw new InvalidOperationException("Session renewal is not enabled.");

            var nowForPrune = WholeSecondsUtc(clock.GetUtcNow());
            if (await db.Set<AccessSessionFamily>().AsNoTracking().AnyAsync(x => x.ExpiresAt <= nowForPrune, ct))
            {
                await PruneExpiredFamiliesAsync(nowForPrune, ct);
            }

            Guid? candidatePriorFamilyId = null;
            if (priorRefreshDigest is not null)
            {
                var foundFamilyId = await db.Set<AccessRefreshCredential>()
                    .AsNoTracking()
                    .Where(x => x.Digest == priorRefreshDigest)
                    .Select(x => (Guid?)x.FamilyId)
                    .SingleOrDefaultAsync(ct);
                if (foundFamilyId is { } matched && (priorFamilyId is null || priorFamilyId.Value == matched))
                    candidatePriorFamilyId = matched;
            }

            using var operation = audit.Push(AccessAuditContext.SessionOpen);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            // Lock order: AccessLoginAttempt BEFORE AccessSessionFamily BEFORE AccessUser.
            AccessLoginAttempt? attempt = null;
            if (attemptId is { } targetAttemptId)
            {
                if (attemptSecretDigest is null)
                {
                    await tx.RollbackAsync(ct);
                    return new OpenRenewableResult(OpenRenewableOutcome.AttemptUnavailable, null, false);
                }

                attempt = await LockAttemptAsync(targetAttemptId, ct);
                var attemptNow = WholeSecondsUtc(clock.GetUtcNow());
                if (attempt is null ||
                    attempt.Status != AccessLoginAttemptStatus.Pending ||
                    attempt.Epoch != epoch ||
                    attempt.IssuanceExpiresAt <= attemptNow ||
                    !CryptographicOperations.FixedTimeEquals(attempt.SecretDigest, attemptSecretDigest))
                {
                    await tx.RollbackAsync(ct);
                    return new OpenRenewableResult(OpenRenewableOutcome.AttemptUnavailable, null, false);
                }
            }

            AccessSessionFamily? priorFamily = null;
            if (candidatePriorFamilyId is { } targetPriorId)
            {
                priorFamily = await LockFamilyAsync(targetPriorId, ct);
            }

            // Recheck account eligibility and security stamp under HOLDLOCK (same family-before-account order as refresh).
            var user = await db.Set<AccessUser>()
                .FromSqlInterpolated($"SELECT * FROM [AccessUser] WITH (HOLDLOCK) WHERE [Id] = {accountId}")
                .AsNoTracking()
                .SingleOrDefaultAsync(ct);
            if (user is null ||
                user.Status != AccessStatus.Active ||
                !string.Equals(user.SecurityStamp, securityStamp, StringComparison.Ordinal))
            {
                await tx.RollbackAsync(ct);
                return new OpenRenewableResult(OpenRenewableOutcome.InvalidAccount, null, false);
            }

            var now = WholeSecondsUtc(clock.GetUtcNow());
            var priorFamilyRevoked = false;
            if (priorFamily is not null &&
                priorRefreshDigest is not null &&
                priorFamily.Epoch == epoch &&
                priorFamily.RevokedAt is null &&
                priorFamily.ExpiresAt > now)
            {
                var ownsPrior = await db.Set<AccessRefreshCredential>()
                    .AsNoTracking()
                    .AnyAsync(x => x.Digest == priorRefreshDigest && x.FamilyId == priorFamily.Id, ct);
                if (ownsPrior)
                {
                    priorFamily.RevokedAt = now;
                    priorFamilyRevoked = true;
                }
            }

            var familyId = Guid.NewGuid();
            db.Set<AccessSessionFamily>().Add(new AccessSessionFamily
            {
                Id = familyId,
                UserId = accountId,
                AccountStamp = securityStamp,
                Epoch = epoch,
                ExpiresAt = familyExpiresAt
            });
            db.Set<AccessRefreshCredential>().Add(new AccessRefreshCredential
            {
                Digest = refreshDigest,
                FamilyId = familyId
            });
            db.Set<AccessSession>().Add(new AccessSession
            {
                Digest = accessDigest,
                UserId = accountId,
                AccountStamp = securityStamp,
                ExpiresAt = accessExpiresAt,
                Status = AccessStatus.Active,
                FamilyId = familyId
            });

            if (attempt is not null)
            {
                attempt.Status = AccessLoginAttemptStatus.Issued;
                attempt.IssuedFamilyId = familyId;
                attempt.RetentionExpiresAt = familyExpiresAt;
            }

            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return new OpenRenewableResult(OpenRenewableOutcome.Issued, familyId, priorFamilyRevoked);
        }, ct);

    public Task<bool> TryCloseUnusedAttemptOnRejectionAsync(
        Guid attemptId,
        byte[] attemptSecretDigest,
        CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (renewalEpoch.Current is not { } activeEpoch)
                return false;

            using var operation = audit.Push(AccessAuditContext.SessionLogout);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var attempt = await LockAttemptAsync(attemptId, ct);
            var now = WholeSecondsUtc(clock.GetUtcNow());

            if (attempt is null)
            {
                await tx.RollbackAsync(ct);
                return true;
            }

            if (attempt.Status == AccessLoginAttemptStatus.Closed)
            {
                await tx.RollbackAsync(ct);
                return true;
            }

            if (attempt.Status == AccessLoginAttemptStatus.Issued)
            {
                // Duplicate rejected request after issuance must never revoke the issued family or emit a terminal receipt.
                await tx.RollbackAsync(ct);
                return false;
            }

            if (attempt.Epoch != activeEpoch || attempt.IssuanceExpiresAt <= now)
            {
                attempt.Status = AccessLoginAttemptStatus.Closed;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return true;
            }

            if (!CryptographicOperations.FixedTimeEquals(attempt.SecretDigest, attemptSecretDigest))
            {
                await tx.RollbackAsync(ct);
                return false;
            }

            attempt.Status = AccessLoginAttemptStatus.Closed;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return true;
        }, ct);

    public Task<AttemptCloseResult> CloseLoginAttemptAsync(
        Guid attemptId,
        byte[]? attemptSecretDigest,
        IReadOnlyList<byte[]> candidateRefreshDigests,
        CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (renewalEpoch.Current is not { } activeEpoch)
                return new AttemptCloseResult(TargetedSessionRevocationOutcome.Unconfirmed, false, null);

            using var operation = audit.Push(AccessAuditContext.SessionLogout);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            // Lock order: AccessLoginAttempt BEFORE AccessSessionFamily.
            var attempt = await LockAttemptAsync(attemptId, ct);
            var now = WholeSecondsUtc(clock.GetUtcNow());

            if (attempt is null)
            {
                await tx.RollbackAsync(ct);
                return new AttemptCloseResult(
                    TargetedSessionRevocationOutcome.Confirmed,
                    ClearAttemptCookie: attemptSecretDigest is not null,
                    IssuedFamilyIdToClear: null);
            }

            var hasValidAttemptSecret = attemptSecretDigest is not null &&
                CryptographicOperations.FixedTimeEquals(attempt.SecretDigest, attemptSecretDigest);

            if (attempt.Status == AccessLoginAttemptStatus.Closed)
            {
                await tx.RollbackAsync(ct);
                return new AttemptCloseResult(
                    TargetedSessionRevocationOutcome.Confirmed,
                    ClearAttemptCookie: hasValidAttemptSecret,
                    IssuedFamilyIdToClear: null);
            }

            if (attempt.Status == AccessLoginAttemptStatus.Pending)
            {
                if (attempt.Epoch != activeEpoch || attempt.IssuanceExpiresAt <= now)
                {
                    attempt.Status = AccessLoginAttemptStatus.Closed;
                    await db.SaveChangesAsync(ct);
                    await tx.CommitAsync(ct);
                    return new AttemptCloseResult(
                        TargetedSessionRevocationOutcome.Confirmed,
                        ClearAttemptCookie: hasValidAttemptSecret,
                        IssuedFamilyIdToClear: null);
                }

                if (!hasValidAttemptSecret)
                {
                    await tx.RollbackAsync(ct);
                    return new AttemptCloseResult(TargetedSessionRevocationOutcome.Unconfirmed, false, null);
                }

                attempt.Status = AccessLoginAttemptStatus.Closed;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return new AttemptCloseResult(
                    TargetedSessionRevocationOutcome.Confirmed,
                    ClearAttemptCookie: true,
                    IssuedFamilyIdToClear: null);
            }

            // Status == Issued
            var issuedFamilyId = attempt.IssuedFamilyId;
            if (issuedFamilyId is null)
            {
                attempt.Status = AccessLoginAttemptStatus.Closed;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return new AttemptCloseResult(
                    TargetedSessionRevocationOutcome.Confirmed,
                    ClearAttemptCookie: hasValidAttemptSecret,
                    IssuedFamilyIdToClear: null);
            }

            var family = await LockFamilyAsync(issuedFamilyId.Value, ct);
            var hasMatchingRefresh = false;
            if (candidateRefreshDigests.Count > 0)
            {
                foreach (var digest in candidateRefreshDigests)
                {
                    if (await db.Set<AccessRefreshCredential>()
                        .AsNoTracking()
                        .AnyAsync(x => x.Digest == digest && x.FamilyId == issuedFamilyId.Value, ct))
                    {
                        hasMatchingRefresh = true;
                        break;
                    }
                }
            }

            if (family is null || family.Epoch != activeEpoch || family.RevokedAt is not null || family.ExpiresAt <= now)
            {
                await tx.RollbackAsync(ct);
                return new AttemptCloseResult(
                    TargetedSessionRevocationOutcome.Confirmed,
                    ClearAttemptCookie: hasValidAttemptSecret,
                    IssuedFamilyIdToClear: (hasValidAttemptSecret || hasMatchingRefresh) ? issuedFamilyId.Value : null);
            }

            if (!hasValidAttemptSecret && !hasMatchingRefresh)
            {
                await tx.RollbackAsync(ct);
                return new AttemptCloseResult(TargetedSessionRevocationOutcome.Unconfirmed, false, null);
            }

            family.RevokedAt = now;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return new AttemptCloseResult(
                TargetedSessionRevocationOutcome.Confirmed,
                ClearAttemptCookie: hasValidAttemptSecret,
                IssuedFamilyIdToClear: issuedFamilyId.Value);
        }, ct);

    public Task<TResult?> RotateAsync<TResult>(
        byte[] presentedRefreshDigest,
        byte[] replacementRefreshDigest,
        Func<Guid, Guid, DateTime, DateTime, int, DateTime, PreparedAccessToken<TResult>> prepareGrant,
        Guid? expectedFamilyId,
        CancellationToken ct) where TResult : class =>
        SqlServerUnitOfWork.MapAsync<TResult?>(async () =>
        {
            if (renewalEpoch.Current is not { } activeEpoch)
                return null;

            var familyId = await db.Set<AccessRefreshCredential>()
                .AsNoTracking()
                .Where(x => x.Digest == presentedRefreshDigest)
                .Select(x => (Guid?)x.FamilyId)
                .SingleOrDefaultAsync(ct);
            if (familyId is not { } targetFamilyId)
                return null;

            if (expectedFamilyId is { } expected && expected != targetFamilyId)
                return null;

            using var operation = audit.Push(AccessAuditContext.SessionRefresh);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var family = await LockFamilyAsync(targetFamilyId, ct);
            if (family is null || (expectedFamilyId is { } lockedExpected && family.Id != lockedExpected))
            {
                await tx.RollbackAsync(ct);
                return null;
            }

            var now = WholeSecondsUtc(clock.GetUtcNow());
            var credential = await db.Set<AccessRefreshCredential>()
                .SingleOrDefaultAsync(x => x.Digest == presentedRefreshDigest && x.FamilyId == targetFamilyId, ct);
            if (credential is null || family.RevokedAt is not null || family.ExpiresAt <= now || family.Epoch != activeEpoch)
            {
                await tx.RollbackAsync(ct);
                return null;
            }

            if (credential.ConsumedAt is not null)
            {
                family.RevokedAt = now;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return null;
            }

            // Hold the account eligibility read until commit so a concurrent Identity write
            // either follows the rotation or is observed before issuing the successor.
            var user = await db.Set<AccessUser>()
                .FromSqlInterpolated($"SELECT * FROM [AccessUser] WITH (HOLDLOCK) WHERE [Id] = {family.UserId}")
                .AsNoTracking()
                .SingleOrDefaultAsync(ct);
            if (user is null || user.Status != AccessStatus.Active ||
                !string.Equals(user.SecurityStamp, family.AccountStamp, StringComparison.Ordinal))
            {
                await tx.RollbackAsync(ct);
                return null;
            }

            var remainingSeconds = (long)(family.ExpiresAt - now).TotalSeconds;
            if (remainingSeconds < 1)
            {
                await tx.RollbackAsync(ct);
                return null;
            }

            var ttlSeconds = (int)Math.Min(AccessUseCases.SessionSeconds, remainingSeconds);
            var accessExpiresAt = now.AddSeconds(ttlSeconds);
            var prepared = prepareGrant(user.Id, family.Id, now, accessExpiresAt, ttlSeconds, family.ExpiresAt);

            // Flush consumption before inserting the replacement to satisfy the filtered unique index.
            credential.ConsumedAt = now;
            await db.SaveChangesAsync(ct);

            db.Set<AccessRefreshCredential>().Add(new AccessRefreshCredential
            {
                Digest = replacementRefreshDigest,
                FamilyId = family.Id
            });
            db.Set<AccessSession>().Add(new AccessSession
            {
                Digest = prepared.AccessDigest,
                UserId = user.Id,
                AccountStamp = family.AccountStamp,
                ExpiresAt = accessExpiresAt,
                Status = AccessStatus.Active,
                FamilyId = family.Id
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return prepared.Result;
        }, ct);

    public Task<SessionRevocationOutcome> RevokeByRefreshDigestAsync(byte[] refreshDigest, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (renewalEpoch.Current is not { } activeEpoch)
                return SessionRevocationOutcome.NotFound;

            var familyId = await db.Set<AccessRefreshCredential>()
                .AsNoTracking()
                .Where(x => x.Digest == refreshDigest)
                .Select(x => (Guid?)x.FamilyId)
                .SingleOrDefaultAsync(ct);
            if (familyId is not { } targetFamilyId)
                return SessionRevocationOutcome.NotFound;

            using var operation = audit.Push(AccessAuditContext.SessionLogout);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var family = await LockFamilyAsync(targetFamilyId, ct);
            if (family is null || family.Epoch != activeEpoch)
            {
                await tx.RollbackAsync(ct);
                return SessionRevocationOutcome.NotFound;
            }

            var now = WholeSecondsUtc(clock.GetUtcNow());
            if (family.RevokedAt is not null || family.ExpiresAt <= now)
            {
                await tx.RollbackAsync(ct);
                return SessionRevocationOutcome.AlreadyEnded;
            }

            family.RevokedAt = now;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return SessionRevocationOutcome.Revoked;
        }, ct);

    public Task<TargetedSessionRevocationResult> RevokeTargetedAsync(
        Guid targetFamilyId,
        byte[]? presentedRefreshDigest,
        CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            if (renewalEpoch.Current is not { } activeEpoch)
                return new TargetedSessionRevocationResult(TargetedSessionRevocationOutcome.Unconfirmed, ClearCookie: false);

            using var operation = audit.Push(AccessAuditContext.SessionLogout);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var family = await LockFamilyAsync(targetFamilyId, ct);
            var now = WholeSecondsUtc(clock.GetUtcNow());

            if (family is null || family.Epoch != activeEpoch || family.RevokedAt is not null || family.ExpiresAt <= now)
            {
                var clearCookie = family is not null && presentedRefreshDigest is not null &&
                    await db.Set<AccessRefreshCredential>()
                        .AsNoTracking()
                        .AnyAsync(x => x.Digest == presentedRefreshDigest && x.FamilyId == targetFamilyId, ct);
                await tx.RollbackAsync(ct);
                return new TargetedSessionRevocationResult(TargetedSessionRevocationOutcome.Confirmed, clearCookie);
            }

            if (presentedRefreshDigest is null)
            {
                await tx.RollbackAsync(ct);
                return new TargetedSessionRevocationResult(TargetedSessionRevocationOutcome.Unconfirmed, ClearCookie: false);
            }

            var matchesTarget = await db.Set<AccessRefreshCredential>()
                .AsNoTracking()
                .AnyAsync(x => x.Digest == presentedRefreshDigest && x.FamilyId == targetFamilyId, ct);
            if (!matchesTarget)
            {
                await tx.RollbackAsync(ct);
                return new TargetedSessionRevocationResult(TargetedSessionRevocationOutcome.Unconfirmed, ClearCookie: false);
            }

            family.RevokedAt = now;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return new TargetedSessionRevocationResult(TargetedSessionRevocationOutcome.Confirmed, ClearCookie: true);
        }, ct);

    public Task<SessionRevocationOutcome> RevokeByAccessDigestAsync(byte[] verifiedAccessDigest, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            using var operation = audit.Push(AccessAuditContext.SessionLogout);
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var session = await db.Set<AccessSession>()
                .SingleOrDefaultAsync(x => x.Digest == verifiedAccessDigest, ct);
            if (session is null)
            {
                await tx.RollbackAsync(ct);
                return SessionRevocationOutcome.NotFound;
            }

            if (session.FamilyId is { } targetFamilyId)
            {
                var family = await LockFamilyAsync(targetFamilyId, ct);
                if (family is null)
                {
                    await tx.RollbackAsync(ct);
                    return SessionRevocationOutcome.NotFound;
                }

                var now = WholeSecondsUtc(clock.GetUtcNow());
                if (family.RevokedAt is not null || family.ExpiresAt <= now)
                {
                    await tx.RollbackAsync(ct);
                    return SessionRevocationOutcome.AlreadyEnded;
                }

                family.RevokedAt = now;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return SessionRevocationOutcome.Revoked;
            }

            if (session.Status != AccessStatus.Active)
            {
                await tx.RollbackAsync(ct);
                return SessionRevocationOutcome.AlreadyEnded;
            }

            session.Status = AccessStatus.Inactive;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return SessionRevocationOutcome.Revoked;
        }, ct);

    private Task<AccessLoginAttempt?> LockAttemptAsync(Guid attemptId, CancellationToken ct) =>
        db.Set<AccessLoginAttempt>()
            .FromSqlInterpolated($"SELECT * FROM [AccessLoginAttempt] WITH (UPDLOCK, ROWLOCK, HOLDLOCK) WHERE [Id] = {attemptId}")
            .SingleOrDefaultAsync(ct);

    private Task<AccessSessionFamily?> LockFamilyAsync(Guid familyId, CancellationToken ct) =>
        db.Set<AccessSessionFamily>()
            .FromSqlInterpolated($"SELECT * FROM [AccessSessionFamily] WITH (UPDLOCK, ROWLOCK, HOLDLOCK) WHERE [Id] = {familyId}")
            .SingleOrDefaultAsync(ct);

    private async Task PruneExpiredAttemptsAsync(DateTime utcNow, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            WITH ExpiredAttempts AS (
                SELECT TOP ({ExpiredAttemptCleanupBatchSize}) [Id]
                FROM [AccessLoginAttempt] WITH (UPDLOCK, ROWLOCK, READPAST)
                WHERE ([Status] IN (N'Pending', N'Closed') AND [IssuanceExpiresAt] <= {utcNow})
                   OR ([RetentionExpiresAt] IS NOT NULL AND [RetentionExpiresAt] <= {utcNow})
                ORDER BY [IssuanceExpiresAt], [Id]
            )
            DELETE FROM [AccessLoginAttempt]
            WHERE [Id] IN (SELECT [Id] FROM ExpiredAttempts);
            """, ct);
        await tx.CommitAsync(ct);
    }

    private async Task PruneExpiredFamiliesAsync(DateTime utcNow, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            WITH Expired AS (
                SELECT TOP ({ExpiredFamilyCleanupBatchSize}) [Id]
                FROM [AccessSessionFamily] WITH (UPDLOCK, ROWLOCK, READPAST)
                WHERE [ExpiresAt] <= {utcNow}
                ORDER BY [ExpiresAt], [Id]
            )
            DELETE FROM [AccessSessionFamily]
            WHERE [Id] IN (SELECT [Id] FROM Expired);
            """, ct);
        await tx.CommitAsync(ct);
    }

    private static DateTime WholeSecondsUtc(DateTimeOffset value) =>
        DateTimeOffset.FromUnixTimeSeconds(value.ToUnixTimeSeconds()).UtcDateTime;
}
