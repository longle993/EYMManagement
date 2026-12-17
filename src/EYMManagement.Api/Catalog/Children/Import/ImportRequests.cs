using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed class ImportPreviewRequest
{
    [FromRoute(Name = "templateId")]
    public string TemplateId { get; init; } = "";

    [FromQuery(Name = "report")]
    public string? Report { get; init; }

    [FromQuery(Name = "mode")]
    public string? Mode { get; init; }
}

internal sealed class ImportConfirmRequest
{
    [FromRoute(Name = "templateId")]
    public string TemplateId { get; init; } = "";

    [FromQuery(Name = "mode")]
    public string? Mode { get; init; }

    [FromHeader(Name = "X-Import-Preview")]
    public string? Preview { get; init; }
}

internal sealed class ImportTemplateRequest
{
    [FromRoute(Name = "templateId")]
    public string TemplateId { get; init; } = "";
}
