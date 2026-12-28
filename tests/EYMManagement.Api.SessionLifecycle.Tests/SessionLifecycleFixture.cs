using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Net.Http.Headers;

namespace EYMManagement.Api.SessionLifecycle.Tests;

internal sealed class SessionLifecycleFixture : IDisposable
{
    internal const string Origin = "https://localhost";
    internal const string CookieName = "__Host-EymRefresh";
    internal const string Prefix = "/api/access/session";
    internal const string Login = Prefix + "/login";
    internal const string Refresh = Prefix + "/refresh";
    internal const string Logout = Prefix + "/logout";
    internal const string Me = "/api/access/me";
    internal const string Epoch = "a6b0a4f9-04a5-48da-b409-a295835019d6";
    internal static readonly DateTimeOffset Start = new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    private readonly WebApplicationFactory<Program> _host;

    internal CatalogApiFactory Factory { get; }
    internal AdjustableClock Clock { get; } = new(Start);
    internal HttpClient Client { get; }

    internal SessionLifecycleFixture(bool enabled = true, CatalogDatabaseOwner? database = null,
        ResponseBarrier? barrier = null, string epoch = Epoch, SessionLog? log = null)
    {
        Factory = new CatalogApiFactory(environment: "Development", database: database,
            extraConfiguration: new Dictionary<string, string?>
            {
                ["AccessRenewal:PublicOrigin"] = enabled ? Origin : null,
                ["AccessRenewal:Epoch"] = enabled ? epoch : null,
            });
        _host = Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock));
            if (barrier is not null)
                services.AddSingleton<IStartupFilter>(barrier);
            if (log is not null)
            {
                services.RemoveAll<Serilog.ILogger>();
                services.AddSingleton<Serilog.ILogger>(_ => new Serilog.LoggerConfiguration().WriteTo.Sink(log).CreateLogger());
            }
        }));
        Client = CatalogApiFactory.OpenClient(_host);
    }

    internal Task<HttpResponseMessage> SignInAsync(string path = Login, string? origin = Origin) =>
        SendAsync(HttpMethod.Post, path, origin: origin, body: JsonContent.Create(new
        {
            username = CatalogApiFactory.BootstrapUsername,
            password = CatalogApiFactory.FixturePassword,
        }));

    internal Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string? cookie = null,
        string? bearer = null, string? origin = null, HttpContent? body = null, bool holdResponse = false) =>
        SendAsync(method, path, cookie, bearer, origin is null ? [] : [origin], body, holdResponse);

    internal async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string? cookie,
        string? bearer, string[] origins, HttpContent? body = null, bool holdResponse = false)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body };
        if (origins.Length > 0)
            request.Headers.TryAddWithoutValidation("Origin", origins);
        if (cookie is not null)
            request.Headers.TryAddWithoutValidation("Cookie", cookie);
        if (bearer is not null)
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        if (holdResponse)
            request.Headers.TryAddWithoutValidation(ResponseBarrier.Header, "hold");
        return await Client.SendAsync(request);
    }

    internal async Task<Grant> OpenRenewableAsync()
    {
        using var response = await SignInAsync();
        return await ReadGrantAsync(response, expectCookie: true);
    }

    internal static async Task<Grant> ReadGrantAsync(HttpResponseMessage response, bool expectCookie, int ttl = 900)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(["accessToken", "expiresIn", "tokenType"],
            body.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal("Bearer", body.GetProperty("tokenType").GetString());
        Assert.Equal(ttl, body.GetProperty("expiresIn").GetInt32());
        var token = body.GetProperty("accessToken").GetString();
        Assert.False(string.IsNullOrWhiteSpace(token));
        if (!expectCookie)
        {
            Assert.False(response.Headers.Contains("Set-Cookie"));
            return new(token, null);
        }

        var refresh = ReadCookie(response);
        var value = refresh.Value.Value;
        Assert.True(value is not null && System.Text.RegularExpressions.Regex.IsMatch(value, "^[A-Za-z0-9_-]{43}$"),
            "The refresh cookie must contain a canonical 32-byte opaque credential.");
        var decoded = WebEncoders.Base64UrlDecode(value!);
        Assert.True(decoded.Length == 32 && value == WebEncoders.Base64UrlEncode(decoded),
            "The refresh cookie credential uses noncanonical encoding.");
        AssertCredentialAbsent(body.GetRawText(), value!);
        return new(token, $"{CookieName}={value}");
    }

    internal static SetCookieHeaderValue ReadCookie(HttpResponseMessage response)
    {
        Assert.True(response.Headers.TryGetValues("Set-Cookie", out var headers));
        var values = headers.ToArray();
        Assert.True(values.Length == 1, "Expected exactly one Set-Cookie header.");
        Assert.True(SetCookieHeaderValue.TryParse(values[0], out var cookie), "The Set-Cookie header is invalid.");
        Assert.NotNull(cookie);
        Assert.Equal(CookieName, cookie.Name.Value);
        Assert.True(cookie.Secure);
        Assert.True(cookie.HttpOnly);
        Assert.Equal(Microsoft.Net.Http.Headers.SameSiteMode.Strict, cookie.SameSite);
        Assert.Equal("/", cookie.Path.Value);
        Assert.False(cookie.Domain.HasValue);
        return cookie;
    }

    internal static async Task AssertUnauthenticatedAsync(HttpResponseMessage response, params string[] secrets)
    {
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        if (response.Headers.Contains("Set-Cookie"))
            Assert.True(string.IsNullOrEmpty(ReadCookie(response).Value.Value),
                "A rejected request may expire a cookie but cannot deliver a credential.");
        var body = await response.Content.ReadAsStringAsync();
        using var problem = JsonDocument.Parse(body);
        Assert.Equal("unauthenticated", problem.RootElement.GetProperty("code").GetString());
        foreach (var secret in secrets)
            AssertCredentialAbsent(body, secret);
    }

    internal static void AssertCredentialAbsent(string text, string credential)
    {
        var value = credential.StartsWith(CookieName + "=", StringComparison.Ordinal)
            ? credential[(CookieName.Length + 1)..]
            : credential;
        Assert.False(text.Contains(value, StringComparison.Ordinal), "Credential material appeared in a response or diagnostic.");
    }

    public void Dispose()
    {
        Client.Dispose();
        _host.Dispose();
        Factory.Dispose();
    }

    internal sealed record Grant(string AccessToken, string? Cookie);

    internal sealed class AdjustableClock(DateTimeOffset start) : TimeProvider
    {
        private long _seconds = start.ToUnixTimeSeconds();
        internal void Set(DateTimeOffset instant) => Interlocked.Exchange(ref _seconds, instant.ToUnixTimeSeconds());
        public override DateTimeOffset GetUtcNow() =>
            DateTimeOffset.FromUnixTimeSeconds(Interlocked.Read(ref _seconds));
    }
}

internal sealed class SessionLog : Serilog.Core.ILogEventSink
{
    private readonly ConcurrentQueue<Serilog.Events.LogEvent> _events = new();

    internal string Output => string.Join('\n', _events.Select(entry =>
        $"{entry.RenderMessage()} {entry.Exception} {string.Join(' ', entry.Properties.Values)}"));

    public void Emit(Serilog.Events.LogEvent logEvent) => _events.Enqueue(logEvent);
}

internal sealed class ResponseBarrier : IStartupFilter
{
    internal const string Header = "X-Session-Test-Response-Barrier";
    internal TaskCompletionSource Reached { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    internal TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Action<Microsoft.AspNetCore.Builder.IApplicationBuilder> Configure(
        Action<Microsoft.AspNetCore.Builder.IApplicationBuilder> next) => app =>
    {
        app.Use(async (context, proceed) =>
        {
            if (context.Request.Headers.ContainsKey(Header))
            {
                context.Response.OnStarting(async () =>
                {
                    Reached.TrySetResult();
                    await Release.Task.WaitAsync(TimeSpan.FromSeconds(10));
                });
            }
            await proceed(context);
        });
        next(app);
    };
}
