namespace EYMManagement.Application.Catalog;

public sealed record CatechistAttendanceDto(
    Guid Id, string Month, Guid CatechistId, Guid ScheduleId, DateOnly LessonDate, DateTime CheckedInAt);

public sealed record CatechistAttendanceCreate(
    Guid CatechistId, Guid ScheduleId, DateOnly LessonDate, DateTime CheckedInAt);

public sealed record CatechistAttendanceFilters(Guid? CatechistId, Guid? ScheduleId, DateOnly? LessonDate);

public interface ICatechistAttendanceStore
{
    Task<CatechistAttendanceDto> CreateAsync(CatechistAttendanceCreate create, CancellationToken ct);
    Task<CatechistAttendanceDto> UpdateAsync(AttendanceMonth month, Guid id, DateTime checkedInAt, CancellationToken ct);
    Task DeleteAsync(AttendanceMonth month, Guid id, CancellationToken ct);
    Task<CatechistAttendanceDto?> GetAsync(AttendanceMonth month, Guid id, CancellationToken ct);
    Task<PageFiltered<CatechistAttendanceDto>> ListAsync(
        AttendanceMonth month, CatechistAttendanceFilters filters, CatalogPage page, CancellationToken ct);
}

public interface ICatechistAttendanceReferences
{
    Task<bool> LockCatechistAsync(Guid catechistId, CancellationToken ct);
    Task<bool> HasCatechistAttendanceAsync(Guid catechistId, CancellationToken ct);
}
