using EYMManagement.Domain.Catalog;
using FluentValidation;

namespace EYMManagement.Application.Catalog;

internal static class PersonValidationRules
{
    private const string BusinessTimeZone = "Asia/Ho_Chi_Minh";
    private const string WindowsBusinessTimeZone = "SE Asia Standard Time";

    private static readonly Lazy<TimeZoneInfo> VietnamZone = new(() =>
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(BusinessTimeZone);
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById(WindowsBusinessTimeZone);
        }
    });

    /// <summary>The current calendar date in the Vietnam business time zone, from the injected clock.</summary>
    public static DateOnly VietnamToday(TimeProvider clock) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), VietnamZone.Value).DateTime);

    public static IRuleBuilderOptions<T, string?> RequiredName<T>(
        this IRuleBuilder<T, string?> rule, string message) => rule.NotEmpty().WithMessage(message);

    public static IRuleBuilderOptions<T, DateOnly?> BirthDate<T>(
        this IRuleBuilder<T, DateOnly?> rule, TimeProvider clock) =>
        rule.NotNull().WithMessage("A date of birth is required.")
            .Must(value => value is null || value.Value <= VietnamToday(clock))
            .WithMessage("The date of birth cannot be in the future.");

    public static IRuleBuilderOptions<T, string?> ParentPhone<T>(this IRuleBuilder<T, string?> rule) =>
        rule.Must(value => string.IsNullOrWhiteSpace(value) || PersonCatalogValues.IsValidPhone(value))
            .WithMessage("The phone number is not in a valid notation.");
}
