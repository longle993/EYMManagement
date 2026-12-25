import { describe, expect, it } from "vitest";
import { createClassroomsDemoService } from "@/features/classrooms/classroomsDemoService";
import { ClassroomRuleError } from "@/features/classrooms/classroomsTypes";

const years = [
  {
    id: "ay-1",
    name: "2026–2027",
    startDate: "2026-09-01",
    endDate: "2027-08-31",
  },
  {
    id: "ay-2",
    name: "2027–2028",
    startDate: "2027-09-01",
    endDate: "2028-08-31",
  },
];

describe("classroomsDemoService", () => {
  it("enforces normalized per-year code uniqueness while allowing cross-year reuse and shared names", async () => {
    const service = createClassroomsDemoService([], () => years);
    const first = await service.create({
      academicYearId: "ay-1",
      classCode: "AN-01",
      name: "Ấu nhi 1",
      division: "Ấu nhi",
    });

    // Duplicate normalized code in same year is rejected
    await expect(
      service.create({
        academicYearId: "ay-1",
        classCode: "  an-01 ",
        name: "Ấu nhi 2",
        division: "Ấu nhi",
      }),
    ).rejects.toThrow(ClassroomRuleError);

    // Same name with different code in same year is allowed
    const second = await service.create({
      academicYearId: "ay-1",
      classCode: "AN-02",
      name: "Ấu nhi 1",
      division: "Ấu nhi",
    });
    expect(second.name).toBe("Ấu nhi 1");

    // Same code in another year is allowed
    const nextYear = await service.create({
      academicYearId: "ay-2",
      classCode: "AN-01",
      name: "Ấu nhi 1",
      division: "Ấu nhi",
    });
    expect(nextYear.academicYearId).toBe("ay-2");

    // Immutable year and code on update
    await expect(
      service.update(first.id, {
        academicYearId: "ay-2",
        classCode: "AN-01",
        name: "Ấu nhi mới",
        division: "Thiếu nhi",
      }),
    ).rejects.toThrow(/Không thể thay đổi năm học/);

    await expect(
      service.update(first.id, {
        academicYearId: "ay-1",
        classCode: "AN-99",
        name: "Ấu nhi mới",
        division: "Thiếu nhi",
      }),
    ).rejects.toThrow(/Không thể thay đổi mã lớp/);

    const updated = await service.update(first.id, {
      academicYearId: "ay-1",
      classCode: "AN-01",
      name: "Ấu nhi nâng cao",
      division: "Thiếu nhi",
    });
    expect(updated.name).toBe("Ấu nhi nâng cao");
    expect(updated.division).toBe("Thiếu nhi");
  });
});
