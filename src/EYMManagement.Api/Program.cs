using System.Diagnostics;
using System.Text.Json.Serialization;
using EYMManagement.Api.Access;
using EYMManagement.Api.Catalog;
using EYMManagement.Api.Dashboards;
using EYMManagement.Api.Errors;
using EYMManagement.Api.Security;
using EYMManagement.Application;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Primitives;
using Serilog;
using Serilog.Filters;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Services.AddSerilog((_, logging) => logging
    .Filter.ByIncludingOnly(entry => Matching.FromSource("Serilog.AspNetCore.CatalogRequests")(entry) ||
        Matching.FromSource<CatalogProblemHandler>()(entry))
    .WriteTo.Console(outputTemplate: "[{Level:u3}] {Message:lj}{NewLine}{Exception}"));
builder.Services.AddApplication();
builder.Services.AddInfrastructure(provider =>
    provider.GetRequiredService<IConfiguration>().GetConnectionString("Catalog"));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentActor, CurrentActor>();
builder.Services.AddAccessAuthorization();
builder.Services.AddScoped<SessionTokenIssuer>();
builder.Services.AddAccessEndpoints();
builder.Services.AddCatalogEndpoints();
builder.Services.AddCatalogOpenApi();
var dataProtection = builder.Services.AddDataProtection()
    .SetApplicationName(builder.Configuration["DataProtection:ApplicationName"] ?? "EYMManagement.Catalog");
var dataProtectionKeys = builder.Configuration["DataProtection:KeyPath"];
if (!string.IsNullOrWhiteSpace(dataProtectionKeys))
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeys));
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNameCaseInsensitive = false;
    options.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
    options.SerializerOptions.AllowDuplicateProperties = false;
});

var app = builder.Build();
try
{
    _ = app.Services.GetRequiredService<AccessJwtSettings>();
    _ = app.Services.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>().Get(JwtBearerDefaults.AuthenticationScheme);
}
catch (Exception)
{
    // Parsers include the supplied text in the exception. Exit here so that text never reaches the console.
    Console.Error.WriteLine(
        "JWT configuration is invalid. Check the AccessJwt issuer, audience, and signing key before starting the service.");
    return 1;
}

try
{
    _ = app.Services.GetRequiredService<AccessRenewalSettings>();
}
catch (Exception)
{
    Console.Error.WriteLine(
        "Access renewal configuration is invalid. Check AccessRenewal PublicOrigin and Epoch before starting the service.");
    return 1;
}

await using (var scope = app.Services.CreateAsyncScope())
{
    var catalog = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
    try
    {
        _ = scope.ServiceProvider.GetRequiredService<IChildImportTemplates>();
        _ = scope.ServiceProvider.GetRequiredService<IChildExportTemplates>();
        _ = scope.ServiceProvider.GetRequiredService<ICatalogWorkbookTemplates>();
    }
    catch (Exception)
    {
        Console.Error.WriteLine("The published template bundle is invalid.");
        return 1;
    }

    try
    {
        await catalog.InitializeAsync();
        await scope.ServiceProvider.GetRequiredService<IAccessBootstrap>().EnsureAsync(CancellationToken.None);
        await scope.ServiceProvider.GetRequiredService<IChildImportMaintenance>().PruneAsync(CancellationToken.None);
        var clock = scope.ServiceProvider.GetRequiredService<TimeProvider>();
        await scope.ServiceProvider.GetRequiredService<ICatalogImportReceipts>().PruneAsync(clock.GetUtcNow(), CancellationToken.None);
    }
    catch (Exception)
    {
        Console.Error.WriteLine(
            "Catalog database initialization failed. Check SQL Server connectivity, permissions, and migration state.");
        return 1;
    }
}

