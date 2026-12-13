namespace EYMManagement.Application.Catalog;

public sealed record ChildDto(
    Guid Id, string? SaintName, string SurnameAndMiddleName, string GivenName, DateOnly DateOfBirth, string? ParentPhone);
