namespace EYMManagement.Application.Access;

public static class CatalogFunctions
{
    public const string AcademicYear = "ACADEMIC_YEAR";
    public const string Class = "CLASS";
    public const string Division = "DIVISION";
    public const string Child = "CHILD";
    public const string ChildEnrollment = "CHILD_ENROLLMENT";
    public const string Catechist = "CATECHIST";
    public const string CatechistAssignment = "CATECHIST_ASSIGNMENT";
    public const string LessonSchedule = "LESSON_SCHEDULE";
    public const string CatechistAttendance = "CATECHIST_ATTENDANCE";
    public const string CatechistQr = "CATECHIST_QR";
    public const string CatechistAttendanceLeave = "CATECHIST_ATTENDANCE_LEAVE";
    public const string Report = "REPORT";
    public const string Dashboard = "DASHBOARD";
    public const string QrAttendance = "QR_ATTENDANCE";
}

public static class CatalogActions
{
    public const string View = "VIEW";
    public const string Create = "CREATE";
    public const string Update = "UPDATE";
    public const string Delete = "DELETE";
    public const string Import = "IMPORT";
    public const string Export = "EXPORT";
    public const string Cancel = "CANCEL";
    public const string Issue = "ISSUE";
    public const string Reissue = "REISSUE";
    public const string Scan = "SCAN";
}

public static class CatalogPermissionKeys
{
    private static readonly string[] ResourceFunctions =
    [
        CatalogFunctions.AcademicYear,
        CatalogFunctions.Class,
        CatalogFunctions.Division,
        CatalogFunctions.Child,
        CatalogFunctions.Catechist
    ];

    private static readonly string[] ResourceActions =
    [
        CatalogActions.View,
        CatalogActions.Create,
        CatalogActions.Update,
        CatalogActions.Delete
    ];

    public static IReadOnlyList<string> Functions { get; } =
    [
        ..ResourceFunctions,
        CatalogFunctions.ChildEnrollment,
        CatalogFunctions.CatechistAssignment,
        CatalogFunctions.LessonSchedule,
        CatalogFunctions.CatechistAttendance,
        CatalogFunctions.CatechistQr,
        CatalogFunctions.QrAttendance,
        CatalogFunctions.CatechistAttendanceLeave,
        CatalogFunctions.Report,
        CatalogFunctions.Dashboard
    ];

    public static IReadOnlyList<string> Actions { get; } =
    [
        ..ResourceActions,
        CatalogActions.Import,
        CatalogActions.Export,
        CatalogActions.Cancel,
        CatalogActions.Issue,
        CatalogActions.Reissue,
        CatalogActions.Scan
    ];

    public static IReadOnlyList<PermissionKey> BootstrapGrants { get; } = ResourceFunctions
        .SelectMany(function => ResourceActions.Select(action => new PermissionKey(function, action)))
        .Concat(
        [
            new PermissionKey(CatalogFunctions.CatechistAssignment, CatalogActions.View),
            new PermissionKey(CatalogFunctions.CatechistAssignment, CatalogActions.Create),
            new PermissionKey(CatalogFunctions.CatechistAssignment, CatalogActions.Delete)
        ])
        .ToArray();

    public static IReadOnlyList<PermissionKey> Pairs { get; } =
    [
        ..BootstrapGrants,
        new PermissionKey(CatalogFunctions.Child, CatalogActions.Import),
        new PermissionKey(CatalogFunctions.Child, CatalogActions.Export),
        ..ResourceActions.Select(action => new PermissionKey(CatalogFunctions.ChildEnrollment, action)),
        new PermissionKey(CatalogFunctions.Catechist, CatalogActions.Import),
        new PermissionKey(CatalogFunctions.Catechist, CatalogActions.Export),
        new PermissionKey(CatalogFunctions.Class, CatalogActions.Import),
        new PermissionKey(CatalogFunctions.Class, CatalogActions.Export),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.View),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.Create),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.Update),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.Cancel),
        ..ResourceActions.Select(action => new PermissionKey(CatalogFunctions.CatechistAttendance, action)),
        new PermissionKey(CatalogFunctions.CatechistQr, CatalogActions.View),
        new PermissionKey(CatalogFunctions.CatechistQr, CatalogActions.Issue),
        new PermissionKey(CatalogFunctions.CatechistQr, CatalogActions.Export),
        new PermissionKey(CatalogFunctions.CatechistQr, CatalogActions.Reissue),
        new PermissionKey(CatalogFunctions.QrAttendance, CatalogActions.Scan),
        ..ResourceActions.Select(action => new PermissionKey(CatalogFunctions.CatechistAttendanceLeave, action)),
        new PermissionKey(CatalogFunctions.Report, CatalogActions.View),
        new PermissionKey(CatalogFunctions.Report, CatalogActions.Export),
        new PermissionKey(CatalogFunctions.Dashboard, CatalogActions.View)
    ];

    public static bool Contains(string function, string action) =>
        Pairs.Contains(new PermissionKey(function, action));
}
