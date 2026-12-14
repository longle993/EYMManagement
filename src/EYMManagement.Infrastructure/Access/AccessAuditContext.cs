namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessAuditContext
{
    internal const string Bootstrap = "system:access-bootstrap";
    internal const string Login = "system:access-login";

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
