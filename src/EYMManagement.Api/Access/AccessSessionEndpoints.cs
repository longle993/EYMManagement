using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Cryptography;
using EYMManagement.Api.Catalog;
using EYMManagement.Api.Errors;
using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Access;

internal static class AccessSessionApi
{
    internal const string SessionIdHeader = "Eym-Session-Id";
    internal const string SessionExpiresAtHeader = "Eym-Session-Expires-At";
    internal const string AttemptIdHeader = "Eym-Login-Attempt-Id";
    internal const string AttemptClosedHeader = "Eym-Login-Attempt-Closed";

    public static void MapAccessSession(this RouteGroupBuilder accessGroup)
    {
        var session = accessGroup.MapGroup("/session");

        session.MapPost("/login-attempt", (AccessSessionEndpoints handler, CancellationToken ct) =>
                handler.PrepareLoginAttempt(ct))
            .AllowAnonymous()
            .WithMetadata(new AccessSessionEndpointMetadata())
            .Produces(StatusCodes.Status201Created)
            .CatalogProblems(400, 403, 429, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                operation.Description = "Prepares a single-use browser login attempt. Requires HTTPS, an exact configured Origin header, no request body, and no Authorization header. Returns 201 with Eym-Login-Attempt-Id and a __Host-EymLoginAttempt-<attempt-id> proof cookie.";
                operation.Security = new List<OpenApiSecurityRequirement>();
                if (operation.Responses?.TryGetValue("201", out var existing) == true && existing is OpenApiResponse created)
                {
                    created.Headers ??= new Dictionary<string, IOpenApiHeader>();
                    created.Headers[AttemptIdHeader] = new OpenApiHeader
                    {
                        Description = "Canonical prepared login attempt UUID.",
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
                    };
                }
                return Task.CompletedTask;
            });

