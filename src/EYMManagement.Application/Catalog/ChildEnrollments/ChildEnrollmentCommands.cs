using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record EnrollChildCommand(Guid ChildId, Guid ClassroomId) : IRequest<ChildEnrollmentDto>;
public sealed record TransferChildEnrollmentCommand(Guid EnrollmentId, Guid? ClassroomId) : IRequest<ChildEnrollmentDto>;
public sealed record WithdrawChildEnrollmentCommand(Guid EnrollmentId) : IRequest;

internal sealed class TransferChildEnrollmentValidator : AbstractValidator<TransferChildEnrollmentCommand>
{
    public TransferChildEnrollmentValidator() =>
        RuleFor(command => command.ClassroomId).Must(id => id is { } value && value != Guid.Empty)
            .WithMessage("The classroom ID is required.");
}

internal sealed class ChildEnrollmentCommands(
    ICatalogRepository<ChildEnrollment> enrollments,
    ICatalogRepository<ChildEnrollmentHistory> history,
    ICatalogRepository<Child> children,
    ICatalogRepository<Classroom> classrooms,
    ICurrentActor actor,
    IAccessPolicyReader access,
    IYearReadScope yearReadScope,
    IUnitOfWork unitOfWork)
    : IRequestHandler<EnrollChildCommand, ChildEnrollmentDto>,
      IRequestHandler<TransferChildEnrollmentCommand, ChildEnrollmentDto>,
      IRequestHandler<WithdrawChildEnrollmentCommand>
{
    public async Task<ChildEnrollmentDto> Handle(EnrollChildCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var allowedYear = await RequireScopeAsync(CatalogActions.Create, ct);
        var classroom = await FindClassroomAsync(command.ClassroomId, allowedYear, ct);
        if (!await children.AnyAsync(child => child.Id == command.ChildId, ct))
            throw new CatalogException("resource_not_found");

        var existing = await enrollments.FirstOrDefaultForUpdateAsync(
            row => row.ChildId == command.ChildId && row.AcademicYearId == classroom.AcademicYearId, ct);
        if (existing is not null && existing.ClassroomId != classroom.Id)
            throw new CatalogException("resource_in_use");

        if (existing is null)
        {
            existing = new ChildEnrollment(command.ChildId, classroom.Id, classroom.AcademicYearId);
            enrollments.Add(existing);
            await unitOfWork.SaveChangesAsync(ct);
        }

        await transaction.CommitAsync(ct);
        return ChildEnrollmentDto.From(existing);
    }

    public async Task<ChildEnrollmentDto> Handle(TransferChildEnrollmentCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var allowedYear = await RequireScopeAsync(CatalogActions.Update, ct);
        var destination = await FindClassroomAsync(command.ClassroomId!.Value, allowedYear, ct);
        var current = await FindEnrollmentAsync(command.EnrollmentId, allowedYear, ct);
        if (current is null)
        {
            if (await HasHistoryAsync(command.EnrollmentId, allowedYear, ct))
                throw new CatalogException("resource_in_use");
            throw new CatalogException("resource_not_found");
        }

        if (current.AcademicYearId != destination.AcademicYearId || current.ClassroomId == destination.Id)
            throw CatalogException.Validation("classroomId", "Choose another classroom in the same academic year.");

        await CloseAsync(current, ct);
        var replacement = new ChildEnrollment(current.ChildId, destination.Id, current.AcademicYearId);
        enrollments.Add(replacement);
        await unitOfWork.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return ChildEnrollmentDto.From(replacement);
    }

    public async Task Handle(WithdrawChildEnrollmentCommand command, CancellationToken ct)
    {
        await using var transaction = await unitOfWork.BeginWriteAsync(ct);
        var allowedYear = await RequireScopeAsync(CatalogActions.Delete, ct);
        var current = await FindEnrollmentAsync(command.EnrollmentId, allowedYear, ct);
        if (current is not null)
            await CloseAsync(current, ct);
        else if (!await HasHistoryAsync(command.EnrollmentId, allowedYear, ct))
            throw new CatalogException("resource_not_found");

        await transaction.CommitAsync(ct);
    }

    private async Task<Guid?> RequireScopeAsync(string action, CancellationToken ct)
    {
        if (!Guid.TryParse(actor.Id, out var accountId)
            || !await access.HasGrantAsync(accountId, CatalogFunctions.ChildEnrollment, action, ct))
            throw new CatalogException("forbidden");

        return (await yearReadScope.ResolveAsync(ct)).ApplyOptionalFilter(null).AcademicYearId;
    }

    private async Task<Classroom> FindClassroomAsync(Guid id, Guid? yearId, CancellationToken ct) =>
        await classrooms.FirstOrDefaultForUpdateAsync(
            room => room.Id == id && (yearId == null || room.AcademicYearId == yearId), ct)
        ?? throw new CatalogException("resource_not_found");

    private Task<ChildEnrollment?> FindEnrollmentAsync(Guid id, Guid? yearId, CancellationToken ct) =>
        enrollments.FirstOrDefaultForUpdateAsync(
            row => row.Id == id && (yearId == null || row.AcademicYearId == yearId), ct);

    private Task<bool> HasHistoryAsync(Guid id, Guid? yearId, CancellationToken ct) =>
        history.AnyAsync(row => row.Id == id && (yearId == null || row.AcademicYearId == yearId), ct);

    private async Task CloseAsync(ChildEnrollment enrollment, CancellationToken ct)
    {
        history.Add(new ChildEnrollmentHistory(enrollment));
        enrollments.Remove(enrollment);
        await unitOfWork.SaveChangesAsync(ct);
    }
}
