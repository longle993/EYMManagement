using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Catalog.CatechistQr;

internal sealed class CatechistQrCode : IAuditedRecord
{
    public Guid CatechistId { get; init; }
    public byte[] TokenDigest { get; set; } = [];
    public byte[] ProtectedPayload { get; set; } = [];
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreatedBy { get; set; } = "";
    public string UpdatedBy { get; set; } = "";
}