        session.MapPost("/login-attempt/close", (AccessSessionEndpoints handler, CancellationToken ct) =>
                handler.CloseLoginAttempt(ct))
            .AllowAnonymous()
            .WithMetadata(new AccessSessionEndpointMetadata())
            .CatalogProblems(400, 401, 403, 409, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                operation.Description = "Cancels a pending prepared login attempt or revokes any family issued by that attempt. Requires HTTPS, exact configured Origin, canonical Eym-Login-Attempt-Id header, no body, and no Authorization header. Returns 204 with Eym-Login-Attempt-Id once terminal or 409 logout_unconfirmed if proof is insufficient.";
                operation.Security = new List<OpenApiSecurityRequirement>();
                AddAttemptIdRequestHeader(operation, required: true);
                if (operation.Responses?.TryGetValue("204", out var existing) == true && existing is OpenApiResponse noContent)
                {
                    noContent.Headers ??= new Dictionary<string, IOpenApiHeader>();
                    noContent.Headers[AttemptIdHeader] = new OpenApiHeader
                    {
                        Description = "Confirmed canonical login attempt UUID.",
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
                    };
                }
                return Task.CompletedTask;
            });

        session.MapPost("/login", ([AsParameters] LoginRequest request, AccessSessionEndpoints handler, CancellationToken ct) =>
                handler.Login(request, ct))
            .AllowAnonymous()
            .WithMetadata(new AccessSessionEndpointMetadata())
            .CatalogProblems(400, 401, 403, 415, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                operation.Description = "Opt-in browser sign-in. Requires HTTPS and an exact configured Origin header. Optional Eym-Login-Attempt-Id and prior Eym-Session-Id opt into prepared replacement with family-scoped __Host-EymRefresh-<family-id> cookies; omitting Eym-Login-Attempt-Id preserves the fixed __Host-EymRefresh cookie contract.";
                operation.Security = new List<OpenApiSecurityRequirement>();
                AddAttemptIdRequestHeader(operation, required: false);
                AddSessionIdRequestHeader(operation);
                AccessApi.SetJsonSchema(operation, "200", AccessApi.ObjectSchema(
                    ("tokenType", JsonSchemaType.String, null),
                    ("accessToken", JsonSchemaType.String, null),
                    ("expiresIn", JsonSchemaType.Integer, null)));
                AddSessionGrantResponseHeaders(operation, "200");
                if (operation.Responses?.TryGetValue("401", out var unauthObj) == true && unauthObj is OpenApiResponse unauth)
                {
                    unauth.Headers ??= new Dictionary<string, IOpenApiHeader>();
                    unauth.Headers[AttemptClosedHeader] = new OpenApiHeader
                    {
                        Description = "Canonical login attempt UUID when credential rejection verified terminal state for an unused prepared attempt.",
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
                    };
                }
                return Task.CompletedTask;
            });

        session.MapPost("/refresh", (AccessSessionEndpoints handler, CancellationToken ct) =>
                handler.Refresh(ct))
            .AllowAnonymous()
            .WithMetadata(new AccessSessionEndpointMetadata())
            .CatalogProblems(400, 401, 403, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                operation.Description = "Renews an active browser session. Requires HTTPS, an exact configured Origin header, no request body, and no Authorization header. Optional Eym-Session-Id selects the family-scoped __Host-EymRefresh-<family-id> cookie (falling back to fixed __Host-EymRefresh only when absent) and pins rotation to that family.";
                operation.Security = new List<OpenApiSecurityRequirement>();
                AddSessionIdRequestHeader(operation);
                AccessApi.SetJsonSchema(operation, "200", AccessApi.ObjectSchema(
                    ("tokenType", JsonSchemaType.String, null),
                    ("accessToken", JsonSchemaType.String, null),
                    ("expiresIn", JsonSchemaType.Integer, null)));
                AddSessionGrantResponseHeaders(operation, "200");
                return Task.CompletedTask;
            });

        session.MapPost("/logout", (AccessSessionEndpoints handler, CancellationToken ct) =>
                handler.Logout(ct))
            .AllowAnonymous()
            .WithMetadata(new AccessSessionEndpointMetadata())
            .CatalogProblems(400, 401, 403, 409, 503)
            .AddOpenApiOperationTransformer((operation, context, _) =>
            {
                operation.Description = "Ends the current session immediately. Accepts either a refresh cookie with HTTPS and the configured Origin header, or one validated Bearer token with no refresh cookie. Optional Eym-Session-Id requests targeted browser logout confirmation (204 with Eym-Session-Id on confirmed termination, or 409 logout_unconfirmed if still active without matching cookie).";
                AddSessionIdRequestHeader(operation);
                if (operation.Responses?.TryGetValue("204", out var existing) == true && existing is OpenApiResponse noContent)
                {
                    noContent.Headers ??= new Dictionary<string, IOpenApiHeader>();
                    noContent.Headers[SessionIdHeader] = new OpenApiHeader
                    {
                        Description = "Confirmed canonical session family UUID when targeted logout succeeds.",
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
                    };
                }
                operation.Security =
                [
                    new OpenApiSecurityRequirement(),
                    new OpenApiSecurityRequirement
                    {
                        [new OpenApiSecuritySchemeReference("Bearer", context.Document)] = []
                    }
                ];
                return Task.CompletedTask;
            });
    }

    private static void AddAttemptIdRequestHeader(OpenApiOperation operation, bool required)
    {
        operation.Parameters ??= new List<IOpenApiParameter>();
        operation.Parameters.Add(new OpenApiParameter
        {
            Name = AttemptIdHeader,
            In = ParameterLocation.Header,
            Required = required,
            Description = "Canonical prepared login attempt UUID.",
            Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
        });
    }

    private static void AddSessionIdRequestHeader(OpenApiOperation operation)
    {
        operation.Parameters ??= new List<IOpenApiParameter>();
        operation.Parameters.Add(new OpenApiParameter
        {
            Name = SessionIdHeader,
            In = ParameterLocation.Header,
            Required = false,
            Description = "Optional canonical session family UUID to pin replacement, refresh, or targeted logout.",
            Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
        });
    }

    private static void AddSessionGrantResponseHeaders(OpenApiOperation operation, string status)
    {
        if (operation.Responses?.TryGetValue(status, out var existing) != true || existing is not OpenApiResponse response)
            return;

        response.Headers ??= new Dictionary<string, IOpenApiHeader>();
        response.Headers[SessionIdHeader] = new OpenApiHeader
        {
            Description = "Canonical session family UUID.",
            Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" }
        };
        response.Headers[SessionExpiresAtHeader] = new OpenApiHeader
        {
            Description = "Original ISO 8601 UTC deadline of the renewable session family.",
            Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "date-time" }
        };
    }
}

