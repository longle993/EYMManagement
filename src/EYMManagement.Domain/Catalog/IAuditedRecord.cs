namespace EYMManagement.Domain.Catalog;

public interface IAuditedRecord
{
    DateTime CreatedAt { get; }
    DateTime UpdatedAt { get; }
    string CreatedBy { get; }
    string UpdatedBy { get; }
}

public enum CatalogStatus { Active }

public abstract class CatalogEntity : IAuditedRecord
{
    public CatalogStatus Status { get; private set; } = CatalogStatus.Active;
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }
    public string CreatedBy { get; private set; } = null!;
    public string UpdatedBy { get; private set; } = null!;
}
