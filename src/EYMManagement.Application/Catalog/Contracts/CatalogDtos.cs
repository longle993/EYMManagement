namespace EYMManagement.Application.Catalog;

public sealed record AcademicYearDto(Guid Id, string Name, DateOnly StartDate, DateOnly EndDate);
public sealed record ClassroomDto(Guid Id, Guid AcademicYearId, string ClassCode, string Name, Guid DivisionId);
public sealed record DivisionDto(Guid Id, string Name);
