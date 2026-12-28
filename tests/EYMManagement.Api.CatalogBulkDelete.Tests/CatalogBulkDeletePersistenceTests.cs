using System.Net;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class CatalogBulkDeletePersistenceTests
{
    [Theory]
    [InlineData("classrooms")]
    [InlineData("children")]
    [InlineData("catechists")]
    public async Task Failure_after_the_sql_save_rolls_back_all_deletions(string catalog)
    {
        using var fixture = new CatalogApiFactory();
        var hook = new PostSaveHook();
        using var writerHost = HookHost(fixture, hook);
        using var writer = fixture.CreateAuthorizedClient(writerHost);
        using var reader = fixture.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(writer, catalog);
        const string privateText = "private post-save failure marker";
        hook.Arm(_ => throw new InvalidOperationException(privateText));

        using var failure = await BulkCatalog.DeleteAsync(writer, catalog, seed.First, seed.Second);

        await BulkCatalog.ProblemAsync(failure, HttpStatusCode.InternalServerError, "server_error",
            hidden: [seed.First, seed.Second]);
        Assert.DoesNotContain(privateText, await failure.Content.ReadAsStringAsync());
        await BulkCatalog.ExpectRecordsAsync(reader, catalog, HttpStatusCode.OK, seed.First, seed.Second, seed.Other);

        using var retry = await BulkCatalog.DeleteAsync(writer, catalog, seed.First, seed.Second);
        await BulkCatalog.NoContentAsync(retry);
        await BulkCatalog.ExpectRecordsAsync(reader, catalog, HttpStatusCode.NotFound, seed.First, seed.Second);
        await BulkCatalog.ExpectRecordsAsync(reader, catalog, HttpStatusCode.OK, seed.Other);
    }

    [Theory]
    [InlineData("classrooms", true)]
    [InlineData("classrooms", false)]
    [InlineData("catechists", true)]
    [InlineData("catechists", false)]
    public async Task Concurrent_batch_and_assignment_respect_the_first_writer(string catalog, bool assignmentFirst)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var fixtureA = new CatalogApiFactory(database: owner);
        using var fixtureB = new CatalogApiFactory(database: owner);
        var hook = new PostSaveHook();
        using var firstHost = HookHost(fixtureA, hook);
        using var first = fixtureA.CreateAuthorizedClient(firstHost);
        using var second = fixtureB.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(first, catalog);
        var pair = await BulkCatalog.AssignmentAsync(first, catalog, seed);

        var reached = new TaskCompletionSource<short>(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        hook.Arm(async context =>
        {
            await using var command = context.Database.GetDbConnection().CreateCommand();
            command.Transaction = context.Database.CurrentTransaction!.GetDbTransaction();
            command.CommandText = "SELECT @@SPID";
            reached.SetResult(Convert.ToInt16(await command.ExecuteScalarAsync()));
            await release.Task.WaitAsync(TimeSpan.FromSeconds(15));
        });

        Task<HttpResponseMessage> Delete(HttpClient client) =>
            BulkCatalog.DeleteAsync(client, catalog, seed.First, seed.Second);

        var paused = assignmentFirst ? pair.CreateAsync(first) : Delete(first);
        Task<HttpResponseMessage>? waiting = null;
        var blocked = false;
        try
        {
            var firstSignal = await Task.WhenAny(reached.Task, paused).WaitAsync(TimeSpan.FromSeconds(15));
            if (firstSignal == reached.Task)
            {
                waiting = Task.Run(() => assignmentFirst ? Delete(second) : pair.CreateAsync(second));
                using var observer = CatalogApiFactory.OpenMasterConnection();
                try
                {
                    await CatalogSql.WaitUntilBlockedBySessionAsync(
                        observer, await reached.Task, owner.DatabaseName, TimeSpan.FromSeconds(4));
                    blocked = true;
                }
                catch (TimeoutException) when (waiting.IsCompletedSuccessfully)
                {
                    // Assert the HTTP results before the blocking assertion to identify an absent route during Test.
                }
            }
        }
        finally
        {
            release.TrySetResult();
        }

        using var firstResult = await paused.WaitAsync(TimeSpan.FromSeconds(15));
        await BulkCatalog.NoContentAsync(firstResult);
        Assert.NotNull(waiting);
        using var secondResult = await waiting.WaitAsync(TimeSpan.FromSeconds(15));
        if (assignmentFirst)
        {
            await BulkCatalog.ProblemAsync(secondResult, HttpStatusCode.Conflict, "resource_in_use",
                hidden: [seed.First, seed.Second]);
            await BulkCatalog.ExpectRecordsAsync(second, catalog, HttpStatusCode.OK, seed.First, seed.Second);
        }
        else
        {
            await BulkCatalog.ProblemAsync(secondResult, HttpStatusCode.BadRequest, "validation_failed",
                catalog == "classrooms" ? "classroomId" : "catechistId");
            await BulkCatalog.ExpectRecordsAsync(second, catalog, HttpStatusCode.NotFound, seed.First, seed.Second);
        }

        Assert.True(blocked, "The second writer must wait on the first transaction.");
        await BulkCatalog.ExpectRecordsAsync(second, catalog, HttpStatusCode.OK, seed.Other);
        await pair.ExpectAssignmentAsync(second, assignmentFirst);
    }

    private static WebApplicationFactory<Program> HookHost(CatalogApiFactory fixture, PostSaveHook hook) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(hook))));

    private sealed class PostSaveHook : SaveChangesInterceptor
    {
        private Func<DbContext, Task>? _callback;

        public void Arm(Func<DbContext, Task> callback) => Volatile.Write(ref _callback, callback);

        public override async ValueTask<int> SavedChangesAsync(
            SaveChangesCompletedEventData eventData, int result, CancellationToken cancellationToken = default)
        {
            if (Interlocked.Exchange(ref _callback, null) is { } callback && eventData.Context is { } context)
                await callback(context);

            return result;
        }
    }
}
