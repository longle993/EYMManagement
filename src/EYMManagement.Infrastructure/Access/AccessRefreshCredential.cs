using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Access;

public sealed class AccessRefreshCredential : IAuditedRecord
{
    public byte[] Digest { get; set; } = null!;
    public Guid FamilyId { get; set; }
    public DateTime? ConsumedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
