using EYMManagement.Infrastructure.Catalog.Catechists.Import;
using EYMManagement.Infrastructure.Catalog.Classrooms.Import;
using EYMManagement.Infrastructure.Catalog.Workbook.Import;
using EYMManagement.Infrastructure.Catalog.Catechists.Export;
using EYMManagement.Infrastructure.Catalog.Classrooms.Export;
using EYMManagement.Infrastructure.Catalog.Workbook;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Application.Dashboards;
using EYMManagement.Infrastructure.Access;
using EYMManagement.Infrastructure.Dashboards;
using EYMManagement.Infrastructure.Catalog.Children.Export;
using EYMManagement.Infrastructure.Catalog.Children.Import;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;
using EYMManagement.Infrastructure.Catalog.CatechistAttendance;
using EYMManagement.Infrastructure.Catalog.CatechistQr;
using EYMManagement.Infrastructure.Catalog.LessonSchedules;
using EYMManagement.Infrastructure.Catalog.Reports;
using EYMManagement.Infrastructure.Catalog.QrAttendance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Collections;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;

namespace EYMManagement.Infrastructure;

public static class WorkbookOperationLog
{
    public static void Write(IServiceProvider services, string code)
    {
        var level = code == "server_error" ? LogLevel.Error : LogLevel.Warning;
        var state = new DiagnosticState(code);
        foreach (var provider in services.GetServices<ILoggerProvider>())
        {
            provider.CreateLogger("EYMManagement.Api.Errors.CatalogProblemHandler").Log(
                level, new EventId(0, code), state, null, static (value, _) => value.Text);
        }
    }

    private sealed class DiagnosticState(string code) : IReadOnlyList<KeyValuePair<string, object?>>
    {
        private readonly KeyValuePair<string, object?>[] items =
        [
            new("Code", code),
            new("{OriginalFormat}", "Workbook operation stopped.")
        ];

