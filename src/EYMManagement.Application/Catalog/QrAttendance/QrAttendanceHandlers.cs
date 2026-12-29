using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListQrAttendanceLessonsQuery : IRequest<QrAttendanceLessonsResponse>;

public sealed class ListQrAttendanceLessonsHandler(IQrAttendanceReader reader)
    : IRequestHandler<ListQrAttendanceLessonsQuery, QrAttendanceLessonsResponse>
{
    public Task<QrAttendanceLessonsResponse> Handle(ListQrAttendanceLessonsQuery request, CancellationToken ct) =>
        reader.ListLessonsAsync(ct);
}

public sealed record GetQrAttendanceSummaryQuery(Guid ScheduleId, DateOnly LessonDate)
    : IRequest<QrAttendanceSummary>;

public sealed class GetQrAttendanceSummaryValidator : AbstractValidator<GetQrAttendanceSummaryQuery>
{
    public GetQrAttendanceSummaryValidator()
    {
        RuleFor(x => x.ScheduleId).NotEmpty().WithMessage("Schedule ID is required.");
    }
}

public sealed class GetQrAttendanceSummaryHandler(IQrAttendanceReader reader)
    : IRequestHandler<GetQrAttendanceSummaryQuery, QrAttendanceSummary>
{
    public Task<QrAttendanceSummary> Handle(GetQrAttendanceSummaryQuery request, CancellationToken ct) =>
        reader.ReadSummaryAsync(new QrLessonKey(request.ScheduleId, request.LessonDate), ct);
}

public sealed record ScanQrAttendanceCommand(Guid ScheduleId, DateOnly LessonDate, QrToken Token)
    : IRequest<QrAttendanceReceipt>;

public sealed class ScanQrAttendanceValidator : AbstractValidator<ScanQrAttendanceCommand>
{
    public ScanQrAttendanceValidator()
    {
        RuleFor(x => x.ScheduleId).NotEmpty().WithMessage("Schedule ID is required.");
    }
}

public sealed class ScanQrAttendanceHandler(IQrAttendanceStore store)
    : IRequestHandler<ScanQrAttendanceCommand, QrAttendanceReceipt>
{
    public Task<QrAttendanceReceipt> Handle(ScanQrAttendanceCommand request, CancellationToken ct) =>
        store.ScanAsync(new QrLessonKey(request.ScheduleId, request.LessonDate), request.Token, ct);
}