app.Use(async (context, next) =>
{
    var traceId = Guid.NewGuid().ToString("D");
    context.Items[CatalogProblemHandler.TraceItem] = traceId;
    var path = context.Request.Path.Value ?? "";
    if (WorkbookRoute(path) || AccessRoute(path) || QrRoute(path) || AttendanceReportingRoute(path) ||
        path.StartsWith("/api/dashboards/", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
    }
    var timer = Stopwatch.StartNew();
    try
    {
        await next(context);
    }
    finally
    {
        var status = context.RequestAborted.IsCancellationRequested && !context.Response.HasStarted
            ? StatusCodes.Status499ClientClosedRequest
            : context.Response.StatusCode;
        var logger = context.RequestServices.GetRequiredService<Serilog.ILogger>();
        logger.ForContext("SourceContext", "Serilog.AspNetCore.CatalogRequests")
            .Information("HTTP {Method} {Path} returned {Status} in {ElapsedMilliseconds} ms. TraceId {TraceId}",
                context.Request.Method, RouteTemplate(context), status,
                timer.Elapsed.TotalMilliseconds, traceId);
    }
});
app.UseMiddleware<CatalogProblemHandler>();
app.UseStatusCodePages(CatalogProblemHandler.WriteEmptyAsync);
app.Use(async (context, next) =>
{
    var path = context.Request.Path.Value ?? "";
    if ((HttpMethods.IsGet(context.Request.Method) || HttpMethods.IsHead(context.Request.Method)) &&
        !path.Equals("/api", StringComparison.OrdinalIgnoreCase) &&
        !path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase) &&
        !path.StartsWith("/openapi", StringComparison.OrdinalIgnoreCase) &&
        !Path.HasExtension(path) &&
        app.Environment.WebRootFileProvider.GetFileInfo("index.html").Exists)
    {
        context.Request.Path = "/index.html";
    }

    await next(context);
});
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.Use(async (context, next) =>
{
    if (!context.Request.IsHttps && context.GetEndpoint()?.Metadata.GetMetadata<HttpsRequiredBeforeBodyBinding>() is not null)
        throw new CatalogException("forbidden");

    const long maxQrJsonBodyBytes = 8 * 1024;
    if (QrJsonWriteRoute(context.Request.Path.Value?.TrimEnd('/') ?? "", context.Request.Method))
    {
        context.Items[CatalogProblemHandler.QrBodyLimitItem] = true;
        if (context.Request.ContentLength is > maxQrJsonBodyBytes)
            throw new CatalogException("request_too_large");

        var maxBody = context.Features.Get<IHttpMaxRequestBodySizeFeature>();
        if (maxBody is { IsReadOnly: false })
            maxBody.MaxRequestBodySize = maxQrJsonBodyBytes;

        context.Request.Body = new BoundedReadStream(context.Request.Body, maxQrJsonBodyBytes);
    }

    await next(context);
});
if (app.Environment.IsDevelopment())
    app.MapOpenApi();
app.MapAccess();
app.MapCatalog();
app.MapDashboards();
// The DI composite receives these sources when the host builds the pipeline, so registration must read the route builder.
try
{
    var dataSources = ((IEndpointRouteBuilder)app).DataSources;
    var preparedSessionRoutes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "/api/access/session/login-attempt",
        "/api/access/session/login-attempt/close"
    };
    var seenPreparedRoutes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    var applicationLeaveMethods = new HashSet<string>(StringComparer.Ordinal);
    var remainingEndpoints = new List<Endpoint>();
    foreach (var endpoint in dataSources.SelectMany(source => source.Endpoints))
    {
        if (endpoint is RouteEndpoint routeEndpoint)
        {
            var routeText = "/" + (routeEndpoint.RoutePattern.RawText ?? "").Trim('/');
            if (routeText.Equals("/api/catalog" + AttendanceLeaveEndpoints.Resource, StringComparison.OrdinalIgnoreCase) &&
                routeEndpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods is [("GET" or "PUT") and var leaveMethod])
            {
                if (!applicationLeaveMethods.Add(leaveMethod) ||
                    routeEndpoint.Metadata.GetMetadata<AttendanceLeaveEndpoints.ApplicationLeavePermission>() is null ||
                    routeEndpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null ||
                    routeEndpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().All(data => data.Policy != AccessAuthorization.AuthenticatedPolicy))
                    throw new InvalidOperationException("Leave state and versioned writes require authentication and an application permission check.");
                continue;
            }
            if (preparedSessionRoutes.Contains(routeText))
            {
                var anonymous = routeEndpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null;
                var methods = routeEndpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods;
                var isPostOnly = methods is { Count: 1 } &&
                    string.Equals(methods[0], HttpMethods.Post, StringComparison.OrdinalIgnoreCase);
                var hasMetadata = routeEndpoint.Metadata.GetMetadata<AccessSessionEndpointMetadata>() is not null;
                if (!anonymous || !isPostOnly || !hasMetadata)
                    throw new InvalidOperationException("Prepared session route must declare POST, anonymous, and session endpoint metadata.");
                seenPreparedRoutes.Add(routeText);
                continue;
            }
        }
        remainingEndpoints.Add(endpoint);
    }
    if (seenPreparedRoutes.Count != preparedSessionRoutes.Count)
        throw new InvalidOperationException("Prepared session routes were not available for authorization validation.");
    if (!applicationLeaveMethods.SetEquals(["GET", "PUT"]))
        throw new InvalidOperationException("The leave state or versioned write route was not registered.");
    AccessAuthorization.ValidateEndpoints([new StaticEndpointDataSource(remainingEndpoints)]);
}
catch (InvalidOperationException)
{
    Console.Error.WriteLine(
        "Route authorization registration failed. Check endpoint authorization metadata before starting the service.");
    return 1;
}

