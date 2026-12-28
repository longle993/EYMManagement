using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Access;

public enum AccessLoginAttemptStatus
{
    Pending = 0,
    Issued = 1,
    Closed = 2
}

public sealed class AccessLoginAttempt : IAuditedRecord
{
    public Guid Id { get; set; }
    public byte[] SecretDigest { get; set; } = null!;
    public Guid Epoch { get; set; }
    public DateTime IssuanceExpiresAt { get; set; }
    public AccessLoginAttemptStatus Status { get; set; }
    public Guid? IssuedFamilyId { get; set; }
    public DateTime? RetentionExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
