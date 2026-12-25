import { seedAcademicYears } from "@/data/mocks/seedAcademicYears";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { academicYearDraftSchema } from "./academicYearsSchema";
import {
  AcademicYearRuleError,
  academicYearSortColumns,
  academicYearSortKey,
  type AcademicYear,
  type AcademicYearDraft,
  type AcademicYearId,
  type AcademicYearListQuery,
  type AcademicYearsDemoService,
} from "./academicYearsTypes";

function normalizeName(name: string) {
  return name.trim().toLocaleLowerCase("vi");
}

function rangesOverlap(
  a: Pick<AcademicYear, "startDate" | "endDate">,
  b: Pick<AcademicYear, "startDate" | "endDate">,
) {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

export function createAcademicYearsDemoService(
  seed: readonly AcademicYear[] = seedAcademicYears,
  getClassroomCount: (academicYearId: AcademicYearId) => number = () => 0,
): AcademicYearsDemoService {
  const years = new Map(seed.map((year) => [year.id, { ...year }]));
  let sequence = 0;

  function validateDomain(draft: AcademicYearDraft, ignoreId?: AcademicYearId) {
    const normalized = normalizeName(draft.name);
    for (const existing of years.values()) {
      if (existing.id === ignoreId) continue;
      if (normalizeName(existing.name) === normalized) {
        throw new AcademicYearRuleError("Tên năm học đã tồn tại.", "name");
      }
      if (rangesOverlap(draft, existing)) {
        throw new AcademicYearRuleError(
          `Khoảng thời gian trùng với năm học ${existing.name}.`,
          "startDate",
        );
      }
    }
  }

  return {
    async list(query: AcademicYearListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = normalizeVietnamese(query.q);
      const matching = [...years.values()].filter((year) =>
        normalizeVietnamese(year.name).includes(term),
      );
      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column = academicYearSortColumns[academicYearSortKey(query.sort)];
      matching.sort((a, b) => {
        const order =
          column === "name"
            ? viCollator.compare(a.name, b.name)
            : a[column].localeCompare(b[column]);
        return direction * order || a.id.localeCompare(b.id);
      });
      const offset = (query.page - 1) * query.pageSize;
      return {
        items: matching.slice(offset, offset + query.pageSize).map((year) => ({
          ...year,
          classroomCount: getClassroomCount(year.id),
        })),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: matching.length,
      };
    },
    async create(input) {
      const draft = academicYearDraftSchema.parse(input);
      validateDomain(draft);
      let id: string;
      do {
        id = `ay-demo-${++sequence}`;
      } while (years.has(id));
      const record: AcademicYear = { ...draft, id };
      years.set(id, record);
      return { ...record };
    },
    async update(id, input) {
      if (!years.has(id)) throw new Error("Không tìm thấy năm học.");
      const draft = academicYearDraftSchema.parse(input);
      validateDomain(draft, id);
      const record: AcademicYear = { ...draft, id };
      years.set(id, record);
      return { ...record };
    },
    async remove(id) {
      if (!years.has(id)) throw new Error("Không tìm thấy năm học.");
      if (getClassroomCount(id) > 0) {
        throw new AcademicYearRuleError(
          "Không thể xóa năm học đang có lớp học. Hãy xóa các lớp thuộc năm học này trước.",
        );
      }
      years.delete(id);
    },
    snapshot() {
      return [...years.values()].map((year) => ({ ...year }));
    },
  };
}
