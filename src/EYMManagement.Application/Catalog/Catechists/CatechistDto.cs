namespace EYMManagement.Application.Catalog;

public sealed record CatechistDto(
    Guid Id, string? SaintName, string SurnameAndMiddleName, string GivenName, DateOnly DateOfBirth);
