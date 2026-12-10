namespace EYMManagement.Domain.Catalog;

public static class CatalogText
{
    internal static string TrimRequired(string? value, string parameterName) =>
        string.IsNullOrWhiteSpace(value)
            ? throw new ArgumentException("A value is required.", parameterName)
            : value.Trim();

    public static string Key(string value) =>
        TrimRequired(value, nameof(value)).ToUpperInvariant();
}
