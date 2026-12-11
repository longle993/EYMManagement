using System.Diagnostics;
using System.Text.Json.Serialization;
using EYMManagement.Api.Catalog;
using EYMManagement.Api.Errors;
using EYMManagement.Api.Security;
using EYMManagement.Application;
using EYMManagement.Application.Abstractions;
using EYMManagement.Infrastructure;
using EYMManagement.Infrastructure.Persistence;
using Serilog;
using Serilog.Filters;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Services.AddSerilog((_, logging) => logging
    .Filter.ByIncludingOnly(entry => Matching.FromSource("Serilog.AspNetCore.CatalogRequests")(entry) ||
        Matching.FromSource<CatalogProblemHandler>()(entry))
    .WriteTo.Console());
builder.Services.AddApplication();
builder.Services.AddInfrastructure(provider =>
    provider.GetRequiredService<IConfiguration>().GetConnectionString("Catalog"));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentActor, CurrentActor>();
builder.Services.AddCatalogAuthorization();
builder.Services.AddCatalogEndpoints();
builder.Services.AddCatalogOpenApi();
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNameCaseInsensitive = false;
    options.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
    options.SerializerOptions.AllowDuplicateProperties = false;
});

var app = builder.Build();
_ = app.Services.GetRequiredService<CatalogAuthOptions>();
await using (var scope = app.Services.CreateAsyncScope())
{
    var catalog = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
    try
    {
        await catalog.InitializeAsync();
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
                context.Request.Method, context.Request.Path.Value, status,
                timer.Elapsed.TotalMilliseconds, Activity.Current?.Id ?? context.TraceIdentifier);
    }
});
app.UseMiddleware<CatalogProblemHandler>();
app.UseStatusCodePages(CatalogProblemHandler.WriteEmptyAsync);
app.UseAuthentication();
app.UseAuthorization();
if (app.Environment.IsDevelopment())
    app.MapOpenApi();
app.MapCatalog();
app.Run();
return 0;

public partial class Program;
