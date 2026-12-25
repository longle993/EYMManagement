import { describe, expect, it } from "vitest";
import { createCatechistAssignmentsDemoService } from "@/features/catechist-assignments/catechistAssignmentsDemoService";
import {
  CatechistAssignmentRuleError,
  type CatechistAssignmentListQuery,
} from "@/features/catechist-assignments/catechistAssignmentTypes";
import { createCatechistsDemoService } from "@/features/catechists/catechistsDemoService";
import { createClassroomsDemoService } from "@/features/classrooms/classroomsDemoService";
import { ClassroomRuleError } from "@/features/classrooms/classroomsTypes";

const years = [
  {
    id: "ay-2025-2026",
    name: "2025–2026",
    startDate: "2025-09-01",
    endDate: "2026-08-31",
  },
  {
    id: "ay-2026-2027",
    name: "2026–2027",
    startDate: "2026-09-01",
    endDate: "2027-08-31",
  },
];

const divisions = [
  { id: "div-au-nhi", name: "Ấu nhi" },
  { id: "div-thieu-nhi", name: "Thiếu nhi" },
];

const baseQuery: CatechistAssignmentListQuery = {
  q: "",
  academicYearId: null,
  classroomId: null,
  catechistId: null,
  sort: "class-code-asc",
  page: 1,
  pageSize: 25,
};

describe("catechistAssignmentsDemoService and delete guards", () => {
  it("validates existence, year/classroom membership, duplicate pairs, and allows many-to-many", async () => {
    const classrooms = createClassroomsDemoService(
      [
        {
          id: "cls-25-an-1",
          academicYearId: "ay-2025-2026",
          classCode: "AN-01",
          name: "Ấu nhi 1",
          divisionId: "div-au-nhi",
          division: "Ấu nhi",
        },
        {
          id: "cls-26-tn-1",
          academicYearId: "ay-2026-2027",
          classCode: "TN-01",
          name: "Thiếu nhi 1",
          divisionId: "div-thieu-nhi",
          division: "Thiếu nhi",
        },
      ],
      () => years,
      () => divisions,
    );
    const catechists = createCatechistsDemoService([
      {
        id: "cat-001",
        saintName: "Giuse",
        surnameAndMiddleName: "Nguyễn Văn",
        givenName: "An 01",
        dateOfBirth: "1998-05-10",
      },
      {
        id: "cat-002",
        saintName: "Maria",
        surnameAndMiddleName: "Trần Thị",
        givenName: "Bình 01",
        dateOfBirth: "1999-04-12",
      },
    ]);

    const service = createCatechistAssignmentsDemoService(
      [],
      () => years,
      () => classrooms.snapshot(),
      () => catechists.snapshot(),
    );

    // Unknown year, classroom, catechist
    await expect(
      service.create({
        academicYearId: "ay-missing",
        classroomId: "cls-25-an-1",
        catechistId: "cat-001",
      }),
    ).rejects.toThrow(CatechistAssignmentRuleError);
    await expect(
      service.create({
        academicYearId: "ay-2025-2026",
        classroomId: "cls-missing",
        catechistId: "cat-001",
      }),
    ).rejects.toThrow(CatechistAssignmentRuleError);
    await expect(
      service.create({
        academicYearId: "ay-2025-2026",
        classroomId: "cls-25-an-1",
        catechistId: "cat-missing",
      }),
    ).rejects.toThrow(CatechistAssignmentRuleError);

    // Year/classroom mismatch
    await expect(
      service.create({
        academicYearId: "ay-2026-2027",
        classroomId: "cls-25-an-1",
        catechistId: "cat-001",
      }),
    ).rejects.toThrow(CatechistAssignmentRuleError);
    expect(service.snapshot()).toHaveLength(0);

    // Valid create
    const a1 = await service.create({
      academicYearId: "ay-2025-2026",
      classroomId: "cls-25-an-1",
      catechistId: "cat-001",
    });

    // Duplicate pair rejected, existing records preserved
    await expect(
      service.create({
        academicYearId: "ay-2025-2026",
        classroomId: "cls-25-an-1",
        catechistId: "cat-001",
      }),
    ).rejects.toThrow("Giáo lý viên này đã được phân công vào lớp đã chọn.");
    expect(service.snapshot()).toHaveLength(1);

    // Two catechists in one classroom allowed
    await service.create({
      academicYearId: "ay-2025-2026",
      classroomId: "cls-25-an-1",
      catechistId: "cat-002",
    });

    // One catechist in multiple classrooms across years allowed
    await service.create({
      academicYearId: "ay-2026-2027",
      classroomId: "cls-26-tn-1",
      catechistId: "cat-001",
    });

    const page = await service.list(baseQuery, new AbortController().signal);
    expect(page.totalCount).toBe(3);
    expect(page.items[0].classCode).toBe("AN-01");
    expect(page.items[0].catechistName).toBe("Giuse Nguyễn Văn An 01");
    expect(service.countByClassroom("cls-25-an-1")).toBe(2);
    expect(service.countByCatechist("cat-001")).toBe(2);

    await service.remove(a1.id);
    expect(service.countByClassroom("cls-25-an-1")).toBe(1);
    expect(service.countByCatechist("cat-001")).toBe(1);
  });

  it("blocks classroom and catechist deletion until the last relevant assignment is removed", async () => {
    const ref: {
      assignments?: ReturnType<typeof createCatechistAssignmentsDemoService>;
    } = {};
    const classrooms = createClassroomsDemoService(
      [
        {
          id: "cls-26-an-1",
          academicYearId: "ay-2026-2027",
          classCode: "AN-01",
          name: "Ấu nhi 1",
          divisionId: "div-au-nhi",
          division: "Ấu nhi",
        },
      ],
      () => years,
      () => divisions,
      (classroomId) => ref.assignments?.countByClassroom(classroomId) ?? 0,
    );
    const catechists = createCatechistsDemoService(
      [
        {
          id: "cat-001",
          saintName: "Giuse",
          surnameAndMiddleName: "Nguyễn Văn",
          givenName: "An 01",
          dateOfBirth: "1998-05-10",
        },
      ],
      (catechistId) => ref.assignments?.countByCatechist(catechistId) ?? 0,
    );
    const assignments = createCatechistAssignmentsDemoService(
      [
        {
          id: "asg-1",
          classroomId: "cls-26-an-1",
          catechistId: "cat-001",
        },
      ],
      () => years,
      () => classrooms.snapshot(),
      () => catechists.snapshot(),
    );
    ref.assignments = assignments;

    await expect(classrooms.remove("cls-26-an-1")).rejects.toThrow(
      "Không thể xóa lớp học đang có giáo lý viên được phân công. Hãy gỡ phân công trước.",
    );
    await expect(classrooms.remove("cls-26-an-1")).rejects.toThrow(
      ClassroomRuleError,
    );
    expect(classrooms.snapshot()).toHaveLength(1);

    await expect(catechists.remove("cat-001")).rejects.toThrow(
      "Không thể xóa giáo lý viên đang có phân công lớp học. Hãy gỡ phân công trước.",
    );
    expect(catechists.snapshot()).toHaveLength(1);

    await assignments.remove("asg-1");
    await classrooms.remove("cls-26-an-1");
    await catechists.remove("cat-001");
    expect(classrooms.snapshot()).toHaveLength(0);
    expect(catechists.snapshot()).toHaveLength(0);
  });
});
