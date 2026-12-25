import { seedClassrooms } from "@/data/mocks/seedClassrooms";
import {
  legacyDivisionIdByName,
  seedDivisions,
} from "@/data/mocks/seedDivisions";
import type {
  AcademicYear,
  AcademicYearId,
} from "@/features/academic-years/academicYearsTypes";
import type { Division, DivisionId } from "@/features/divisions/divisionTypes";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { classroomDraftSchema } from "./classroomsSchema";
import {
  ClassroomRuleError,
  classroomSortColumns,
  classroomSortKey,
  type Classroom,
  type ClassroomDraft,
  type ClassroomListQuery,
  type ClassroomRow,
  type ClassroomsDemoService,
} from "./classroomsTypes";

function normalizeCode(code: string) {
  return code.trim().toLocaleLowerCase("vi");
}

function normalizeLabel(value: string) {
  return value.trim().toLocaleLowerCase("vi");
}

interface StoredClassroom {
  id: string;
  academicYearId: AcademicYearId;
  classCode: string;
  name: string;
  divisionId: DivisionId;
  fallbackDivision: string;
}

export function createClassroomsDemoService(
  seed: readonly Classroom[] = seedClassrooms,
  getAcademicYears: () => readonly AcademicYear[] = () => [],
  getDivisions: () => readonly Division[] = () => seedDivisions,
  getAssignmentCount: (classroomId: string) => number = () => 0,
): ClassroomsDemoService {
  function resolveDivisionInput(value: string): {
    id: DivisionId;
    name: string;
  } {
    const divisions = getDivisions();
    const byId = divisions.find((division) => division.id === value);
    if (byId) return byId;
    const normalized = normalizeLabel(value);
    const byName = divisions.find(
      (division) => normalizeLabel(division.name) === normalized,
    );
    if (byName) return byName;
    if (divisions.length > 0) {
      throw new ClassroomRuleError(
        "Ngành đã chọn không tồn tại.",
        "division",
      );
    }
    return {
      id: legacyDivisionIdByName[value] ?? value,
      name: value,
    };
  }

  function resolveDivisionName(
    divisionId: DivisionId,
    fallback: string,
  ): string {
    return (
      getDivisions().find((division) => division.id === divisionId)?.name ??
      fallback
    );
  }

  function toStored(item: Classroom): StoredClassroom {
    const divisionId =
      item.divisionId ??
      legacyDivisionIdByName[item.division] ??
      getDivisions().find(
        (division) =>
          division.id === item.division ||
          normalizeLabel(division.name) === normalizeLabel(item.division),
      )?.id ??
      item.division;
    return {
      id: item.id,
      academicYearId: item.academicYearId,
      classCode: item.classCode,
      name: item.name,
      divisionId,
      fallbackDivision: item.division,
    };
  }

  function toPublic(item: StoredClassroom): Classroom {
    return {
      id: item.id,
      academicYearId: item.academicYearId,
      classCode: item.classCode,
      name: item.name,
      divisionId: item.divisionId,
      division: resolveDivisionName(item.divisionId, item.fallbackDivision),
    };
  }

  const classrooms = new Map<string, StoredClassroom>(
    seed.map((item) => [item.id, toStored(item)]),
  );
  let sequence = 0;

  function resolveYearName(academicYearId: AcademicYearId) {
    return (
      getAcademicYears().find((year) => year.id === academicYearId)?.name ??
      academicYearId
    );
  }

  function assertYearExists(academicYearId: AcademicYearId) {
    const years = getAcademicYears();
    if (years.length > 0 && !years.some((year) => year.id === academicYearId)) {
      throw new ClassroomRuleError(
        "Năm học đã chọn không tồn tại.",
        "academicYearId",
      );
    }
  }

  function createRecord(input: ClassroomDraft) {
    const draft = classroomDraftSchema.parse(input);
    assertYearExists(draft.academicYearId);
    const resolvedDivision = resolveDivisionInput(draft.division);
    const normalized = normalizeCode(draft.classCode);
    for (const existing of classrooms.values()) {
      if (
        existing.academicYearId === draft.academicYearId &&
        normalizeCode(existing.classCode) === normalized
      ) {
        throw new ClassroomRuleError(
          "Mã lớp đã tồn tại trong năm học này.",
          "classCode",
        );
      }
    }
    let id: string;
    do {
      id = `cls-demo-${++sequence}`;
    } while (classrooms.has(id));
    const stored: StoredClassroom = {
      id,
      academicYearId: draft.academicYearId,
      classCode: draft.classCode,
      name: draft.name,
      divisionId: resolvedDivision.id,
      fallbackDivision: resolvedDivision.name,
    };
    classrooms.set(id, stored);
    return toPublic(stored);
  }

  return {
    async list(query: ClassroomListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = normalizeVietnamese(query.q);
      const rows: ClassroomRow[] = [...classrooms.values()]
        .map((stored) => {
          const item = toPublic(stored);
          return {
            ...item,
            academicYearName: resolveYearName(item.academicYearId),
          };
        })
        .filter(
          (item) =>
            (!term ||
              normalizeVietnamese(`${item.classCode} ${item.name}`).includes(
                term,
              )) &&
            (!query.academicYearId ||
              item.academicYearId === query.academicYearId) &&
            (!query.division ||
              item.divisionId === query.division ||
              item.division === query.division),
        );

      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column = classroomSortColumns[classroomSortKey(query.sort)];
      rows.sort((a, b) => {
        const primary = viCollator.compare(a[column], b[column]);
        if (primary !== 0) return direction * primary;
        const yearTie = viCollator.compare(
          a.academicYearName,
          b.academicYearName,
        );
        return yearTie || a.id.localeCompare(b.id);
      });

      const offset = (query.page - 1) * query.pageSize;
      return {
        items: rows.slice(offset, offset + query.pageSize),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: rows.length,
      };
    },
    async create(input) {
      return createRecord(input);
    },
    async update(id, input) {
      const existing = classrooms.get(id);
      if (!existing) throw new Error("Không tìm thấy lớp học.");
      const draft = classroomDraftSchema.parse(input);
      if (draft.academicYearId !== existing.academicYearId) {
        throw new ClassroomRuleError(
          "Không thể thay đổi năm học của lớp đã tạo.",
          "academicYearId",
        );
      }
      if (
        normalizeCode(draft.classCode) !== normalizeCode(existing.classCode)
      ) {
        throw new ClassroomRuleError(
          "Không thể thay đổi mã lớp của lớp đã tạo.",
          "classCode",
        );
      }
      const resolvedDivision = resolveDivisionInput(draft.division);
      const updated: StoredClassroom = {
        ...existing,
        name: draft.name,
        divisionId: resolvedDivision.id,
        fallbackDivision: resolvedDivision.name,
      };
      classrooms.set(id, updated);
      return toPublic(updated);
    },
    async remove(id) {
      if (!classrooms.has(id)) throw new Error("Không tìm thấy lớp học.");
      if (getAssignmentCount(id) > 0) {
        throw new ClassroomRuleError(
          "Không thể xóa lớp học đang có giáo lý viên được phân công. Hãy gỡ phân công trước.",
        );
      }
      classrooms.delete(id);
    },
    async applyImport(preview) {
      let added = 0;
      for (const item of preview) {
        const draft = classroomDraftSchema.parse(item);
        assertYearExists(draft.academicYearId);
        resolveDivisionInput(draft.division);
        const normalized = normalizeCode(draft.classCode);
        const exists = [...classrooms.values()].some(
          (existing) =>
            existing.academicYearId === draft.academicYearId &&
            normalizeCode(existing.classCode) === normalized,
        );
        if (!exists) {
          createRecord(draft);
          added += 1;
        }
      }
      return { added };
    },
    countByAcademicYear(academicYearId) {
      let count = 0;
      for (const item of classrooms.values()) {
        if (item.academicYearId === academicYearId) count += 1;
      }
      return count;
    },
    countByDivision(divisionId) {
      let count = 0;
      for (const item of classrooms.values()) {
        if (item.divisionId === divisionId) count += 1;
      }
      return count;
    },
    snapshot() {
      return [...classrooms.values()].map(toPublic);
    },
  };
}
