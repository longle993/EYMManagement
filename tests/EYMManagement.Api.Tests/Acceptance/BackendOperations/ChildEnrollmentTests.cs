using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.YearReadAccess;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.YearReadAccess.YearReadScopeTests;

namespace EYMManagement.Api.Tests.Acceptance.BackendOperations;

public sealed class ChildEnrollmentTests
{
    private const string Enrollments = "/api/catalog/child-enrollments";
    private const string Permission = "CHILD_ENROLLMENT";

    [Fact]
    public async Task Enrollment_reads_filter_and_page_before_counting_and_mutations_conceal_other_years()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await GrantEnrollmentAsync(admin, fixture.AdministratorId());
        var (currentYear, priorYear, division) = await CreateYearsAsync(admin);
        var currentRoom = await RoomAsync(admin, currentYear, division, "CURRENT");
        var priorRoom = await RoomAsync(admin, priorYear, division, "PRIOR");
        var child = await ChildAsync(admin, "Alpha");
        var second = await ChildAsync(admin, "Beta");
        var current = await EnrollAsync(admin, child, currentRoom, currentYear);
        var other = await EnrollAsync(admin, second, currentRoom, currentYear);
        var prior = await EnrollAsync(admin, child, priorRoom, priorYear);

        using var staff = await CreateScopedClientAsync(fixture, admin, "enrollment-scoped",
            (Permission, "VIEW"), (Permission, "CREATE"), (Permission, "UPDATE"), (Permission, "DELETE"));
        var first = await ReadPageAsync(staff, "?pageSize=1", CurrentMarker(currentYear), 2);
        var later = await ReadPageAsync(staff, "?page=2&pageSize=1", CurrentMarker(currentYear), 2);
        Assert.Equal(new[] { current, other }.Order(), new[] { Assert.Single(first), Assert.Single(later) }.Order());
        Assert.Equal(first, await ReadPageAsync(staff, "?pageSize=1", CurrentMarker(currentYear), 2));
        Assert.Equal([current], await ReadPageAsync(staff, $"?childId={child}", CurrentMarker(currentYear), 1));
        Assert.Equal([prior], await ReadPageAsync(admin, $"?classroomId={priorRoom}", "all", 1));
        Assert.Equal([prior], await ReadPageAsync(admin, $"?academicYearId={priorYear}", "all", 1));
        Assert.Empty(await ReadPageAsync(staff, $"?academicYearId={priorYear}", CurrentMarker(currentYear), 0));
        Assert.Empty(await ReadPageAsync(staff, $"?classroomId={priorRoom}", CurrentMarker(currentYear), 0));

        foreach (var classroom in new[] { priorRoom, Guid.NewGuid() })
        {
            using var denied = await staff.PutAsync(Placement(second, classroom), null);
            await FeatureTestApi.AssertProblemAsync(denied, HttpStatusCode.NotFound, "resource_not_found",
                forbidden: [second.ToString(), classroom.ToString()]);
        }
        using var hidden = await staff.DeleteAsync($"{Enrollments}/{prior}");
        await FeatureTestApi.AssertProblemAsync(hidden, HttpStatusCode.NotFound, "resource_not_found",
            forbidden: [prior.ToString(), priorRoom.ToString(), priorYear.ToString()]);
        using var hiddenDestination = await TransferAsync(staff, current, priorRoom);
        await FeatureTestApi.AssertProblemAsync(hiddenDestination, HttpStatusCode.NotFound, "resource_not_found",
            forbidden: [priorRoom.ToString(), priorYear.ToString()]);
        using var crossYear = await TransferAsync(admin, current, priorRoom);
        Assert.Equal(HttpStatusCode.BadRequest, crossYear.StatusCode);

