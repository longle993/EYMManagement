using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

internal sealed class ClassroomWorkbookImportPlanner(IClassroomWorkbookImportStore store,
    ICatalogRepository<Classroom> repository)
{
    internal async Task<WorkbookImportPlan> PlanAsync(WorkbookImportKeys input, string mode, bool forUpdate, CancellationToken ct)
    {
        var plan = input.Plan;
        if (!plan.CountsComplete || input.Rows.Count == 0)
            return plan;

        var candidates = input.Rows.Where(row => row.Id is null).ToDictionary(row => row.Number, row => Slot(input, row));
        var slots = candidates.Values.OfType<ClassroomCodeSlot>().ToArray();
        var duplicates = slots.GroupBy(slot => slot).Where(group => group.Count() > 1).Select(group => group.Key).ToHashSet();
        var lookups = new ClassroomImportLookups(input.TargetIds(),
            Ids(input, WorkbookField.AcademicYearId, input.Rows.Where(row => row.Id is null)),
            Ids(input, WorkbookField.DivisionId, input.Rows.Where(row => row.Id is null || mode == ChildImportModes.Overwrite)),
            slots.Distinct().ToArray());
        var facts = await store.ReadAsync(lookups, forUpdate, ct);
        var occupied = facts.Occupied.ToHashSet();
        var years = facts.Years.ToHashSet();
        var divisions = facts.Divisions.ToHashSet();
        var targets = facts.Targets.ToDictionary(existing => existing.Id);

        foreach (var row in input.Rows)
        {
            ct.ThrowIfCancellationRequested();
            if (!input.ProcessMatched(row, targets, mode, out var current))
                continue;

            var before = plan.Issues.Count;
            var year = Reference(input, row, WorkbookField.AcademicYearId, current?.AcademicYearId);
            var division = Reference(input, row, WorkbookField.DivisionId, current?.DivisionId);
            var code = input.Text(row, WorkbookField.ClassCode, current?.ClassCode, required: true);
            var name = input.Text(row, WorkbookField.Name, current?.Name, required: true);

            if (division.HasValue && (current is null || input.Replaces(row, WorkbookField.DivisionId)) &&
                !divisions.Contains(division.Value))
                input.Issue(row, WorkbookField.DivisionId, "The division does not exist.");

            if (current is null)
            {
                if (year.HasValue && !years.Contains(year.Value))
                    input.Issue(row, WorkbookField.AcademicYearId, "The academic year does not exist.");
                if (candidates[row.Number] is { } slot && (duplicates.Contains(slot) || occupied.Contains(slot)))
                    input.Issue(row, WorkbookField.ClassCode, "The class code is already used in this academic year.",
                        "duplicate_class_code");
                if (plan.Issues.Count == before)
                {
                    var values = new { year, code, name, division };
                    plan.Create(row.Number, values, () => repository.Add(new Classroom(year!.Value, code!, name!, division!.Value)));
                }
                continue;
            }

            var yearSupplied = input.Replaces(row, WorkbookField.AcademicYearId);
            var codeSupplied = input.Replaces(row, WorkbookField.ClassCode);
            if (yearSupplied && year.HasValue && year != current.AcademicYearId)
                input.Issue(row, WorkbookField.AcademicYearId, "The academic year is immutable.");
            if (codeSupplied && code is not null && CatalogText.Key(code) != CatalogText.Key(current.ClassCode))
                input.Issue(row, WorkbookField.ClassCode, "The class code is immutable.");
            if (plan.Issues.Count != before)
                continue;

            var patch = new
            {
                Year = yearSupplied ? current.AcademicYearId : (Guid?)null,
                Code = codeSupplied ? CatalogText.Key(current.ClassCode) : null,
                Name = input.Replaces(row, WorkbookField.Name) ? new FieldEdit<string?>(current.Name, name) : null,
                Division = input.Replaces(row, WorkbookField.DivisionId) ? new FieldEdit<Guid>(current.DivisionId, division!.Value) : null
            };
            plan.Update(row.Number, current.Id, patch, () =>
            {
                var entity = current.Entity ?? throw new InvalidOperationException("A tracked Classroom is required to stage an update.");
                entity.Update(name!, division!.Value);
                repository.Update(entity);
            });
        }
        return plan;
    }

    private static Guid[] Ids(WorkbookImportKeys input, WorkbookField field, IEnumerable<WorkbookImportRow> rows) =>
        rows.Select(row => WorkbookImportKeys.ParseId(input.Cell(row, field))).OfType<Guid>().Distinct().ToArray();

    private static ClassroomCodeSlot? Slot(WorkbookImportKeys input, WorkbookImportRow row)
    {
        var cell = input.Cell(row, WorkbookField.ClassCode);
        if (cell?.Kind != ImportCellKind.Text || WorkbookImportKeys.IsBlank(cell))
            return null;
        var year = WorkbookImportKeys.ParseId(input.Cell(row, WorkbookField.AcademicYearId));
        return year is { } id ? new(id, CatalogText.Key(cell.Text!)) : null;
    }

    private static Guid? Reference(WorkbookImportKeys input, WorkbookImportRow row, WorkbookField field, Guid? current)
    {
        var cell = input.Cell(row, field);
        if (WorkbookImportKeys.IsBlank(cell) && current.HasValue)
            return current;
        if (WorkbookImportKeys.ParseId(cell) is { } parsed)
            return parsed;
        input.Issue(row, field, "A valid reference ID is required.");
        return null;
    }

    private sealed record FieldEdit<T>(T Previous, T Value);
}
