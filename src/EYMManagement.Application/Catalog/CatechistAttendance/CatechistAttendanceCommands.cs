using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record CreateCatechistAttendanceCommand(Guid CatechistId, Guid ScheduleId, DateOnly LessonDate,
    string? CheckedInAt) : IRequest<CatechistAttendanceDto>;

public sealed record UpdateCatechistAttendanceCommand(string Month, Guid Id, string? CheckedInAt)
    : IRequest<CatechistAttendanceDto>;

public sealed record DeleteCatechistAttendanceCommand(string Month, Guid Id) : IRequest;

internal sealed class CreateCatechistAttendanceValidator : AbstractValidator<CreateCatechistAttendanceCommand>
{
    public CreateCatechistAttendanceValidator()
    {
        RuleFor(command => command.CatechistId).NotEmpty();
        RuleFor(command => command.ScheduleId).NotEmpty();
    }
}

internal sealed class CatechistAttendanceCommands(ICatechistAttendanceStore store)
    : IRequestHandler<CreateCatechistAttendanceCommand, CatechistAttendanceDto>,
      IRequestHandler<UpdateCatechistAttendanceCommand, CatechistAttendanceDto>,
      IRequestHandler<DeleteCatechistAttendanceCommand>
{
    public Task<CatechistAttendanceDto> Handle(CreateCatechistAttendanceCommand command, CancellationToken ct) =>
        store.CreateAsync(new CatechistAttendanceCreate(command.CatechistId, command.ScheduleId, command.LessonDate,
            AttendanceTimeRules.Parse(command.CheckedInAt)), ct);

    public Task<CatechistAttendanceDto> Handle(UpdateCatechistAttendanceCommand command, CancellationToken ct) =>
        store.UpdateAsync(AttendanceMonth.Parse(command.Month), command.Id,
            AttendanceTimeRules.Parse(command.CheckedInAt), ct);

    public Task Handle(DeleteCatechistAttendanceCommand command, CancellationToken ct) =>
        store.DeleteAsync(AttendanceMonth.Parse(command.Month), command.Id, ct);
}
