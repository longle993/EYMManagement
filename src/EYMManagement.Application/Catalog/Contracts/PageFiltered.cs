using System.Linq.Expressions;
using FluentValidation;

namespace EYMManagement.Application.Catalog;

public sealed record PageFiltered<T>(IReadOnlyList<T> Items, int Page, int PageSize, long TotalCount);

public readonly record struct CatalogPage(int Number, int Size, int Offset);

internal static class CatalogPageValidation
{
    public const int DefaultPage = 1;
    public const int DefaultPageSize = 25;
    public const int MaximumPageSize = 100;

    public const string PageMessage = "Page must be a positive integer.";
    public const string PageSizeMessage = "Page size must be an integer from 1 through 100.";
    public const string OffsetMessage = "The requested offset exceeds 2147483647 rows.";

    public static void CatalogPage<T>(
        this AbstractValidator<T> validator,
        Expression<Func<T, int?>> page,
        Expression<Func<T, int?>> pageSize)
    {
        var readPage = page.Compile();
        var readSize = pageSize.Compile();
        validator.RuleFor(page).Must(value => value is null or >= 1).WithMessage(PageMessage);
        validator.RuleFor(pageSize).Must(value => value is null or (>= 1 and <= MaximumPageSize))
            .WithMessage(PageSizeMessage);
        validator.RuleFor(page).Must((model, _) => OffsetFits(readPage(model), readSize(model)))
            .WithMessage(OffsetMessage);
    }

    public static CatalogPage Resolve(int? page, int? pageSize)
    {
        if (page is < 1)
            throw CatalogException.Validation("page", PageMessage);
        if (pageSize is < 1 or > MaximumPageSize)
            throw CatalogException.Validation("pageSize", PageSizeMessage);

        var number = page ?? DefaultPage;
        var size = pageSize ?? DefaultPageSize;
        var offset = Offset(number, size);
        if (offset > int.MaxValue)
            throw CatalogException.Validation("page", OffsetMessage);

        return new CatalogPage(number, size, checked((int)offset));
    }

    private static bool OffsetFits(int? page, int? pageSize)
    {
        if (page is < 1 || pageSize is < 1 or > MaximumPageSize)
            return true;

        return Offset(page ?? DefaultPage, pageSize ?? DefaultPageSize) <= int.MaxValue;
    }

    private static long Offset(int page, int pageSize) => (page - 1L) * pageSize;
}