        internal string Text => "Workbook operation stopped.";
        public KeyValuePair<string, object?> this[int index] => items[index];
        public int Count => items.Length;
        public IEnumerator<KeyValuePair<string, object?>> GetEnumerator() => ((IEnumerable<KeyValuePair<string, object?>>)items).GetEnumerator();
        System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() => items.GetEnumerator();
    }
}

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, Func<IServiceProvider, string?> getConnectionString)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddHttpContextAccessor();
        services.AddScoped<AccessAuditContext>();
        services.AddScoped<AuditSaveChangesInterceptor>();
        services.AddDbContext<CatalogDbContext>((provider, options) =>
        {
            options.UseCatalogSqlServer(getConnectionString(provider))
                .AddInterceptors(provider.GetRequiredService<AuditSaveChangesInterceptor>());
        });
        services.AddIdentityCore<AccessUser>(options =>
            {
                options.Password.RequiredLength = 15;
                options.Password.RequiredUniqueChars = 1;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
                options.Lockout.AllowedForNewUsers = true;
                options.User.AllowedUserNameCharacters =
                    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-";
                options.User.RequireUniqueEmail = false;
            })
            .AddRoles<Roles>()
            .AddEntityFrameworkStores<CatalogDbContext>()
            .AddTokenProvider<DataProtectorTokenProvider<AccessUser>>(TokenOptions.DefaultProvider)
            .AddSignInManager();
        services.AddScoped(typeof(ICatalogRepository<>), typeof(CatalogRepository<>));
        services.AddScoped<SqlServerUnitOfWork>();
        services.AddScoped<IUnitOfWork>(provider => provider.GetRequiredService<SqlServerUnitOfWork>());
        services.AddScoped<ILessonScheduleStore, SqlLessonScheduleStore>();
        services.AddScoped<IAttendanceRosterStore, SqlAttendanceRosterStore>();
        services.AddScoped<IAttendanceLeaveStore, SqlAttendanceLeaveStore>();
        services.AddScoped<IAttendanceReportReader, SqlAttendanceReportReader>();
        services.AddScoped<IDashboardStore, SqlDashboardStore>();
        services.AddScoped<IAttendanceReportWorkbookWriter, AttendanceReportWorkbookWriter>();
        services.AddScoped<SqlCatechistAttendanceStore>();
        services.AddScoped<ICatechistAttendanceStore>(provider => provider.GetRequiredService<SqlCatechistAttendanceStore>());
        services.AddScoped<ICatechistAttendanceReferences>(provider => provider.GetRequiredService<SqlCatechistAttendanceStore>());
        services.AddScoped<IQrAttendanceStore>(provider => provider.GetRequiredService<SqlCatechistAttendanceStore>());
        services.AddScoped<IQrAttendanceReader, SqlQrAttendanceReader>();
        services.AddSingleton<CatechistQrPayloadProtector>();
        services.AddSingleton<CatechistQrRenderer>();
        services.AddScoped<ICatechistQrStore, SqlCatechistQrStore>();
        services.AddScoped<IAccessAccountStore, AccessAccountStore>();
        services.AddScoped<IAccessRoleStore, AccessRoleStore>();
        services.AddScoped<AccessPolicyReader>();
        services.AddScoped<IAccessPolicyReader>(provider => provider.GetRequiredService<AccessPolicyReader>());
        services.AddScoped<IAccessReadStore, AccessReadStore>();
        services.TryAddSingleton<IAccessRenewalEpoch>(DisabledAccessRenewalEpoch.Instance);
        services.AddScoped<AccessSessionStore>();
        services.AddScoped<IAccessSessionStore>(provider => provider.GetRequiredService<AccessSessionStore>());
        services.AddScoped<IAccessSessionLifecycleStore>(provider => provider.GetRequiredService<AccessSessionStore>());
        services.AddScoped<AccountCatechistLinkStore>();
        services.AddScoped<IAccountCatechistLinkStore>(provider => provider.GetRequiredService<AccountCatechistLinkStore>());
        services.AddScoped<ICatechistAccountLinkReader>(provider => provider.GetRequiredService<AccountCatechistLinkStore>());
        services.AddScoped<IAccessBootstrap, AccessBootstrap>();
        services.AddScoped<AccessUseCases>();
        services.AddSingleton(_ => ChildImportDeploymentBundle.Production());
        services.AddSingleton<IChildImportTemplates, ChildImportTemplateCatalog>();
        services.AddSingleton<IChildExportTemplates, ChildExportTemplateCatalog>();
        services.AddSingleton(sp => new WorkbookWorkspace(
            sp.GetService<WorkbookWorkspace.ProbeOptions>(),
            sp.GetRequiredService<TimeProvider>(),
            sp));
        services.AddSingleton<IWorkbookAdmission>(sp => sp.GetRequiredService<WorkbookWorkspace>());
        services.AddSingleton<IWorkbookFiles>(sp => sp.GetRequiredService<WorkbookWorkspace>());
        services.AddScoped<ICatechistWorkbookImportStore, CatechistWorkbookImportStore>();
        services.AddScoped<IClassroomWorkbookImportStore, ClassroomWorkbookImportStore>();
        services.AddScoped<ICatalogImportReceipts, CatalogImportReceiptStore>();
        services.AddSingleton<ICatalogImportPreviewProtector, CatalogImportPreviewProtector>();
        services.AddSingleton<ICatalogWorkbookTemplates, PublishedWorkbookTemplates>();
        services.AddSingleton<WorkbookSheetReader>();
        services.AddSingleton<ICatalogWorkbookSheetReader>(provider => provider.GetRequiredService<WorkbookSheetReader>());
        services.AddSingleton<WorkbookSheetWriter>();
        services.AddSingleton<ICatalogWorkbookSheetWriter>(provider => provider.GetRequiredService<WorkbookSheetWriter>());
        services.AddKeyedScoped<ICatalogWorkbookExportReader, CatechistWorkbookExportReader>(WorkbookScreen.Catechists);
        services.AddKeyedScoped<ICatalogWorkbookExportReader, ClassroomWorkbookExportReader>(WorkbookScreen.Classrooms);
        services.AddSingleton<IChildImportBlankWriter, ChildImportBlankWriter>();
        services.AddSingleton<IChildImportWorkbookReader, ChildImportWorkbookReader>();
        services.AddSingleton<IChildExportWorkbookWriter, ChildExportWorkbookWriter>();
        services.AddSingleton<IChildImportPreviewProtector, ChildImportPreviewProtector>();
        services.AddScoped<ChildImportStore>();
        services.AddScoped<IChildImportStore>(provider => provider.GetRequiredService<ChildImportStore>());
        services.AddScoped<IChildImportMaintenance>(provider => provider.GetRequiredService<ChildImportStore>());
        services.AddScoped<IChildExportReader, ChildExportReader>();
        return services;
    }
}
