using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

internal sealed class CatechistWorkbookImportPlanner(ICatechistWorkbookImportStore store,
    ICatalogRepository<Catechist> repository, TimeProvider clock)
{
    internal async Task<WorkbookImportPlan> PlanAsync(WorkbookImportKeys input, string mode, bool forUpdate, CancellationToken ct)
    {
        var plan = input.Plan;
        if (!plan.CountsComplete)
            return plan;
        var ids = input.TargetIds();
        var targets = ids.Length == 0
            ? new Dictionary<Guid, Catechist>()
            : (await store.ReadAsync(ids, forUpdate, ct)).ToDictionary(entity => entity.Id);

        var date = PersonValidationRules.VietnamToday(clock);
        foreach (var row in input.Rows)
        {
            ct.ThrowIfCancellationRequested();
            if (!input.ProcessMatched(row, targets, mode, out var current))
                continue;
            var before = plan.Issues.Count;
            var saint = input.Text(row, WorkbookField.SaintName, current?.SaintName, required: false);
            var surname = input.Text(row, WorkbookField.SurnameAndMiddleName, current?.SurnameAndMiddleName, required: true);
            var given = input.Text(row, WorkbookField.GivenName, current?.GivenName, required: true);
            var birth = Date(input, row, current?.DateOfBirth, date);
            if (plan.Issues.Count != before)
                continue;

            if (current is null)
            {
                var values = new { saint, surname, given, birth };
                plan.Create(row.Number, values, () => repository.Add(new Catechist(saint, surname!, given!, birth)));
            }
            else
            {
                var patch = new
                {
                    SaintName = input.Replaces(row, WorkbookField.SaintName) ? new FieldEdit<string?>(current.SaintName, saint) : null,
                    Surname = input.Replaces(row, WorkbookField.SurnameAndMiddleName) ? new FieldEdit<string?>(current.SurnameAndMiddleName, surname) : null,
                    Given = input.Replaces(row, WorkbookField.GivenName) ? new FieldEdit<string?>(current.GivenName, given) : null,
                    Birth = input.Replaces(row, WorkbookField.DateOfBirth) ? new FieldEdit<DateOnly>(current.DateOfBirth, birth) : null
                };
                plan.Update(row.Number, current.Id, patch, () =>
                {
                    current.Update(saint, surname!, given!, birth);
                    repository.Update(current);
                });
            }
        }

        return plan;
    }

    private static DateOnly Date(WorkbookImportKeys input, WorkbookImportRow row, DateOnly? current, DateOnly today)
    {
        var cell = input.Cell(row, WorkbookField.DateOfBirth);
        if (WorkbookImportKeys.IsBlank(cell))
        {
            if (current is { } existing && existing <= today)
                return existing;
            input.Issue(row, WorkbookField.DateOfBirth, "A date of birth is required and cannot be in the future.");
            return default;
        }
        if (WorkbookCellDates.TryDate(cell!, input.Sheet!, out var date) && date <= today)
            return date;
        input.Issue(row, WorkbookField.DateOfBirth, "The date of birth is not valid.");
        return default;
    }

    private sealed record FieldEdit<T>(T Previous, T Value);
}