app.Run();
return 0;

// The static route template of the matched endpoint, never the raw path, so logs hold no identifiers or values.
static string RouteTemplate(HttpContext context)
{
    if (context.GetEndpoint() is not RouteEndpoint { RoutePattern.RawText: { Length: > 0 } text })
        return "unmatched";

    // Route groups with an empty route can leave a terminal slash on the generated pattern text.
    var template = text.Length > 1 ? text.TrimEnd('/') : text;
    return template.Length == 0 ? "/" : template;
}

static bool AttendanceReportingRoute(string path) =>
    path.StartsWith("/api/catalog/reports/catechist-attendance", StringComparison.OrdinalIgnoreCase) ||
    path.StartsWith("/api/catalog/catechist-attendance/lessons/", StringComparison.OrdinalIgnoreCase) &&
    path.Contains("/leave/", StringComparison.OrdinalIgnoreCase);

static bool AccessRoute(string path) =>
    path.Equals("/api/access", StringComparison.OrdinalIgnoreCase) ||
    path.StartsWith("/api/access/", StringComparison.OrdinalIgnoreCase);

static bool QrRoute(string path) =>
    path.Equals("/api/catalog/catechist-qr", StringComparison.OrdinalIgnoreCase) ||
    path.StartsWith("/api/catalog/catechist-qr/", StringComparison.OrdinalIgnoreCase) ||
    path.Equals("/api/catalog/qr-attendance", StringComparison.OrdinalIgnoreCase) ||
    path.StartsWith("/api/catalog/qr-attendance/", StringComparison.OrdinalIgnoreCase);

static bool QrJsonWriteRoute(string path, string method) =>
    HttpMethods.IsPost(method) &&
    (path.Equals("/api/catalog/catechist-qr/issue", StringComparison.OrdinalIgnoreCase) ||
     path.Equals("/api/catalog/catechist-qr/export", StringComparison.OrdinalIgnoreCase) ||
     (path.StartsWith("/api/catalog/qr-attendance/lessons/", StringComparison.OrdinalIgnoreCase) &&
      path.EndsWith("/scan", StringComparison.OrdinalIgnoreCase)));

static bool WorkbookRoute(string path)
{
    if (path.Contains("/children/import/", StringComparison.OrdinalIgnoreCase) ||
        path.Contains("/children/export/", StringComparison.OrdinalIgnoreCase))
        return true;
    foreach (var screen in new[] { "classrooms", "catechists" })
    {
        if (path.StartsWith($"/api/catalog/{screen}/import/", StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith($"/api/catalog/{screen}/export/", StringComparison.OrdinalIgnoreCase))
            return true;
    }
    return false;
}

public partial class Program;

file sealed class StaticEndpointDataSource(IReadOnlyList<Endpoint> endpoints) : EndpointDataSource
{
    public override IReadOnlyList<Endpoint> Endpoints => endpoints;
    public override IChangeToken GetChangeToken() => Microsoft.Extensions.FileProviders.NullChangeToken.Singleton;
}

file sealed class BoundedReadStream(Stream inner, long maxBytes) : Stream
{
    private long totalRead;
    public override bool CanRead => inner.CanRead;
    public override bool CanSeek => false;
    public override bool CanWrite => false;
    public override long Length => throw new NotSupportedException();
    public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
    public override void Flush() => inner.Flush();
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

    public override int Read(byte[] buffer, int offset, int count)
    {
        var read = inner.Read(buffer, offset, count);
        EnsureWithinLimit(read);
        return read;
    }

    public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
    {
        var read = await inner.ReadAsync(buffer, cancellationToken);
        EnsureWithinLimit(read);
        return read;
    }

    private void EnsureWithinLimit(int read)
    {
        totalRead += read;
        if (totalRead > maxBytes)
            throw new CatalogException("request_too_large");
    }
}
