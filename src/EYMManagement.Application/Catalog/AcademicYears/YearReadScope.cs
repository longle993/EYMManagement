using System.Security.Cryptography;
using System.Text;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public enum EffectiveYearFilterKind
{
    Empty = 0,
    All = 1,
    Year = 2
}

public readonly record struct EffectiveYearFilter
{
    public static EffectiveYearFilter All => new(EffectiveYearFilterKind.All, null);
    public static EffectiveYearFilter Empty => new(EffectiveYearFilterKind.Empty, null);
    public static EffectiveYearFilter Year(Guid academicYearId) => new(EffectiveYearFilterKind.Year, academicYearId);

    private EffectiveYearFilter(EffectiveYearFilterKind kind, Guid? academicYearId)
    {
        Kind = kind;
        AcademicYearId = academicYearId;
    }

    public EffectiveYearFilterKind Kind { get; }
    public Guid? AcademicYearId { get; }
    public bool IsEmpty => Kind == EffectiveYearFilterKind.Empty;
}

public abstract record YearReadDecision
{
    private YearReadDecision() { }

    public sealed record AllYears : YearReadDecision
    {
        public static AllYears Instance { get; } = new();
        private AllYears() { }
    }

    public sealed record CurrentOnly(Guid AcademicYearId) : YearReadDecision;

    public bool Allows(Guid academicYearId) => this switch
    {
        AllYears => true,
        CurrentOnly current => current.AcademicYearId == academicYearId,
        _ => false
    };

    public EffectiveYearFilter ApplyOptionalFilter(Guid? requestedAcademicYearId) => this switch
    {
        AllYears => requestedAcademicYearId is { } id
            ? EffectiveYearFilter.Year(id)
            : EffectiveYearFilter.All,
        CurrentOnly current => requestedAcademicYearId is null || requestedAcademicYearId == current.AcademicYearId
            ? EffectiveYearFilter.Year(current.AcademicYearId)
            : EffectiveYearFilter.Empty,
        _ => EffectiveYearFilter.Empty
    };

    public string ScopeMarker() => this switch
    {
        AllYears => "all",
        CurrentOnly current => $"current-{HashYearId(current.AcademicYearId)}",
        _ => throw new InvalidOperationException("Unsupported year read scope decision.")
    };

    private static string HashYearId(Guid academicYearId)
    {
        var bytes = Encoding.UTF8.GetBytes(academicYearId.ToString("D"));
        return Convert.ToHexStringLower(SHA256.HashData(bytes));
    }
}

public interface IYearReadScope
{
    YearReadDecision? Resolved { get; }
    Task<YearReadDecision> ResolveAsync(CancellationToken ct);
}

internal sealed class YearReadScope(
    ICurrentActor actor,
    IAccessPolicyReader policy,
    ICatalogRepository<AcademicYear> years) : IYearReadScope
{
    private static readonly string[] AcademicYearWriteActions =
    [
        CatalogActions.Create,
        CatalogActions.Update,
        CatalogActions.Delete
    ];

    private YearReadDecision? resolved;

    public YearReadDecision? Resolved => resolved;

    public async Task<YearReadDecision> ResolveAsync(CancellationToken ct)
    {
        if (resolved is not null)
            return resolved;

        if (!Guid.TryParse(actor.Id, out var accountId))
            throw new CatalogException("forbidden");

        if (await policy.HasAnyGrantAsync(accountId, CatalogFunctions.AcademicYear, AcademicYearWriteActions, ct))
        {
            resolved = YearReadDecision.AllYears.Instance;
            return resolved;
        }

        var currentYear = await years.FirstOrDefaultAsync(
            year => year.IsCurrent,
            year => new CurrentAcademicYearId(year.Id),
            ct) ?? throw new CatalogException("current_academic_year_not_selected");

        resolved = new YearReadDecision.CurrentOnly(currentYear.Id);
        return resolved;
    }

    private sealed record CurrentAcademicYearId(Guid Id);
}
