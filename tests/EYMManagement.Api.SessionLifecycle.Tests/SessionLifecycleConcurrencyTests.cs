using System.Net;
using EYMManagement.Api.Tests.Acceptance;
using static EYMManagement.Api.SessionLifecycle.Tests.SessionLifecycleFixture;

namespace EYMManagement.Api.SessionLifecycle.Tests;

public sealed class SessionLifecycleConcurrencyTests
{
    [Fact]
    public async Task Overlapping_refreshes_exchange_once_and_reuse_revokes_only_that_family()
    {
        var barrier = new ResponseBarrier();
        using var fixture = new SessionLifecycleFixture(barrier: barrier);
        var targeted = await fixture.OpenRenewableAsync();
        var independent = await fixture.OpenRenewableAsync();

        var exchanges = await RunOverlappingAsync(fixture, barrier, targeted.Cookie!, Refresh, Refresh);
        using var winner = exchanges.First;
        using var reuse = exchanges.Second;
        var newGrant = await ReadGrantAsync(winner, expectCookie: true);
        await AssertUnauthenticatedAsync(reuse, targeted.Cookie!);

        using var replacement = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: newGrant.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(replacement, newGrant.Cookie!);
        using var bearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: newGrant.AccessToken);
        await AssertUnauthenticatedAsync(bearer, newGrant.AccessToken);
        using var retained = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: independent.Cookie, origin: Origin);
        _ = await ReadGrantAsync(retained, expectCookie: true);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Logout_dominates_a_renewal_regardless_of_commit_order(bool refreshFirst)
    {
        var barrier = new ResponseBarrier();
        using var fixture = new SessionLifecycleFixture(barrier: barrier);
        var targeted = await fixture.OpenRenewableAsync();
        var paths = refreshFirst ? (Refresh, Logout) : (Logout, Refresh);
        var responses = await RunOverlappingAsync(fixture, barrier, targeted.Cookie!, paths.Item1, paths.Item2);
        using var first = responses.First;
        using var second = responses.Second;
        var logout = refreshFirst ? second : first;
        var refresh = refreshFirst ? first : second;
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        using var oldBearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: targeted.AccessToken);
        await AssertUnauthenticatedAsync(oldBearer, targeted.AccessToken);

        if (refreshFirst)
        {
            var issued = await ReadGrantAsync(refresh, expectCookie: true);
            using var bearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: issued.AccessToken);
            await AssertUnauthenticatedAsync(bearer, issued.AccessToken);
            using var replacement = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: issued.Cookie, origin: Origin);
            await AssertUnauthenticatedAsync(replacement, issued.Cookie!);
        }
        else
        {
            await AssertUnauthenticatedAsync(refresh, targeted.Cookie!);
        }
    }

    [Fact]
    public async Task Renewal_queued_before_deadline_reads_the_clock_again_after_acquiring_the_family_lock()
    {
        using var fixture = new SessionLifecycleFixture();
        var initial = await fixture.OpenRenewableAsync();
        var deadline = Start.AddDays(7);
        fixture.Clock.Set(deadline.AddSeconds(-1));
        using var gate = new FamilyWriteGate(fixture);
        var waiting = fixture.SendAsync(HttpMethod.Post, Refresh, cookie: initial.Cookie, origin: Origin);
        await gate.WaitForBlockAsync();

        fixture.Clock.Set(deadline);
        await gate.ReleaseAsync();
        using var rejected = await waiting;
        await AssertUnauthenticatedAsync(rejected, initial.Cookie!);
    }

    private static async Task<(HttpResponseMessage First, HttpResponseMessage Second)> RunOverlappingAsync(
        SessionLifecycleFixture fixture, ResponseBarrier barrier, string cookie, string firstPath, string secondPath)
    {
        using var gate = new FamilyWriteGate(fixture);
        var first = fixture.SendAsync(HttpMethod.Post, firstPath, cookie: cookie, origin: Origin, holdResponse: true);
        HttpResponseMessage second;
        try
        {
            await gate.WaitForBlockAsync();
            await gate.ReleaseAsync();
            // The first response is held before its headers are sent, after its write has committed.
            await barrier.Reached.Task.WaitAsync(TimeSpan.FromSeconds(8));
            second = await fixture.SendAsync(HttpMethod.Post, secondPath, cookie: cookie, origin: Origin);
        }
        finally
        {
            barrier.Release.TrySetResult();
        }

        return (await first, second);
    }

    private sealed class FamilyWriteGate : IDisposable
    {
        private readonly Microsoft.Data.SqlClient.SqlConnection _blocking;
        private readonly Microsoft.Data.SqlClient.SqlConnection _observer;
        private readonly Microsoft.Data.SqlClient.SqlTransaction _transaction;
        private readonly short _spid;
        private readonly string _catalog;

        internal FamilyWriteGate(SessionLifecycleFixture fixture)
        {
            _catalog = fixture.Factory.CatalogDatabaseName;
            _blocking = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _observer = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
            _spid = CatalogSql.GetSessionId(_blocking);
            _transaction = _blocking.BeginTransaction();
            using var command = _blocking.CreateCommand();
            command.Transaction = _transaction;
            command.CommandText = "SELECT TOP (1) 1 FROM [AccessSessionFamily] WITH (TABLOCKX, HOLDLOCK)";
            Assert.Equal(1, command.ExecuteScalar());
        }

        internal Task WaitForBlockAsync() =>
            CatalogSql.WaitUntilBlockedBySessionAsync(_observer, _spid, _catalog, TimeSpan.FromSeconds(8));

        internal Task ReleaseAsync() => _transaction.CommitAsync();

        public void Dispose()
        {
            _transaction.Dispose();
            _observer.Dispose();
            _blocking.Dispose();
        }
    }
}
