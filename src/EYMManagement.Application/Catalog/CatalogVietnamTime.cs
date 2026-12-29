namespace EYMManagement.Application.Catalog;

internal static class CatalogVietnamTime
{
    private static readonly Lazy<TimeZoneInfo> Zone = new(() =>
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time");
        }
    });

    public static DateTime Now(TimeProvider clock) => FromUtc(clock.GetUtcNow());

    internal static DateTime FromUtc(DateTimeOffset instant) => TimeZoneInfo.ConvertTime(instant, Zone.Value).DateTime;
}
