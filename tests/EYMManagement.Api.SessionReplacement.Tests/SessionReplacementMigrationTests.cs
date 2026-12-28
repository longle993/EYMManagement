using System.Net;
using System.Net.Http.Json;
using EYMManagement.Api.SessionLifecycle.Tests;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using static EYMManagement.Api.SessionLifecycle.Tests.SessionLifecycleFixture;

namespace EYMManagement.Api.SessionReplacement.Tests;

public sealed class SessionReplacementMigrationTests
{
    private const string PrecedingMigration = "20261226000000_AddAccessSessionRenewal";
    private const string ExpectedMigration = "20261227000000_AddAccessLoginAttempts";

    [Fact]
    public async Task TC02_Additive_migration_exists_in_order_and_preserves_existing_renewable_sessions()
    {
        using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();

        await using (var db = new CatalogDbContext(new DbContextOptionsBuilder<CatalogDbContext>()
            .UseSqlServer(owner.ConnectionString).Options))
        {
            var allMigrations = db.Database.GetMigrations().ToArray();
            Assert.Contains(PrecedingMigration, allMigrations);
            Assert.Contains(ExpectedMigration, allMigrations);
            Assert.True(Array.IndexOf(allMigrations, ExpectedMigration) > Array.IndexOf(allMigrations, PrecedingMigration),
                "AddAccessLoginAttempts must follow AddAccessSessionRenewal.");

            await db.GetService<IMigrator>().MigrateAsync(PrecedingMigration);
        }

        // Start host to apply additive migration on startup and verify prepared attempts work alongside fixed-cookie sessions.
        using var fixture = new SessionLifecycleFixture(database: owner);
        var fixedGrant = await fixture.OpenRenewableAsync();
        using var meFixed = await fixture.SendAsync(HttpMethod.Get, Me, bearer: fixedGrant.AccessToken);
        Assert.Equal(HttpStatusCode.OK, meFixed.StatusCode);

        var prepared = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        using var mePrepared = await fixture.SendAsync(HttpMethod.Get, Me, bearer: prepared.AccessToken);
        Assert.Equal(HttpStatusCode.OK, mePrepared.StatusCode);
    }

    [Fact]
    public async Task TC02_Expired_family_pruning_succeeds_without_delete_restriction_and_preserves_attempt_terminal_verification()
    {
        using var fixture = new SessionLifecycleFixture();
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        using var loginRes = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie,
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));
        var issued = await SessionReplacementHelper.ReadScopedGrantAsync(loginRes);

        // Advance clock past the 7-day family expiry and trigger a new session open to run expired-family pruning.
        fixture.Clock.Set(Start.AddDays(7).AddMinutes(1));
        var newer = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        Assert.NotEqual(issued.FamilyId, newer.FamilyId);

        // Verify the expired family could be pruned cleanly without FK restriction blocking it.
        using (var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory))
        using (var countCmd = sql.CreateCommand())
        {
            countCmd.CommandText = "SELECT COUNT(*) FROM [AccessSessionFamily] WHERE [Id] = @id";
            countCmd.Parameters.AddWithValue("@id", Guid.Parse(issued.FamilyId));
            Assert.Equal(0, await countCmd.ExecuteScalarAsync());
        }

        // Attempt close check by ID must still confirm terminal 204 after family expiry/pruning.
        using var closeRes = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            SessionReplacementHelper.LoginAttemptClose,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId });
        Assert.Equal(HttpStatusCode.NoContent, closeRes.StatusCode);
        Assert.Equal(attempt.AttemptId, SessionReplacementHelper.ReadSingleHeader(closeRes, SessionReplacementHelper.AttemptIdHeader));
    }
}
