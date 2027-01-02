namespace EYMManagement.Domain.Catalog;

public sealed record ScheduleRoster(Guid ScheduleId, Guid AcademicYearId, string Mode, Guid[] Ids);

public sealed record OccurrenceRoster(Guid ScheduleId, DateOnly LessonDate, Guid AcademicYearId);

public sealed record ExpectedCatechist(Guid ScheduleId, DateOnly LessonDate, Guid CatechistId, string DisplayName);

public sealed record RosterMembership(Guid ScheduleId, DateOnly LessonDate, Guid CatechistId,
    Guid ClassroomId, string ClassroomLabel, Guid DivisionId, string DivisionLabel);
