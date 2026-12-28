using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record BulkDeleteClassroomsCommand(Guid[]? Ids) : IRequest;

internal sealed class BulkDeleteClassroomsValidator : AbstractValidator<BulkDeleteClassroomsCommand>
{
    public BulkDeleteClassroomsValidator() =>
        RuleFor(command => command.Ids).ValidBulkDeleteIds();
}

internal sealed class BulkDeleteClassroomsHandler(
    ICatalogRepository<Classroom> classrooms,
    ICatalogRepository<CatechistAssignment> assignments,
    IUnitOfWork unitOfWork) : IRequestHandler<BulkDeleteClassroomsCommand>
{
    public Task Handle(BulkDeleteClassroomsCommand command, CancellationToken ct) =>
        CatalogBulkDelete.DeleteAsync(command.Ids!, classrooms, unitOfWork,
            ids => row => Enumerable.Contains(ids, row.Id),
            (ids, token) => assignments.AnyAsync(assignment => Enumerable.Contains(ids, assignment.ClassroomId), token), ct);
}
