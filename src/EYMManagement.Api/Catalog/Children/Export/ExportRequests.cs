using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class ExportTemplateRequest
{
    [FromRoute(Name = "templateId")]
    public string TemplateId { get; init; } = "";
}
