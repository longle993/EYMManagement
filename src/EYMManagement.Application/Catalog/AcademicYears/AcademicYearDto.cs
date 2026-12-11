namespace EYMManagement.Application.Catalog;

public sealed record AcademicYearDto(Guid Id, string Name, DateOnly StartDate, DateOnly EndDate);
