import { describe, expect, it } from "vitest";
import { getTableActionEligibility } from "@/components/tables/tableActions";

describe("Selection command eligibility (AC-16)", () => {
  it.each([
    [0, false, false, false],
    [1, false, true, true],
    [2, false, false, false],
    [0, true, false, false],
    [1, true, true, true],
    [2, true, false, true],
  ] as const)(
    "evaluates %i selected rows with bulk deletion %s",
    (count, bulkDelete, edit, remove) => {
      const result = getTableActionEligibility(count, { bulkDelete });
      expect(result).toMatchObject({
        create: true,
        import: true,
        export: true,
        edit,
        delete: remove,
      });
    },
  );
});
