import { describe, expect, it } from "vitest";
import { createAcademicYearsDemoService } from "@/features/academic-years/academicYearsDemoService";
import { AcademicYearRuleError } from "@/features/academic-years/academicYearsTypes";

describe("academicYearsDemoService", () => {
  it("rejects duplicate trimmed case-insensitive names and overlapping ranges", async () => {
    const service = createAcademicYearsDemoService([
      {
        id: "ay-1",
        name: "2026–2027",
        startDate: "2026-09-01",
        endDate: "2027-08-31",
      },
    ]);

    await expect(
      service.create({
        name: "  2026–2027  ",
        startDate: "2027-09-01",
        endDate: "2028-08-31",
      }),
    ).rejects.toThrow(AcademicYearRuleError);

    // Shared end/start boundary overlap
    await expect(
      service.create({
        name: "2027–2028",
        startDate: "2027-08-31",
        endDate: "2028-08-31",
      }),
    ).rejects.toThrow(/trùng/);

    // Full containment overlap
    await expect(
      service.create({
        name: "Inside",
        startDate: "2026-10-01",
        endDate: "2027-05-01",
      }),
    ).rejects.toThrow(/trùng/);

    // Surrounding containment overlap
    await expect(
      service.create({
        name: "Outside",
        startDate: "2026-01-01",
        endDate: "2028-01-01",
      }),
    ).rejects.toThrow(/trùng/);

    // Next-day adjacent 1-day range succeeds
    const created = await service.create({
      name: "2027–2028",
      startDate: "2027-09-01",
      endDate: "2027-09-01",
    });
    expect(created.name).toBe("2027–2028");
  });

  it("refuses deletion while linked classrooms exist and allows deleting empty years", async () => {
    let linkedCount = 2;
    const service = createAcademicYearsDemoService(
      [
        {
          id: "ay-1",
          name: "2026–2027",
          startDate: "2026-09-01",
          endDate: "2027-08-31",
        },
      ],
      (id) => (id === "ay-1" ? linkedCount : 0),
    );

    await expect(service.remove("ay-1")).rejects.toThrow(/đang có lớp học/);
    expect(service.snapshot()).toHaveLength(1);

    linkedCount = 0;
    await service.remove("ay-1");
    expect(service.snapshot()).toHaveLength(0);
  });
});