        using var viewer = await CreateScopedClientAsync(fixture, admin, "enrollment-viewer", (Permission, "VIEW"));
        using var anonymous = OpenClient(fixture);
        using var unsigned = await anonymous.GetAsync(Enrollments);
        await FeatureTestApi.AssertProblemAsync(unsigned, HttpStatusCode.Unauthorized, "unauthenticated");
        using var forbidden = await viewer.PutAsync(Placement(second, currentRoom), null);
        await FeatureTestApi.AssertProblemAsync(forbidden, HttpStatusCode.Forbidden, "forbidden",
            forbidden: [second.ToString(), currentRoom.ToString()]);
        Assert.Equal([prior], await ReadPageAsync(admin, $"?classroomId={priorRoom}", "all", 1));
        Assert.Equal([current], await ReadPageAsync(staff, $"?childId={child}", CurrentMarker(currentYear), 1));
    }

    [Fact]
    public async Task Concurrent_enrollments_and_transfers_keep_one_placement_and_reject_stale_source_even_after_return()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await GrantEnrollmentAsync(admin, fixture.AdministratorId());
        var (year, _, division) = await CreateYearsAsync(admin);
        var classroomA = await RoomAsync(admin, year, division, "A");
        var classroomB = await RoomAsync(admin, year, division, "B");
        var classroomC = await RoomAsync(admin, year, division, "C");
        var child = await ChildAsync(admin, "Concurrent");
        using var second = fixture.CreateAuthorizedClient();

        var placements = await Task.WhenAll(
            admin.PutAsync(Placement(child, classroomA), null),
            second.PutAsync(Placement(child, classroomB), null));
        using var placed = Assert.Single(placements, response => response.StatusCode == HttpStatusCode.OK);
        using var rejected = Assert.Single(placements, response => response.StatusCode ==
            HttpStatusCode.Conflict);
        var item = await FeatureTestApi.ReadJsonAsync(placed);
        var originalId = Id(item);
        var originalRoom = item.GetProperty("classroomId").GetGuid();
        Assert.Contains(originalRoom, new[] { classroomA, classroomB });
        Assert.Equal(originalId, await EnrollAsync(admin, child, originalRoom, year));
        Assert.Equal([originalId], await ReadPageAsync(admin, $"?childId={child}", "all", 1));

        var other = originalRoom == classroomA ? classroomB : classroomA;
        using var unchanged = await TransferAsync(admin, originalId, originalRoom);
        Assert.Equal(HttpStatusCode.BadRequest, unchanged.StatusCode);
        var transfers = await Task.WhenAll(
            TransferAsync(admin, originalId, other),
            TransferAsync(second, originalId, classroomC));
        using var moved = Assert.Single(transfers, response => response.StatusCode == HttpStatusCode.OK);
        using var stale = Assert.Single(transfers, response => response.StatusCode == HttpStatusCode.Conflict);
        var movedId = Id(await FeatureTestApi.ReadJsonAsync(moved));
        Assert.NotEqual(originalId, movedId);
        Assert.Equal([movedId], await ReadPageAsync(admin, $"?childId={child}", "all", 1));

        using var returned = await TransferAsync(admin, movedId, originalRoom);
        await FeatureTestApi.RequireAsync(returned, HttpStatusCode.OK, "Return child to original classroom");
        var returnedId = Id(await FeatureTestApi.ReadJsonAsync(returned));
        Assert.NotEqual(originalId, returnedId);
        using var staleAfterReturn = await TransferAsync(admin, originalId, other);
        Assert.Equal(HttpStatusCode.Conflict, staleAfterReturn.StatusCode);
        using var withdrawOld = await admin.DeleteAsync($"{Enrollments}/{originalId}");
        Assert.Equal(HttpStatusCode.NoContent, withdrawOld.StatusCode);
        Assert.Equal([returnedId], await ReadPageAsync(admin, $"?classroomId={originalRoom}", "all", 1));
    }

    [Theory]
    [InlineData("children")]
    [InlineData("classrooms")]
    public async Task Single_and_bulk_deletion_respect_active_enrollment_and_keep_closed_history(string resource)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await GrantEnrollmentAsync(admin, fixture.AdministratorId());
        var (year, _, division) = await CreateYearsAsync(admin);
        var classroom = await RoomAsync(admin, year, division, "HELD");
        var child = await ChildAsync(admin, "Held");
        var placement = await EnrollAsync(admin, child, classroom, year);
        var blocked = resource == "children" ? child : classroom;
        var eligible = resource == "children" ? await ChildAsync(admin, "Clear") :
            await RoomAsync(admin, year, division, "CLEAR");
        var collection = FeatureTestApi.Collection(resource);

        using var single = await admin.DeleteAsync($"{collection}/{blocked}");
        await FeatureTestApi.AssertProblemAsync(single, HttpStatusCode.Conflict, "resource_in_use");
        using var bulk = await admin.PostAsJsonAsync($"{collection}/bulk-delete", new { ids = new[] { eligible, blocked } });
        await FeatureTestApi.AssertProblemAsync(bulk, HttpStatusCode.Conflict, "resource_in_use");
        using var kept = await admin.GetAsync($"{collection}/{eligible}");
        Assert.Equal(HttpStatusCode.OK, kept.StatusCode);
        using var referenced = await admin.GetAsync($"{collection}/{blocked}");
        Assert.Equal(HttpStatusCode.OK, referenced.StatusCode);
        Assert.Equal([placement], await ReadPageAsync(admin, $"?childId={child}", "all", 1));

        using var withdrawn = await admin.DeleteAsync($"{Enrollments}/{placement}");
        Assert.Equal(HttpStatusCode.NoContent, withdrawn.StatusCode);
        using var after = await admin.PostAsJsonAsync($"{collection}/bulk-delete", new { ids = new[] { eligible, blocked } });
        Assert.Equal(HttpStatusCode.NoContent, after.StatusCode);
        using var missing = await admin.GetAsync($"{collection}/{blocked}");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        using var knownArchive = await admin.DeleteAsync($"{Enrollments}/{placement}");
        Assert.Equal(HttpStatusCode.NoContent, knownArchive.StatusCode);
        using var unknown = await admin.DeleteAsync($"{Enrollments}/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Empty(await ReadPageAsync(admin, $"?childId={child}", "all", 0));
    }

    [Fact]
    public async Task Failed_replacement_save_rolls_back_transfer_and_leaves_original_placement_available()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await GrantEnrollmentAsync(admin, fixture.AdministratorId());
        var (year, _, division) = await CreateYearsAsync(admin);
        var originalRoom = await RoomAsync(admin, year, division, "ORIGINAL");
        var destination = await RoomAsync(admin, year, division, "DESTINATION");
        var child = await ChildAsync(admin, "Rollback");
        var original = await EnrollAsync(admin, child, originalRoom, year);

        var reject = new RejectPlacementInsert();
        await using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(reject))));
        using var actor = OpenClient(host);
        await AuthenticateAsync(actor, BootstrapUsername);
        using var failed = await TransferAsync(actor, original, destination);
        Assert.Equal(HttpStatusCode.InternalServerError, failed.StatusCode);
        Assert.True(reject.InsertObserved, "The transfer reached the replacement save.");
        Assert.Equal([original], await ReadPageAsync(admin, $"?classroomId={originalRoom}", "all", 1));
        Assert.Empty(await ReadPageAsync(admin, $"?classroomId={destination}", "all", 0));

        using var retried = await TransferAsync(admin, original, destination);
        await FeatureTestApi.RequireAsync(retried, HttpStatusCode.OK, "Retry original transfer after rollback");
        var replacement = Id(await FeatureTestApi.ReadJsonAsync(retried));
        Assert.Equal([replacement], await ReadPageAsync(admin, $"?childId={child}", "all", 1));
    }

    [Theory]
    [InlineData("year")]
    [InlineData("grant")]
    [InlineData("child")]
    [InlineData("classroom")]
    public async Task Queued_enrollment_respects_the_year_grant_and_targets_committed_under_the_writer_gate(string change)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await GrantEnrollmentAsync(admin, fixture.AdministratorId());
        var (year, priorYear, division) = await CreateYearsAsync(admin);
        var room = await RoomAsync(admin, year, division, "WAIT");
        var child = await ChildAsync(admin, "Queued");
        await using var witness = await CreateWriterAsync(fixture, admin);
        var pending = witness.Client.PutAsync(Placement(child, room), null);

        try
        {
            await witness.Barrier.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
            using var committed = await (change switch
            {
                "year" => admin.PutAsJsonAsync($"{FeatureTestApi.Years}/{priorYear}", new
                {
                    name = "2025-2026", startDate = "2025-09-01", endDate = "2026-05-31", isCurrent = true
                }),
                "grant" => admin.DeleteAsync(Grant(witness.Role, Permission, "CREATE")),
                "child" => admin.DeleteAsync($"{FeatureTestApi.Children}/{child}"),
                "classroom" => admin.DeleteAsync($"{FeatureTestApi.Classrooms}/{room}"),
                _ => throw new ArgumentOutOfRangeException(nameof(change))
            });
            Assert.Equal(change == "year" ? HttpStatusCode.OK : HttpStatusCode.NoContent, committed.StatusCode);
        }
        finally
        {
            witness.Barrier.Release.TrySetResult();
        }

        using var result = await pending.WaitAsync(TimeSpan.FromSeconds(10));
        await FeatureTestApi.AssertProblemAsync(result,
            change == "grant" ? HttpStatusCode.Forbidden : HttpStatusCode.NotFound,
            change == "grant" ? "forbidden" : "resource_not_found",
            forbidden: [child.ToString(), room.ToString(), year.ToString()]);
        Assert.Empty(await ReadPageAsync(admin, $"?childId={child}", "all", 0));
    }

    [Fact]
    public async Task Upgrade_keeps_preexisting_catalog_data_and_registers_enrollment_permissions()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        var child = Guid.NewGuid();
        var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options;
        await using (var context = new CatalogDbContext(options))
        {
            await context.GetService<IMigrator>().MigrateAsync("20261229000000_AddCatechistQrCodes");
            await context.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT dbo.Children (Id, SurnameAndMiddleName, GivenName, DateOfBirth, Status,
                    CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES ({child}, N'Legacy', N'Child', '2016-05-12', N'Active',
                    SYSUTCDATETIME(), SYSUTCDATETIME(), N'fixture', N'fixture')
                """);
        }

        using var fixture = new CatalogApiFactory(database: owner);
        using var admin = fixture.CreateAuthorizedClient();
        using var original = await admin.GetAsync($"{FeatureTestApi.Children}/{child}");
        Assert.Equal(HttpStatusCode.OK, original.StatusCode);
        Assert.Equal("Child", (await FeatureTestApi.ReadJsonAsync(original)).GetProperty("givenName").GetString());
        using var beforeGrant = await admin.GetAsync(Enrollments);
        await FeatureTestApi.AssertProblemAsync(beforeGrant, HttpStatusCode.Forbidden, "forbidden");
        await GrantEnrollmentAsync(admin, fixture.AdministratorId());
        Assert.Empty(await ReadPageAsync(admin, "", "all", 0));
        var (year, _, division) = await CreateYearsAsync(admin);
        var room = await RoomAsync(admin, year, division, "UPGRADE");
        var enrolled = await EnrollAsync(admin, child, room, year);
        Assert.Equal([enrolled], await ReadPageAsync(admin, $"?childId={child}", "all", 1));
    }

    private static string Placement(Guid child, Guid classroom) => $"{Enrollments}/{child}/classrooms/{classroom}";

    private static Guid Id(JsonElement item) => item.GetProperty("id").GetGuid();

    private static async Task<Guid> EnrollAsync(HttpClient actor, Guid child, Guid classroom, Guid year)
    {
        using var response = await actor.PutAsync(Placement(child, classroom), null);
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, "Enroll child");
        var item = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(child, item.GetProperty("childId").GetGuid());
        Assert.Equal(classroom, item.GetProperty("classroomId").GetGuid());
        Assert.Equal(year, item.GetProperty("academicYearId").GetGuid());
        Assert.NotEqual(Guid.Empty, Id(item));
        return Id(item);
    }

    private static Task<HttpResponseMessage> TransferAsync(HttpClient actor, Guid enrollment, Guid classroomId) =>
        actor.PostAsJsonAsync($"{Enrollments}/{enrollment}/transfer", new { classroomId });

    private static async Task<Guid[]> ReadPageAsync(HttpClient actor, string query, string scope, int count)
    {
        using var response = await actor.GetAsync(Enrollments + query);
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, "List enrollments");
        AssertScopeHeaders(response, scope);
        var page = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(count, page.GetProperty("totalCount").GetInt32());
        return ReadIds(page.GetProperty("items"));
    }

    private static async Task GrantEnrollmentAsync(HttpClient admin, Guid role)
    {
        foreach (var action in new[] { "VIEW", "CREATE", "UPDATE", "DELETE" })
        {
            using var response = await admin.PutAsync(Grant(role, Permission, action), null);
            await FeatureTestApi.RequireAsync(response, HttpStatusCode.NoContent, $"Grant enrollment {action}");
        }
    }

    private static async Task<(Guid Current, Guid Prior, Guid Division)> CreateYearsAsync(HttpClient admin)
    {
        var current = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var prior = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        return (current, prior, await FeatureTestApi.CreateDivisionAsync(admin, "Enrollment division"));
    }

    private static Task<Guid> RoomAsync(HttpClient admin, Guid year, Guid division, string code) =>
        FeatureTestApi.CreateClassroomAsync(admin, year, code, division);

    private static Task<Guid> ChildAsync(HttpClient admin, string given) =>
        FeatureTestApi.CreatePersonIdAsync(admin, "children", given);

    private static async Task<QueuedWriter> CreateWriterAsync(CatalogApiFactory fixture, HttpClient admin)
    {
        var user = await RegisterAsync(admin, "enrollment-queued");
        var role = await IdentityAccessTests.CreateRoleAsync(admin, "Enrollment queued");
        await IdentityAccessTests.AssignAsync(admin, user, role);
        await GrantEnrollmentAsync(admin, role);
        var barrier = new PauseBeforeWriterGate();
        var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(barrier))));
        var actor = OpenClient(host);
        await AuthenticateAsync(actor, "enrollment-queued");
        barrier.Arm();
        return new QueuedWriter(host, actor, barrier, role);
    }

    private sealed class QueuedWriter(IAsyncDisposable host, HttpClient client, PauseBeforeWriterGate barrier, Guid role)
        : IAsyncDisposable
    {
        public HttpClient Client { get; } = client;
        public PauseBeforeWriterGate Barrier { get; } = barrier;
        public Guid Role { get; } = role;

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await host.DisposeAsync();
        }
    }

    private sealed class PauseBeforeWriterGate : DbTransactionInterceptor
    {
        private int armed;
        internal TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        internal void Arm() => Interlocked.Exchange(ref armed, 1);

        public override async ValueTask<DbTransaction> TransactionStartedAsync(
            DbConnection connection, TransactionEndEventData eventData, DbTransaction result,
            CancellationToken cancellationToken = default)
        {
            if (Interlocked.Exchange(ref armed, 0) == 1)
            {
                Entered.TrySetResult();
                await Release.Task.WaitAsync(TimeSpan.FromSeconds(10), cancellationToken);
            }
            return result;
        }
    }

    private sealed class RejectPlacementInsert : DbCommandInterceptor
    {
        internal bool InsertObserved { get; private set; }

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            RejectInsert(command);
            return ValueTask.FromResult(result);
        }

        public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            RejectInsert(command);
            return ValueTask.FromResult(result);
        }

        private void RejectInsert(DbCommand command)
        {
            if (!command.CommandText.Contains("INSERT INTO [ChildEnrollments]", StringComparison.Ordinal))
                return;

            InsertObserved = true;
            throw new InvalidOperationException("Fixture rejected the replacement placement insert.");
        }
    }
}
