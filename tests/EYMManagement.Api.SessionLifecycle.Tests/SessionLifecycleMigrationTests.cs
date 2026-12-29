using System.Net;
using System.Security.Cryptography;
using System.Text;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Infrastructure.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using static EYMManagement.Api.SessionLifecycle.Tests.SessionLifecycleFixture;

namespace EYMManagement.Api.SessionLifecycle.Tests;

public sealed class SessionLifecycleMigrationTests
{
    [Fact]
    public async Task Additive_migration_preserves_a_legacy_session_created_before_upgrade()
    {
        const string preceding = "20261221000000_AddLessonSchedules";
        const string expected = "20261226000000_AddAccessSessionRenewal";
        using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        await using var db = new CatalogDbContext(new DbContextOptionsBuilder<CatalogDbContext>()
            .UseSqlServer(owner.ConnectionString).Options);
        await db.GetService<IMigrator>().MigrateAsync(preceding);
        var user = new AccessUser
        {
            Id = Guid.NewGuid(),
            UserName = "legacy-session-fixture",
            NormalizedUserName = "LEGACY-SESSION-FIXTURE",
            SecurityStamp = Guid.NewGuid().ToString("D"),
            CreatedAt = Start.UtcDateTime,
            UpdatedAt = Start.UtcDateTime,
            CreatedBy = "fixture",
            UpdatedBy = "fixture",
        };
        user.PasswordHash = new PasswordHasher<AccessUser>().HashPassword(user, CatalogApiFactory.FixturePassword);
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var expires = Start.AddMinutes(15).UtcDateTime;
        var bearer = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = CatalogApiFactory.JwtIssuer,
            Audience = CatalogApiFactory.JwtAudience,
            IssuedAt = Start.UtcDateTime,
            NotBefore = Start.UtcDateTime,
            Expires = expires,
            TokenType = "JWT",
            Claims = new Dictionary<string, object> { ["sub"] = user.Id.ToString("D") },
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Convert.FromBase64String(CatalogApiFactory.JwtSigningKey)),
                SecurityAlgorithms.HmacSha256),
        });
        var digest = SHA256.HashData(Encoding.UTF8.GetBytes(bearer));
        await using var sql = new SqlConnection(owner.ConnectionString);
        await sql.OpenAsync();
        await SeedHistoricalSessionAsync(sql, digest, user.Id);

        Assert.Contains(expected, db.Database.GetMigrations());
        using var fixture = new SessionLifecycleFixture(database: owner);

        using var signIn = await CatalogApiFactory.SignInAsync(fixture.Client, user.UserName!);
        var current = await ReadGrantAsync(signIn, expectCookie: true);
        using var allowed = await fixture.SendAsync(HttpMethod.Get, Me, bearer: current.AccessToken);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);

        using var me = await fixture.SendAsync(HttpMethod.Get, Me, bearer: bearer);
        await AssertUnauthenticatedAsync(me, bearer);

        using var logout = await fixture.SendAsync(HttpMethod.Post, Logout, bearer: bearer);
        await AssertUnauthenticatedAsync(logout, bearer);

        using var legacy = sql.CreateCommand();
        legacy.CommandText = "SELECT FamilyId FROM [AccessSession] WHERE Digest = @digest AND Status = 'Active'";
        legacy.Parameters.AddWithValue("@digest", digest);
        Assert.Same(DBNull.Value, await legacy.ExecuteScalarAsync());
    }

    [Fact]
    public async Task Rejected_bearer_insert_rolls_back_a_refresh_consumption_and_replacement()
    {
        using var fixture = new SessionLifecycleFixture();
        var grant = await fixture.OpenRenewableAsync();
        using var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
        using var command = sql.CreateCommand();
        command.CommandText = """
            ALTER TABLE [AccessSession] WITH NOCHECK ADD CONSTRAINT [SessionFixtureRejectWrite] CHECK (1 = 0);
            """;
        await command.ExecuteNonQueryAsync();
        using var failed = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie, origin: Origin);
        Assert.True((int)failed.StatusCode >= 500);
        Assert.False(failed.Headers.Contains("Set-Cookie"));
        var body = await failed.Content.ReadAsStringAsync();
        AssertCredentialAbsent(body, grant.AccessToken);
        AssertCredentialAbsent(body, grant.Cookie![(CookieName.Length + 1)..]);

        command.CommandText = "ALTER TABLE [AccessSession] DROP CONSTRAINT [SessionFixtureRejectWrite]";
        await command.ExecuteNonQueryAsync();
        using var retried = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie, origin: Origin);
        _ = await ReadGrantAsync(retried, expectCookie: true);
    }

    [Fact]
    public async Task A_failed_initial_write_publishes_neither_a_credential_nor_a_partial_session()
    {
        using var fixture = new SessionLifecycleFixture();
        using var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
        using var command = sql.CreateCommand();
        command.CommandText = """
            ALTER TABLE [AccessSession] ADD CONSTRAINT [SessionFixtureRejectWrite] CHECK (1 = 0);
            """;
        await command.ExecuteNonQueryAsync();

        using var failed = await fixture.SignInAsync();
        Assert.True((int)failed.StatusCode >= 500);
        Assert.False(failed.Headers.Contains("Set-Cookie"));
        using var json = System.Text.Json.JsonDocument.Parse(await failed.Content.ReadAsStringAsync());
        Assert.False(json.RootElement.TryGetProperty("accessToken", out _));
        command.CommandText = "SELECT (SELECT COUNT(*) FROM [AccessSessionFamily]) + (SELECT COUNT(*) FROM [AccessRefreshCredential])";
        Assert.Equal(0, await command.ExecuteScalarAsync());
        command.CommandText = "SELECT COUNT(*) FROM [AccessSession]";
        Assert.Equal(0, await command.ExecuteScalarAsync());
    }

    [Fact]
    public async Task A_failed_logout_does_not_report_success_or_end_the_session()
    {
        using var fixture = new SessionLifecycleFixture();
        var grant = await fixture.OpenRenewableAsync();
        using var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
        using var command = sql.CreateCommand();
        command.CommandText = """
            ALTER TABLE [AccessSessionFamily] WITH CHECK ADD CONSTRAINT [SessionFixtureRejectRevocation] CHECK (RevokedAt IS NULL);
            """;
        await command.ExecuteNonQueryAsync();

        using var failed = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: grant.Cookie, origin: Origin);
        Assert.True((int)failed.StatusCode >= 500);
        Assert.False(failed.Headers.Contains("Set-Cookie"));
        using var bearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: grant.AccessToken);
        Assert.Equal(HttpStatusCode.OK, bearer.StatusCode);
        using var refresh = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie, origin: Origin);
        _ = await ReadGrantAsync(refresh, expectCookie: true);
    }

    [Fact]
    public async Task Rollback_migration_inactivates_family_linked_sessions_and_preserves_legacy_sessions()
    {
        const string preceding = "20261221000000_AddLessonSchedules";
        using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();

        byte[] legacyDigest;
        byte[] revokedRenewableDigest;
        byte[] activeRenewableDigest;

        using (var fixture = new SessionLifecycleFixture(database: owner))
        {
            legacyDigest = RandomNumberGenerator.GetBytes(32);
            using (var connection = CatalogApiFactory.OpenCatalogConnection(fixture.Factory))
                await SeedHistoricalSessionAsync(connection, legacyDigest, fixture.Factory.AccountId(CatalogApiFactory.BootstrapUsername));

            var revokedGrant = await fixture.OpenRenewableAsync();
            revokedRenewableDigest = SHA256.HashData(Encoding.UTF8.GetBytes(revokedGrant.AccessToken));
            using var logoutResponse = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: revokedGrant.Cookie, origin: Origin);
            Assert.Equal(HttpStatusCode.NoContent, logoutResponse.StatusCode);

            var activeGrant = await fixture.OpenRenewableAsync();
            activeRenewableDigest = SHA256.HashData(Encoding.UTF8.GetBytes(activeGrant.AccessToken));
        }

        await using var db = new CatalogDbContext(new DbContextOptionsBuilder<CatalogDbContext>()
            .UseSqlServer(owner.ConnectionString).Options);
        await db.GetService<IMigrator>().MigrateAsync(preceding);

        await using var sql = new SqlConnection(owner.ConnectionString);
        await sql.OpenAsync();

        using (var schemaCheck = sql.CreateCommand())
        {
            schemaCheck.CommandText = """
                SELECT CASE WHEN COL_LENGTH(N'AccessSession', N'FamilyId') IS NULL
                             AND OBJECT_ID(N'AccessSessionFamily', N'U') IS NULL
                             AND OBJECT_ID(N'AccessRefreshCredential', N'U') IS NULL
                            THEN 1 ELSE 0 END;
                """;
            Assert.Equal(1, await schemaCheck.ExecuteScalarAsync());
        }

        async Task<string?> ReadStatusAsync(byte[] digest)
        {
            using var statusCommand = sql.CreateCommand();
            statusCommand.CommandText = "SELECT [Status] FROM [AccessSession] WHERE [Digest] = @digest";
            statusCommand.Parameters.AddWithValue("@digest", digest);
            return (string?)await statusCommand.ExecuteScalarAsync();
        }

        Assert.Equal("Active", await ReadStatusAsync(legacyDigest));
        Assert.Equal("Inactive", await ReadStatusAsync(revokedRenewableDigest));
        Assert.Equal("Inactive", await ReadStatusAsync(activeRenewableDigest));
    }

    private static async Task SeedHistoricalSessionAsync(SqlConnection connection, byte[] digest, Guid accountId)
    {
        using var seed = connection.CreateCommand();
        seed.CommandText = """
            INSERT INTO [AccessSession] (Digest, UserId, AccountStamp, ExpiresAt, Status,
                CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT @digest, Id, SecurityStamp, @expires, 'Active', @issued, @issued, 'fixture', 'fixture'
            FROM [AccessUser] WHERE Id = @id;
            """;
        seed.Parameters.AddWithValue("@digest", digest);
        seed.Parameters.AddWithValue("@id", accountId);
        seed.Parameters.AddWithValue("@expires", Start.AddMinutes(15).UtcDateTime);
        seed.Parameters.AddWithValue("@issued", Start.UtcDateTime);
        Assert.Equal(1, await seed.ExecuteNonQueryAsync());
    }
}
