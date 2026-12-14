using EYMManagement.Domain.Access;
using EYMManagement.Domain.Catalog;
using Microsoft.AspNetCore.Identity;

namespace EYMManagement.Infrastructure.Access;

public sealed class AccessUserRole : IdentityUserRole<Guid>, IAuditedRecord
{
    public AccessStatus Status { get; set; } = AccessStatus.Active;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
