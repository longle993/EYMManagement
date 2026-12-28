namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessAuditContext
{
    internal const string Bootstrap = "system:access-bootstrap";
    internal const string Login = "system:access-login";
    internal const string SessionOpen = "system:access-session-open";
    internal const string SessionRefresh = "system:access-session-refresh";
    internal const string SessionLogout = "system:access-session-logout";

    private readonly AsyncLocal<string?> _actor = new();

    public string? Actor => _actor.Value;

    public IDisposable Push(string actor)
    {
        var prior = _actor.Value;
        _actor.Value = actor;
        return new Popper(() => _actor.Value = prior);
    }

    private sealed class Popper(Action restore) : IDisposable
    {
        public void Dispose() => restore();
    }
}
