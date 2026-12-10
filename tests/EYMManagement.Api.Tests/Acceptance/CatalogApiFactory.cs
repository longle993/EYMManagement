using System.Net.Http.Headers;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace EYMManagement.Api.Tests.Acceptance;

internal sealed class CatalogApiFactory(
    bool configureIssuer = true,
    string environment = "Production",
    bool configureAuthority = true,
    bool configureAudience = true,
    bool exposeSigningKeys = true) : WebApplicationFactory<Program>
{
    private readonly DirectoryInfo _directory = Directory.CreateTempSubdirectory("eym-catalog-");
    private int _disposed;

    public TestIssuer Issuer { get; } = new();
    public string DatabasePath => Path.Combine(_directory.FullName, "catalog.db");

    public HttpClient CreateAuthorizedClient(string subject = "admin")
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Issuer.Token(subject));
        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.ConfigureAppConfiguration((_, config) =>
        {
            var connection = new SqliteConnectionStringBuilder
            {
                DataSource = DatabasePath,
                Pooling = false,
                ForeignKeys = true
            };
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Catalog"] = connection.ToString(),
                ["CatalogAuth:Authority"] = configureIssuer && configureAuthority ? TestIssuer.Authority : null,
                ["CatalogAuth:Audience"] = configureIssuer && configureAudience ? TestIssuer.Audience : null
            });
        });
        builder.ConfigureTestServices(services =>
        {
            services.Configure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
            {
                options.BackchannelHttpHandler = Issuer.CreateBackchannel(exposeSigningKeys);
            });
        });
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        if (Interlocked.Exchange(ref _disposed, 1) == 0)
        {
            Issuer.Dispose();
            _directory.Delete(recursive: true);
        }
    }
}
