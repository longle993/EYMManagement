using EYMManagement.Domain.Access;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Access;

public sealed class AccessSession : IAuditedRecord
{
    public byte[] Digest { get; set; } = null!;
    public Guid UserId { get; set; }
    public string AccountStamp { get; set; } = null!;
    public DateTime ExpiresAt { get; set; }
    public AccessStatus Status { get; set; } = AccessStatus.Active;
    public Guid? FamilyId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
