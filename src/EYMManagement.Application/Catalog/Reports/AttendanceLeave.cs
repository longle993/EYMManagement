using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record AttendanceLeaveBody(long? ExpectedVersion, string? Reason);
public sealed record AttendanceLeaveDto(long Version, bool Active);
public sealed record AttendanceLeaveState(long Version, bool Active, bool Expected);
public sealed record AttendanceLeaveReason(string Reason, long Version, bool Active);
public sealed record AttendanceLeaveAudit(long Version, Guid ActorId, DateTimeOffset ChangedAt, string Action, string Reason);
public sealed record AttendanceLeaveKey(Guid ScheduleId, DateOnly LessonDate, Guid CatechistId);
public sealed record ChangeAttendanceLeave(AttendanceLeaveKey Key, AttendanceLeaveBody Body, bool Revoke)
    : IRequest<AttendanceLeaveDto>;
public sealed record ReadAttendanceLeaveState(AttendanceLeaveKey Key) : IRequest<AttendanceLeaveState>;
public sealed record ReadAttendanceLeaveReason(AttendanceLeaveKey Key) : IRequest<AttendanceLeaveReason>;
public sealed record ReadAttendanceLeaveHistory(AttendanceLeaveKey Key) : IRequest<IReadOnlyList<AttendanceLeaveAudit>>;

public interface IAttendanceLeaveStore
{
    Task<AttendanceLeaveOccurrence?> FindOccurrenceAsync(AttendanceLeaveKey key, CancellationToken ct);
    Task<AttendanceLeaveDto?> FindStateAsync(AttendanceLeaveKey key, CancellationToken ct);
    Task<AttendanceLeave?> FindAsync(AttendanceLeaveKey key, CancellationToken ct);
    Task<IReadOnlyList<AttendanceLeaveAudit>> HistoryAsync(AttendanceLeaveKey key, CancellationToken ct);
    void Stage(bool isNew, AttendanceLeaveChange change, bool active);
}

public sealed record AttendanceLeaveOccurrence(Guid AcademicYearId, bool IsCurrent, bool Active, bool Expected);

internal sealed class AttendanceLeaveHandler(IAttendanceLeaveStore store, IUnitOfWork unitOfWork,
    ICurrentActor actor, IAccessPolicyReader access, IYearReadScope scope, TimeProvider clock)
    : IRequestHandler<ChangeAttendanceLeave, AttendanceLeaveDto>,
      IRequestHandler<ReadAttendanceLeaveState, AttendanceLeaveState>,
      IRequestHandler<ReadAttendanceLeaveReason, AttendanceLeaveReason>,
      IRequestHandler<ReadAttendanceLeaveHistory, IReadOnlyList<AttendanceLeaveAudit>>
{
    private static readonly string[] LeaveActions = [CatalogActions.View, CatalogActions.Create, CatalogActions.Update, CatalogActions.Delete];

    public async Task<AttendanceLeaveDto> Handle(ChangeAttendanceLeave command, CancellationToken ct)
    {
        var action = command.Revoke ? CatalogActions.Delete :
            command.Body.ExpectedVersion == 0 ? CatalogActions.Create : CatalogActions.Update;
        var account = await AuthorizeAsync(action, ct);
        var reason = command.Body.Reason?.Trim();
        if (reason is not { Length: > 0 and <= 1000 })
            throw CatalogException.Validation("reason", "Provide a reason of 1 to 1000 characters.");
        if (command.Body.ExpectedVersion is not >= 0 || command.Revoke && command.Body.ExpectedVersion == 0)
            throw CatalogException.Validation("expectedVersion", "Provide the current leave version.");

        await using var transaction = await unitOfWork.BeginRosterWriteAsync(ct);
        await AuthorizeAsync(action, ct);
        var occurrence = await RequireOccurrenceAsync(command.Key, account, ct);
        if (!command.Revoke && (!occurrence.Expected || !occurrence.Active))
            throw new CatalogException("resource_not_found");

        var current = await store.FindStateAsync(command.Key, ct);
        if (command.Revoke && current is null)
            throw new CatalogException("resource_not_found");
        if ((current?.Version ?? 0) != command.Body.ExpectedVersion || command.Revoke && current is { Active: false })
            throw new CatalogException("leave_version_conflict");

        var version = checked((current?.Version ?? 0) + 1);
        var change = new AttendanceLeaveChange(command.Key.ScheduleId, command.Key.LessonDate, command.Key.CatechistId,
            version, account, clock.GetUtcNow(), action.ToLowerInvariant(), reason);
        store.Stage(current is null, change, !command.Revoke);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new(version, !command.Revoke);
    }

    public async Task<AttendanceLeaveState> Handle(ReadAttendanceLeaveState query, CancellationToken ct)
    {
        if (!Guid.TryParse(actor.Id, out var account) ||
            !await access.HasAnyGrantAsync(account, CatalogFunctions.CatechistAttendanceLeave, LeaveActions, ct))
            throw new CatalogException("forbidden");

        var occurrence = await RequireOccurrenceAsync(query.Key, account, ct);
        var leave = await store.FindStateAsync(query.Key, ct);
        if (leave is null && (!occurrence.Expected || !occurrence.Active))
            throw new CatalogException("resource_not_found");
        return new(leave?.Version ?? 0, leave?.Active ?? false, occurrence.Active && occurrence.Expected);
    }

    public async Task<AttendanceLeaveReason> Handle(ReadAttendanceLeaveReason query, CancellationToken ct)
    {
        var account = await AuthorizeAsync(CatalogActions.View, ct);
        await RequireOccurrenceAsync(query.Key, account, ct);
        var leave = await store.FindAsync(query.Key, ct) ?? throw new CatalogException("resource_not_found");
        return new(leave.Reason, leave.Version, leave.Active);
    }

    public async Task<IReadOnlyList<AttendanceLeaveAudit>> Handle(ReadAttendanceLeaveHistory query, CancellationToken ct)
    {
        var account = await AuthorizeAsync(CatalogActions.View, ct);
        await RequireOccurrenceAsync(query.Key, account, ct);
        var history = await store.HistoryAsync(query.Key, ct);
        return history.Count == 0 ? throw new CatalogException("resource_not_found") : history;
    }

    private async Task<Guid> AuthorizeAsync(string action, CancellationToken ct)
    {
        if (!Guid.TryParse(actor.Id, out var account) ||
            !await access.HasGrantAsync(account, CatalogFunctions.CatechistAttendanceLeave, action, ct))
            throw new CatalogException("forbidden");
        return account;
    }

    private async Task<AttendanceLeaveOccurrence> RequireOccurrenceAsync(AttendanceLeaveKey key, Guid account, CancellationToken ct)
    {
        var decision = await scope.ResolveAsync(ct);
        var occurrence = await store.FindOccurrenceAsync(key, ct);
        if (occurrence is null || !decision.Allows(occurrence.AcademicYearId) ||
            !occurrence.IsCurrent && !await access.HasGrantAsync(account, CatalogFunctions.AcademicYear, CatalogActions.View, ct))
            throw new CatalogException("resource_not_found");
        return occurrence;
    }
}
