namespace EYMManagement.Application.Catalog;

public interface ICatechistAccountLinkReader
{
    Task<bool> IsLinkedAsync(Guid catechistId, CancellationToken ct);
}
