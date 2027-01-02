using System.Diagnostics;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Primitives;

namespace EYMManagement.Api.Errors;

internal sealed class CatalogProblemHandler(RequestDelegate next, ILogger<CatalogProblemHandler> logger)
{
    internal const string TraceItem = "LocalTraceId";
    internal static readonly object QrBodyLimitItem = new();
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception error) when (!context.Response.HasStarted)
        {
            if (context.RequestAborted.IsCancellationRequested)
                return;

            var (status, code, fields) = error switch
            {
                BadHttpRequestException { StatusCode: 413 } when context.Items.ContainsKey(QrBodyLimitItem)
                    => (413, "request_too_large", null),
                BadHttpRequestException { StatusCode: 415 } => (415, "unsupported_media_type", null),
                BadHttpRequestException bad => (bad.StatusCode, "binding_failed", null),
                CatalogException catalog => (CatalogStatus(catalog.Code), catalog.Code, catalog.Errors),
                _ => (500, "server_error", null)
            };
            if (status == 500)
                logger.LogError("Catalog request failed. TraceId {TraceId}", TraceId(context));
            var cacheControl = context.Response.Headers.CacheControl;
            context.Response.Clear();
            if (!StringValues.IsNullOrEmpty(cacheControl))
                context.Response.Headers.CacheControl = cacheControl;
            if (error is CatalogException { BulkDeleteOutcome: { } bulkDeleteOutcome })
                context.Response.Headers["Eym-Bulk-Delete-Outcome"] = bulkDeleteOutcome;
            await WriteAsync(context, status, code, fields, (error as CatalogException)?.Conflict);
        }
    }

    public static Task WriteEmptyAsync(StatusCodeContext status)
    {
        var context = status.HttpContext;
        var code = context.Response.StatusCode switch
        {
            400 => "binding_failed",
            401 => "unauthenticated",
            403 => "forbidden",
            404 => "route_not_found",
            413 when context.Items.ContainsKey(QrBodyLimitItem) => "request_too_large",
            415 => "unsupported_media_type",
            500 => "server_error",
            _ => "http_error"
        };
        return WriteAsync(context, context.Response.StatusCode, code, null);
    }

    private static int CatalogStatus(string code) => code switch
    {
        "binding_failed" or "validation_failed" or "invalid_excel_request" => 400,
        "resource_not_found" or "template_not_found" or "current_academic_year_not_selected"
            or "qr_code_unusable" or "qr_not_issued" => 404,
        "forbidden" => 403,
        "import_preview_required" or "import_preview_stale" => 409,
        "administrator_role_protected" or "last_active_administrator" => 409,
        "lesson_schedule_started" or "lesson_schedule_ended" or "lesson_schedule_cancelled" or "lesson_schedule_overlap"
            or "lesson_occurrence_started" or "current_academic_year_changed" => 409,
        "qr_reissue_requires_code" or "qr_lesson_unavailable" or "qr_window_closed" or "qr_already_checked_in" => 409,
        "workbook_too_large" or "request_too_large" => 413,
        "unsupported_workbook_media_type" => 415,
        "export_capacity_exceeded" => 422,
        "excel_busy" or "qr_render_unavailable" or "qr_write_unconfirmed" => 503,
        "duplicate_name" or "duplicate_class_code" or "duplicate_assignment" or "overlapping_academic_year"
            or "resource_in_use" or "duplicate_username" or "duplicate_role_name" or "duplicate_attendance" or "logout_unconfirmed" or "current_academic_year_requires_replacement" or "account_catechist_link_conflict" or "account_inactive" => 409,
        "invalid_credentials" => 401,
        "leave_version_conflict" or "dashboard_version_conflict" => 409,
        "storage_busy" or "roster_cutoff_crossed" => 503,
        _ => 500
    };

    private static Task WriteAsync(HttpContext context, int status, string code,
        IReadOnlyDictionary<string, string[]>? fields, LessonWindow? conflict = null)
    {
        var problem = new ProblemDetails
        {
            Status = status,
            Type = $"/problems/{code}",
            Title = code switch
            {
                "binding_failed" => "The request could not be read.",
                "validation_failed" => "The request contains invalid fields.",
                "unauthenticated" => "Authentication is required.",
                "invalid_credentials" => "The credentials are not valid.",
                "forbidden" => "Access is forbidden.",
                "duplicate_username" => "That username is already registered.",
                "duplicate_role_name" => "That role name is already registered.",
                "route_not_found" or "resource_not_found" => "The requested resource was not found.",
                "current_academic_year_not_selected" => "Select a current academic year first.",
                "current_academic_year_changed" => "The current academic year has changed.",
                "duplicate_name" or "duplicate_class_code" => "The catalog already contains that value.",
                "duplicate_assignment" => "The catechist is already assigned to that classroom.",
                "duplicate_attendance" => "This catechist already has a check-in for that lesson and second.",
                "overlapping_academic_year" => "The academic year overlaps an existing year.",
                "resource_in_use" => "The resource is still in use.",
                "logout_unconfirmed" => "The targeted session could not be confirmed as ended.",
                "current_academic_year_requires_replacement" => "Select a replacement current academic year first.",
                "account_catechist_link_conflict" => "The account and catechist link conflicts with an existing link.",
                "account_inactive" => "The account is inactive.",
                "administrator_role_protected" => "The built-in Administrator role cannot be retired.",
                "last_active_administrator" => "At least one active Administrator must remain.",
                "lesson_schedule_started" => "The first lesson in this schedule has started.",
                "lesson_schedule_ended" => "The final lesson in this schedule has ended.",
                "lesson_occurrence_started" => "The selected lesson or its check-in window has already started.",
                "lesson_schedule_cancelled" => "The lesson schedule is already cancelled.",
                "lesson_schedule_overlap" => "A proposed lesson overlaps an active lesson.",
                "unsupported_media_type" => "The request requires JSON.",
                "unsupported_workbook_media_type" => "The workbook media type is not supported.",
                "invalid_excel_request" => "The Excel request is not valid.",
                "template_not_found" => "The template was not found.",
                "import_preview_required" => "A matching import preview is required.",
                "import_preview_stale" => "The import preview is no longer current.",
                "workbook_too_large" => "The workbook is too large.",
                "request_too_large" => "The request body is too large.",
                "export_capacity_exceeded" => "The export cannot be represented.",
                "excel_busy" => "Excel processing is busy. Try again.",
                "qr_code_unusable" => "The QR code cannot be used.",
                "qr_not_issued" => "No QR code has been issued.",
                "qr_reissue_requires_code" => "A QR code must be issued before it can be reissued.",
                "qr_lesson_unavailable" => "The selected lesson is not available for check-in.",
                "qr_window_closed" => "Check-in is not open for the selected lesson.",
                "qr_already_checked_in" => "This catechist is already checked in for the selected lesson.",
                "qr_render_unavailable" => "QR code rendering is temporarily unavailable.",
                "qr_write_unconfirmed" => "The QR code operation could not be confirmed.",
                "storage_busy" => "The catalog is busy. Try again.",
                _ => "The request could not be completed."
            }
        };
        problem.Extensions["code"] = code;
        problem.Extensions["traceId"] = TraceId(context);
        if (fields is not null)
            problem.Extensions["errors"] = fields;
        if (conflict is { } window)
            problem.Extensions["conflict"] = window;

        if (status is StatusCodes.Status401Unauthorized or StatusCodes.Status403Forbidden)
            context.Response.Headers.CacheControl = "no-store";
        context.Response.StatusCode = status;
        return context.Response.WriteAsJsonAsync(problem, options: null,
            contentType: "application/problem+json", cancellationToken: context.RequestAborted);
    }

    private static string TraceId(HttpContext context) =>
        context.Items[TraceItem] as string ?? context.TraceIdentifier;
}
