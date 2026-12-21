using System.Net;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class ClassroomImportTests
{
    [Fact]
    public async Task Exact_year_and_normalized_code_pairs_allow_same_code_in_other_years()
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Classrooms, "IMPORT");
        var yearOne = await FeatureTestApi.CreateYearAsync(client, 2026);
        var yearTwo = await FeatureTestApi.CreateYearAsync(client, 2027);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Fixture division");
        var blank = await Blank(client, Classrooms);
        var bytes = WithCells(blank, [.. Classroom(blank, 1, yearOne, "001", "One", division),
            .. Classroom(blank, 2, yearTwo, "001", "Two", division)]);
        var token = await ReviewToken(client, Classrooms, bytes);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Classrooms));
        using var confirm = await Apply(client, Classrooms, bytes, token);
        Counts(await Json(confirm, HttpStatusCode.OK, "Confirm Classroom rows"), 2, 0, 0);
        var rooms = await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Classrooms);
        Assert.Equal(2, rooms.Length);
        Assert.All(rooms, room =>
        {
            Assert.Equal("001", room.GetProperty("classCode").GetString());
            Assert.NotEqual(Guid.Empty, room.GetProperty("id").GetGuid());
        });
        Assert.Contains(rooms, room => room.GetProperty("academicYearId").GetGuid() == yearOne);
        Assert.Contains(rooms, room => room.GetProperty("academicYearId").GetGuid() == yearTwo);
    }

    [Fact]
    public async Task In_sheet_collisions_persisted_collisions_and_missing_references_block_all_writes()
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Classrooms, "IMPORT");
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Fixture division");
        var existing = await FeatureTestApi.CreateClassroomAsync(client, year, "A1", division);
        var blank = await Blank(client, Classrooms);
        var bytes = WithCells(blank, [.. Classroom(blank, 1, year, " a1 ", "Conflict", division),
            .. Classroom(blank, 2, year, "B", "Duplicate one", division),
            .. Classroom(blank, 3, year, " b ", "Duplicate two", division),
            .. Classroom(blank, 4, Guid.NewGuid(), "C", "Unknown year", division),
            .. Classroom(blank, 5, year, "D", "Unknown division", Guid.NewGuid()),
            .. Classroom(blank, 6, year, "E", "Valid sibling", division)]);
        using var preview = await Review(client, Classrooms, bytes);
        var report = await Json(preview, HttpStatusCode.UnprocessableEntity, "Classroom collisions and missing references");
        var header = Header(new ChildExportWorkbookAssertions(blank));
        var rows = report.GetProperty("errors").EnumerateArray()
            .Select(error => error.GetProperty("row").GetInt32()).Distinct().Order().ToArray();
        Assert.Equal(Enumerable.Range(header + 1, 5), rows);
        Assert.False(report.TryGetProperty("previewToken", out _));
        using var confirm = await Apply(client, Classrooms, bytes, null);
        await AssertProblemAsync(confirm, HttpStatusCode.Conflict, "import_preview_required");
        Assert.Equal(existing, Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Classrooms))
            .GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Overwrite_updates_mutable_fields_and_preserves_identity_year_code_and_assignment()
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Classrooms, "IMPORT");
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Fixture division");
        var otherDivision = await FeatureTestApi.CreateDivisionAsync(client, "Other division");
        var room = await FeatureTestApi.CreateClassroomAsync(client, year, "A1", division);
        var catechist = await FeatureTestApi.CreatePersonIdAsync(client, Catechists);
        await FeatureTestApi.AddAssignmentAsync(client, year, room, catechist);
        var blank = await Blank(client, Classrooms, "roster");
        var bad = WithCells(blank, Field(blank, 1, "Classroom ID", room.ToString()),
            Field(blank, 1, "Class code", "Not A1"));
        using var denied = await Review(client, Classrooms, bad, mode: Overwrite, template: "roster");
        Assert.False((await Json(denied, HttpStatusCode.UnprocessableEntity, "Attempted immutable code change"))
            .GetProperty("valid").GetBoolean());
        var good = WithCells(blank, Field(blank, 1, "Classroom ID", room.ToString()),
            Field(blank, 1, "Class code", " a1 "), Field(blank, 1, "Classroom name", "Renamed"),
            Field(blank, 1, "Division ID", otherDivision.ToString()));
        var token = await ReviewToken(client, Classrooms, good, Overwrite, "roster");
        using var confirmed = await Apply(client, Classrooms, good, token, Overwrite, "roster");
        Counts(await Json(confirmed, HttpStatusCode.OK, "Apply Classroom changes"), 0, 1, 0);
        var result = Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Classrooms));
        Assert.Equal(room, result.GetProperty("id").GetGuid());
        Assert.Equal(year, result.GetProperty("academicYearId").GetGuid());
        Assert.Equal("A1", result.GetProperty("classCode").GetString());
        Assert.Equal("Renamed", result.GetProperty("name").GetString());
        Assert.Equal(otherDivision, result.GetProperty("divisionId").GetGuid());
        var assigned = Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Assignments(year)));
        Assert.Equal(room, assigned.GetProperty("classroomId").GetGuid());
        Assert.Equal(catechist, assigned.GetProperty("catechistId").GetGuid());
    }
}
