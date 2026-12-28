using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Access;

public sealed class AccessSessionFamily : IAuditedRecord
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string AccountStamp { get; set; } = null!;
    public Guid Epoch { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
