namespace EYMManagement.Application.Catalog;

public sealed record ClassroomDto(Guid Id, Guid AcademicYearId, string ClassCode, string Name, Guid DivisionId);