internal sealed class AccessSessionEndpoints(
    SessionTokenIssuer issuer,
    IAccessSessionLifecycleStore lifecycle,
    AccessRenewalSettings settings,
    TimeProvider clock,
    IHttpContextAccessor http)
{
    private const string CookieName = "__Host-EymRefresh";
    private const string ScopedCookiePrefix = "__Host-EymRefresh-";
    private const string AttemptCookiePrefix = "__Host-EymLoginAttempt-";
    private const int CanonicalRefreshLength = 43;
    private const int PrepareWindowLimit = 240;
    private static readonly TimeSpan PrepareWindow = TimeSpan.FromMinutes(1);
    private static readonly ConcurrentDictionary<string, Queue<long>> PrepareRateBuckets = new(StringComparer.Ordinal);

    public async Task<Results<StatusCodeHttpResult, ProblemHttpResult>> PrepareLoginAttempt(CancellationToken ct)
    {
        var context = http.HttpContext!;
        NoStore(context);
        if (!HasTrustedOrigin(context.Request))
            return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

        if (context.Request.Headers.Authorization.Count > 0 || await HasBodyAsync(context.Request, ct))
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        if (!TryAcquirePrepareRateSlot(context))
            return TypedResults.StatusCode(StatusCodes.Status429TooManyRequests);

        var prepared = await issuer.PrepareLoginAttemptAsync(ct);
        context.Response.Headers[AccessSessionApi.AttemptIdHeader] = prepared.AttemptId.ToString("D");
        AppendCookie(context.Response, AttemptCookieName(prepared.AttemptId), prepared.AttemptSecret, prepared.IssuanceExpiresAt);
        return TypedResults.StatusCode(StatusCodes.Status201Created);
    }

    public async Task<Results<NoContent, StatusCodeHttpResult>> CloseLoginAttempt(CancellationToken ct)
    {
        var context = http.HttpContext!;
        NoStore(context);
        if (await HasBodyAsync(context.Request, ct) || context.Request.Headers.Authorization.Count > 0)
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        if (!HasTrustedOrigin(context.Request))
            return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

        if (!TryReadCanonicalGuidHeader(context.Request, AccessSessionApi.AttemptIdHeader, out var attemptId) ||
            attemptId is not { } targetAttemptId)
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        var attemptCookieName = AttemptCookieName(targetAttemptId);
        var attemptCookie = ReadNamedCookie(context.Request, attemptCookieName);
        if (attemptCookie.Kind is CookieReadKind.Malformed or CookieReadKind.Duplicate)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        var candidateRefreshDigests = ReadAllValidRefreshDigests(context.Request);
        var closed = await lifecycle.CloseLoginAttemptAsync(
            targetAttemptId,
            attemptCookie.Kind == CookieReadKind.Valid ? attemptCookie.Digest : null,
            candidateRefreshDigests,
            ct);

        if (closed.Outcome == TargetedSessionRevocationOutcome.Unconfirmed)
            throw new CatalogException("logout_unconfirmed");

        if (closed.ClearAttemptCookie)
            DeleteCookie(context.Response, attemptCookieName);

        if (closed.IssuedFamilyIdToClear is { } issuedFamilyId)
            DeleteCookie(context.Response, ScopedRefreshCookieName(issuedFamilyId));

        context.Response.Headers[AccessSessionApi.AttemptIdHeader] = targetAttemptId.ToString("D");
        return TypedResults.NoContent();
    }

    public async Task<Results<Ok<LoginResponse>, StatusCodeHttpResult, JsonHttpResult<ProblemDetails>>> Login(LoginRequest request, CancellationToken ct)
    {
        var context = http.HttpContext!;
        NoStore(context);
        if (!HasTrustedOrigin(context.Request))
            return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

        if (!TryReadCanonicalGuidHeader(context.Request, AccessSessionApi.AttemptIdHeader, out var attemptId) ||
            !TryReadCanonicalGuidHeader(context.Request, AccessSessionApi.SessionIdHeader, out var priorSessionId))
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        CookieRead attemptCookie = new(CookieReadKind.Missing, null);
        if (attemptId is { } targetAttemptId)
            attemptCookie = ReadNamedCookie(context.Request, AttemptCookieName(targetAttemptId));

        // Credential-first verification: never revoke any family before verifying credentials.
        VerifiedAccount account;
        try
        {
            account = await issuer.VerifyCredentialsAsync(request.Body.Username, request.Body.Password, ct);
        }
        catch (CatalogException ex) when (ex.Code == "invalid_credentials" && attemptId is { } rejectedAttemptId)
        {
            if (attemptCookie.Kind == CookieReadKind.Valid)
            {
                try
                {
                    var closed = await lifecycle.TryCloseUnusedAttemptOnRejectionAsync(
                        rejectedAttemptId,
                        attemptCookie.Digest!,
                        ct);
                    if (closed)
                        context.Response.Headers[AccessSessionApi.AttemptClosedHeader] = rejectedAttemptId.ToString("D");
                }
                catch (OperationCanceledException) when (ct.IsCancellationRequested || context.RequestAborted.IsCancellationRequested)
                {
                    throw;
                }
                catch (Exception) when (!ct.IsCancellationRequested && !context.RequestAborted.IsCancellationRequested)
                {
                    // Credentials are already definitively rejected; when terminal verification fails
                    // with a recoverable error, return the generic 401 without a terminal receipt.
                }
            }

            return InvalidCredentialsProblem(context);
        }

        if (attemptId is not null && attemptCookie.Kind != CookieReadKind.Valid)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        // Resolve optional prior refresh proof without failing login if missing/malformed/mismatched.
        byte[]? priorRefreshDigest = null;
        string? priorCookieName = null;
        if (priorSessionId is { } pinnedPriorId)
        {
            var scopedName = ScopedRefreshCookieName(pinnedPriorId);
            var scopedPrior = ReadNamedCookie(context.Request, scopedName);
            if (scopedPrior.Kind == CookieReadKind.Valid)
            {
                priorRefreshDigest = scopedPrior.Digest;
                priorCookieName = scopedName;
            }
            else if (scopedPrior.Kind == CookieReadKind.Missing)
            {
                var fixedPrior = ReadNamedCookie(context.Request, CookieName);
                if (fixedPrior.Kind == CookieReadKind.Valid)
                {
                    priorRefreshDigest = fixedPrior.Digest;
                    priorCookieName = CookieName;
                }
            }
        }
        else if (attemptId is null)
        {
            var fixedPrior = ReadNamedCookie(context.Request, CookieName);
            if (fixedPrior.Kind == CookieReadKind.Valid)
            {
                priorRefreshDigest = fixedPrior.Digest;
                priorCookieName = CookieName;
            }
        }

        var outcome = await issuer.IssueRenewableForVerifiedAccountAsync(
            account,
            attemptId,
            attemptCookie.Kind == CookieReadKind.Valid ? attemptCookie.Digest : null,
            priorSessionId,
            priorRefreshDigest,
            ct);

        if (outcome.Outcome != OpenRenewableOutcome.Issued || outcome.Grant is not { } grant)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        var issuedCookieName = attemptId is not null
            ? ScopedRefreshCookieName(grant.FamilyId)
            : CookieName;

        AppendSessionMetadata(context.Response, grant.FamilyId, grant.FamilyExpiresAt);
        AppendCookie(context.Response, issuedCookieName, grant.RefreshToken, grant.FamilyExpiresAt);

        if (grant.PriorFamilyRevoked &&
            priorCookieName is not null &&
            !string.Equals(priorCookieName, issuedCookieName, StringComparison.Ordinal))
        {
            DeleteCookie(context.Response, priorCookieName);
        }

        return TypedResults.Ok(grant.Response);
    }

    public async Task<Results<Ok<LoginResponse>, StatusCodeHttpResult>> Refresh(CancellationToken ct)
    {
        var context = http.HttpContext!;
        NoStore(context);
        if (!HasTrustedOrigin(context.Request))
            return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

        if (context.Request.Headers.Authorization.Count > 0 || await HasBodyAsync(context.Request, ct))
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        if (!TryReadCanonicalGuidHeader(context.Request, AccessSessionApi.SessionIdHeader, out var targetSessionId))
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        var (cookie, selectedCookieName) = SelectRefreshCookie(context.Request, targetSessionId);
        if (cookie.Kind != CookieReadKind.Valid || selectedCookieName is null)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        var grant = await issuer.RefreshAsync(cookie.Digest!, targetSessionId, ct);
        if (grant is null)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        AppendSessionMetadata(context.Response, grant.FamilyId, grant.FamilyExpiresAt);
        AppendCookie(context.Response, selectedCookieName, grant.RefreshToken, grant.FamilyExpiresAt);
        return TypedResults.Ok(grant.Response);
    }

    public async Task<Results<NoContent, StatusCodeHttpResult>> Logout(CancellationToken ct)
    {
        var context = http.HttpContext!;
        NoStore(context);
        if (await HasBodyAsync(context.Request, ct))
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        if (context.Request.Headers.Origin.Count > 0 && !HasTrustedOrigin(context.Request))
            return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

        if (!TryReadCanonicalGuidHeader(context.Request, AccessSessionApi.SessionIdHeader, out var targetSessionId))
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        var hasAuthorization = context.Request.Headers.Authorization.Count > 0;
        if (targetSessionId is { } familyId)
        {
            if (hasAuthorization)
                return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

            if (!HasTrustedOrigin(context.Request))
                return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

            var (selectedCookie, selectedCookieName) = SelectRefreshCookie(context.Request, familyId);
            if (selectedCookie.Kind is CookieReadKind.Malformed or CookieReadKind.Duplicate)
                return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

            var targeted = await lifecycle.RevokeTargetedAsync(
                familyId,
                selectedCookie.Kind == CookieReadKind.Valid ? selectedCookie.Digest : null,
                ct);
            if (targeted.Outcome == TargetedSessionRevocationOutcome.Unconfirmed)
                throw new CatalogException("logout_unconfirmed");

            if (targeted.ClearCookie && selectedCookieName is not null)
                DeleteCookie(context.Response, selectedCookieName);

            context.Response.Headers[AccessSessionApi.SessionIdHeader] = familyId.ToString("D");
            return TypedResults.NoContent();
        }

        var fixedCookie = ReadNamedCookie(context.Request, CookieName);
        if (hasAuthorization && fixedCookie.Kind != CookieReadKind.Missing)
            return TypedResults.StatusCode(StatusCodes.Status400BadRequest);

        if (hasAuthorization)
        {
            var verified = context.Features.Get<IVerifiedAccessSessionFeature>();
            if (verified is null)
            {
                context.Response.Headers.WWWAuthenticate = JwtBearerDefaults.AuthenticationScheme;
                return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);
            }

            var bearerOutcome = await lifecycle.RevokeByAccessDigestAsync(verified.Digest, ct);
            if (bearerOutcome == SessionRevocationOutcome.NotFound)
            {
                context.Response.Headers.WWWAuthenticate = JwtBearerDefaults.AuthenticationScheme;
                return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);
            }

            return TypedResults.NoContent();
        }

        if (!HasTrustedOrigin(context.Request))
            return TypedResults.StatusCode(StatusCodes.Status403Forbidden);

        if (fixedCookie.Kind == CookieReadKind.Missing)
            return TypedResults.NoContent();

        if (fixedCookie.Kind != CookieReadKind.Valid)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        var cookieOutcome = await lifecycle.RevokeByRefreshDigestAsync(fixedCookie.Digest!, ct);
        if (cookieOutcome == SessionRevocationOutcome.NotFound)
            return TypedResults.StatusCode(StatusCodes.Status401Unauthorized);

        DeleteCookie(context.Response, CookieName);
        return TypedResults.NoContent();
    }

    private bool TryAcquirePrepareRateSlot(HttpContext context)
    {
        var key = context.Connection.RemoteIpAddress?.ToString() ?? "local";
        var nowTicks = clock.GetUtcNow().UtcTicks;
        var cutoff = nowTicks - PrepareWindow.Ticks;
        var queue = PrepareRateBuckets.GetOrAdd(key, static _ => new Queue<long>());
        lock (queue)
        {
            while (queue.Count > 0 && queue.Peek() <= cutoff)
                queue.Dequeue();
            if (queue.Count >= PrepareWindowLimit)
                return false;
            queue.Enqueue(nowTicks);
            return true;
        }
    }

    private static JsonHttpResult<ProblemDetails> InvalidCredentialsProblem(HttpContext context)
    {
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status401Unauthorized,
            Type = "/problems/invalid_credentials",
            Title = "The credentials are not valid."
        };
        problem.Extensions["code"] = "invalid_credentials";
        problem.Extensions["traceId"] = context.Items[CatalogProblemHandler.TraceItem] as string ?? context.TraceIdentifier;
        return TypedResults.Json(
            problem,
            contentType: "application/problem+json",
            statusCode: StatusCodes.Status401Unauthorized);
    }

    private static (CookieRead Cookie, string? CookieName) SelectRefreshCookie(HttpRequest request, Guid? targetSessionId)
    {
        if (targetSessionId is { } familyId)
        {
            var scopedName = ScopedRefreshCookieName(familyId);
            var scoped = ReadNamedCookie(request, scopedName);
            if (scoped.Kind != CookieReadKind.Missing)
                return (scoped, scopedName);

            var legacy = ReadNamedCookie(request, CookieName);
            return (legacy, legacy.Kind == CookieReadKind.Missing ? null : CookieName);
        }

        var fixedRead = ReadNamedCookie(request, CookieName);
        return (fixedRead, fixedRead.Kind == CookieReadKind.Missing ? null : CookieName);
    }

    private static string ScopedRefreshCookieName(Guid familyId) => ScopedCookiePrefix + familyId.ToString("D");

    private static string AttemptCookieName(Guid attemptId) => AttemptCookiePrefix + attemptId.ToString("D");

    private static bool TryReadCanonicalGuidHeader(HttpRequest request, string headerName, out Guid? value)
    {
        if (!request.Headers.TryGetValue(headerName, out var values) || values.Count == 0)
        {
            value = null;
            return true;
        }

        if (values.Count != 1)
        {
            value = null;
            return false;
        }

        var raw = values[0];
        if (string.IsNullOrEmpty(raw) ||
            !Guid.TryParseExact(raw, "D", out var parsed) ||
            parsed == Guid.Empty ||
            !string.Equals(parsed.ToString("D"), raw, StringComparison.Ordinal))
        {
            value = null;
            return false;
        }

        value = parsed;
        return true;
    }

    private static void AppendSessionMetadata(HttpResponse response, Guid familyId, DateTimeOffset familyExpiresAt)
    {
        response.Headers[AccessSessionApi.SessionIdHeader] = familyId.ToString("D");
        response.Headers[AccessSessionApi.SessionExpiresAtHeader] =
            familyExpiresAt.ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture);
    }

    private bool HasTrustedOrigin(HttpRequest request)
    {
        if (!settings.Enabled || settings.PublicOrigin is null || !request.IsHttps)
            return false;

        var origins = request.Headers.Origin;
        return origins.Count == 1 && string.Equals(origins[0], settings.PublicOrigin, StringComparison.Ordinal);
    }

    private static async Task<bool> HasBodyAsync(HttpRequest request, CancellationToken ct)
    {
        if (request.ContentLength is > 0)
            return true;

        if (request.ContentLength == 0 || !request.Body.CanRead)
            return false;

        var bodyDetection = request.HttpContext.Features.Get<IHttpRequestBodyDetectionFeature>();
        if (bodyDetection is not null)
        {
            if (!bodyDetection.CanHaveBody)
                return false;
        }
        else if (request.Headers.TransferEncoding.Count == 0)
        {
            return false;
        }

        var probe = new byte[1];
        return await request.Body.ReadAsync(probe.AsMemory(0, 1), ct) > 0;
    }

    private static List<byte[]> ReadAllValidRefreshDigests(HttpRequest request)
    {
        var digests = new List<byte[]>();
        foreach (var header in request.Headers.Cookie)
        {
            if (string.IsNullOrEmpty(header))
                continue;

            foreach (var part in header.Split(';'))
            {
                var trimmed = part.Trim();
                if (trimmed.Length == 0)
                    continue;

                var equals = trimmed.IndexOf('=');
                if (equals <= 0)
                    continue;

                var name = trimmed[..equals].Trim();
                if (!string.Equals(name, CookieName, StringComparison.Ordinal) &&
                    !name.StartsWith(ScopedCookiePrefix, StringComparison.Ordinal))
                    continue;

                var rawValue = trimmed[(equals + 1)..].Trim();
                if (TryDecodeCanonicalSecret(rawValue, out var digest))
                    digests.Add(digest);
            }
        }
        return digests;
    }

    private static CookieRead ReadNamedCookie(HttpRequest request, string targetCookieName)
    {
        string? matchedValue = null;
        var count = 0;
        foreach (var header in request.Headers.Cookie)
        {
            if (string.IsNullOrEmpty(header))
                continue;

            foreach (var part in header.Split(';'))
            {
                var trimmed = part.Trim();
                if (trimmed.Length == 0)
                    continue;

                var equals = trimmed.IndexOf('=');
                if (equals <= 0)
                    continue;

                var name = trimmed[..equals].Trim();
                if (!string.Equals(name, targetCookieName, StringComparison.Ordinal))
                    continue;

                count++;
                if (count > 1)
                    return new CookieRead(CookieReadKind.Duplicate, null);

                matchedValue = trimmed[(equals + 1)..].Trim();
            }
        }

        if (count == 0)
            return new CookieRead(CookieReadKind.Missing, null);

        if (!TryDecodeCanonicalSecret(matchedValue, out var digest))
            return new CookieRead(CookieReadKind.Malformed, null);

        return new CookieRead(CookieReadKind.Valid, digest);
    }

    private static bool TryDecodeCanonicalSecret(string? matchedValue, out byte[] digest)
    {
        digest = [];
        if (matchedValue is null || matchedValue.Length != CanonicalRefreshLength)
            return false;

        foreach (var ch in matchedValue)
        {
            var allowed = ch is (>= 'A' and <= 'Z') or (>= 'a' and <= 'z') or (>= '0' and <= '9') or '-' or '_';
            if (!allowed)
                return false;
        }

        byte[] decoded;
        try
        {
            decoded = WebEncoders.Base64UrlDecode(matchedValue);
        }
        catch (FormatException)
        {
            return false;
        }

        if (decoded.Length != 32 || !string.Equals(WebEncoders.Base64UrlEncode(decoded), matchedValue, StringComparison.Ordinal))
            return false;

        digest = SHA256.HashData(decoded);
        return true;
    }

    private static void AppendCookie(HttpResponse response, string cookieName, string value, DateTimeOffset expiresAt) =>
        response.Cookies.Append(cookieName, value, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.Strict,
            Path = "/",
            Expires = expiresAt,
            IsEssential = true
        });

    private static void DeleteCookie(HttpResponse response, string cookieName) =>
        response.Cookies.Delete(cookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.Strict,
            Path = "/",
            IsEssential = true
        });

    private static void NoStore(HttpContext context) =>
        context.Response.Headers.CacheControl = "no-store";

    private enum CookieReadKind
    {
        Missing,
        Valid,
        Malformed,
        Duplicate
    }

    private readonly record struct CookieRead(CookieReadKind Kind, byte[]? Digest);
}
