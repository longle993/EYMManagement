namespace EYMManagement.Application.Access;

public static class CatalogFunctions
{
    public const string AcademicYear = "ACADEMIC_YEAR";
    public const string Class = "CLASS";
    public const string Division = "DIVISION";
    public const string Child = "CHILD";
    public const string Catechist = "CATECHIST";
    public const string CatechistAssignment = "CATECHIST_ASSIGNMENT";
    public const string LessonSchedule = "LESSON_SCHEDULE";
    public const string CatechistAttendance = "CATECHIST_ATTENDANCE";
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
        CatalogFunctions.CatechistAssignment,
        CatalogFunctions.LessonSchedule,
        CatalogFunctions.CatechistAttendance
    ];

    public static IReadOnlyList<string> Actions { get; } =
    [
        ..ResourceActions,
        CatalogActions.Import,
        CatalogActions.Export,
        CatalogActions.Cancel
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
        new PermissionKey(CatalogFunctions.Catechist, CatalogActions.Import),
        new PermissionKey(CatalogFunctions.Catechist, CatalogActions.Export),
        new PermissionKey(CatalogFunctions.Class, CatalogActions.Import),
        new PermissionKey(CatalogFunctions.Class, CatalogActions.Export),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.View),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.Create),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.Update),
        new PermissionKey(CatalogFunctions.LessonSchedule, CatalogActions.Cancel),
        ..ResourceActions.Select(action => new PermissionKey(CatalogFunctions.CatechistAttendance, action))
    ];

    public static bool Contains(string function, string action) =>
        Pairs.Contains(new PermissionKey(function, action));
}
