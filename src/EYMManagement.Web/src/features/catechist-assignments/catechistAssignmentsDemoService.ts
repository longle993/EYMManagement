import { seedCatechistAssignments } from "@/data/mocks/seedCatechistAssignments";
import type { AcademicYear } from "@/features/academic-years/academicYearsTypes";
import type { Catechist } from "@/features/catechists/catechistsTypes";
import type { Classroom } from "@/features/classrooms/classroomsTypes";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { catechistAssignmentDraftSchema } from "./catechistAssignmentSchema";
import {
  CatechistAssignmentRuleError,
  catechistAssignmentSortColumns,
  catechistAssignmentSortKey,
  type CatechistAssignment,
  type CatechistAssignmentDraft,
  type CatechistAssignmentListQuery,
  type CatechistAssignmentRow,
  type CatechistAssignmentsDemoService,
} from "./catechistAssignmentTypes";

export function formatCatechistFullName(
  catechist: Pick<
    Catechist,
    "saintName" | "surnameAndMiddleName" | "givenName"
  >,
) {
  return [
    catechist.saintName,
    catechist.surnameAndMiddleName,
    catechist.givenName,
  ]
    .filter(Boolean)
    .join(" ");
}

export function createCatechistAssignmentsDemoService(
  seed: readonly CatechistAssignment[] = seedCatechistAssignments,
  getAcademicYears: () => readonly AcademicYear[] = () => [],
  getClassrooms: () => readonly Classroom[] = () => [],
  getCatechists: () => readonly Catechist[] = () => [],
): CatechistAssignmentsDemoService {
  const assignments = new Map<string, CatechistAssignment>(
    seed.map((item) => [item.id, { ...item }]),
  );
  let sequence = 0;

  return {
    async list(query: CatechistAssignmentListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const yearsById = new Map(getAcademicYears().map((y) => [y.id, y]));
      const classroomsById = new Map(getClassrooms().map((c) => [c.id, c]));
      const catechistsById = new Map(getCatechists().map((c) => [c.id, c]));
      const term = normalizeVietnamese(query.q);

      const rows: CatechistAssignmentRow[] = [...assignments.values()]
        .map((item) => {
          const classroom = classroomsById.get(item.classroomId);
          const academicYearId = classroom?.academicYearId ?? "";
          const year = yearsById.get(academicYearId);
          const catechist = catechistsById.get(item.catechistId);
          return {
            ...item,
            academicYearId,
            academicYearName: year?.name ?? academicYearId,
            classCode: classroom?.classCode ?? item.classroomId,
            classroomName: classroom?.name ?? "",
            divisionName: classroom?.division ?? "",
            catechistName: catechist
              ? formatCatechistFullName(catechist)
              : item.catechistId,
          };
        })
        .filter(
          (row) =>
            (!term ||
              normalizeVietnamese(
                `${row.classCode} ${row.classroomName} ${row.catechistName}`,
              ).includes(term)) &&
            (!query.academicYearId ||
              row.academicYearId === query.academicYearId) &&
            (!query.classroomId || row.classroomId === query.classroomId) &&
            (!query.catechistId || row.catechistId === query.catechistId),
        );

      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column =
        catechistAssignmentSortColumns[catechistAssignmentSortKey(query.sort)];
      rows.sort((a, b) => {
        const primary = viCollator.compare(a[column], b[column]);
        if (primary !== 0) return direction * primary;
        const codeTie = viCollator.compare(a.classCode, b.classCode);
        if (codeTie !== 0) return codeTie;
        const nameTie = viCollator.compare(a.catechistName, b.catechistName);
        return nameTie || a.id.localeCompare(b.id);
      });

      const offset = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(offset, offset + query.pageSize),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: rows.length,
      };
    },
    async create(input: CatechistAssignmentDraft) {
      const draft = catechistAssignmentDraftSchema.parse(input);
      const years = getAcademicYears();
      if (!years.some((year) => year.id === draft.academicYearId)) {
        throw new CatechistAssignmentRuleError(
          "Năm học đã chọn không tồn tại.",
          "academicYearId",
        );
      }
      const classroom = getClassrooms().find(
        (item) => item.id === draft.classroomId,
      );
      if (!classroom) {
        throw new CatechistAssignmentRuleError(
          "Lớp học đã chọn không tồn tại.",
          "classroomId",
        );
      }
      if (classroom.academicYearId !== draft.academicYearId) {
        throw new CatechistAssignmentRuleError(
          "Lớp học đã chọn không thuộc năm học đã chọn.",
          "classroomId",
        );
      }
      const catechist = getCatechists().find(
        (item) => item.id === draft.catechistId,
      );
      if (!catechist) {
        throw new CatechistAssignmentRuleError(
          "Giáo lý viên đã chọn không tồn tại.",
          "catechistId",
        );
      }
      for (const existing of assignments.values()) {
        if (
          existing.classroomId === draft.classroomId &&
          existing.catechistId === draft.catechistId
        ) {
          throw new CatechistAssignmentRuleError(
            "Giáo lý viên này đã được phân công vào lớp đã chọn.",
            "catechistId",
          );
        }
      }
      let id: string;
      do {
        id = `asg-demo-${++sequence}`;
      } while (assignments.has(id));
      const record: CatechistAssignment = {
        id,
        classroomId: draft.classroomId,
        catechistId: draft.catechistId,
      };
      assignments.set(id, record);
      return { ...record };
    },
    async remove(id) {
      if (!assignments.delete(id))
        throw new Error("Không tìm thấy phân công giáo lý viên.");
    },
    countByClassroom(classroomId) {
      let count = 0;
      for (const item of assignments.values()) {
        if (item.classroomId === classroomId) count += 1;
      }
      return count;
    },
    countByCatechist(catechistId) {
      let count = 0;
      for (const item of assignments.values()) {
        if (item.catechistId === catechistId) count += 1;
      }
      return count;
    },
    snapshot() {
      return [...assignments.values()].map((item) => ({ ...item }));
    },
  };
}
