import { seedDivisions } from "@/data/mocks/seedDivisions";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { divisionDraftSchema } from "./divisionSchema";
import {
  DivisionRuleError,
  divisionSortColumns,
  divisionSortKey,
  type Division,
  type DivisionDraft,
  type DivisionId,
  type DivisionListQuery,
  type DivisionRow,
  type DivisionsDemoService,
} from "./divisionTypes";

function normalizeDivisionName(name: string) {
  return name.trim().toLocaleLowerCase("vi");
}

export function createDivisionsDemoService(
  seed: readonly Division[] = seedDivisions,
  getClassroomCount: (divisionId: DivisionId) => number = () => 0,
): DivisionsDemoService {
  const divisions = new Map(seed.map((item) => [item.id, { ...item }]));
  let sequence = 0;

  function assertUniqueName(name: string, ignoreId?: DivisionId) {
    const normalized = normalizeDivisionName(name);
    for (const existing of divisions.values()) {
      if (existing.id === ignoreId) continue;
      if (normalizeDivisionName(existing.name) === normalized) {
        throw new DivisionRuleError("Tên ngành đã tồn tại.", "name");
      }
    }
  }

  return {
    async list(query: DivisionListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = normalizeVietnamese(query.q);
      const rows: DivisionRow[] = [...divisions.values()]
        .filter(
          (item) => !term || normalizeVietnamese(item.name).includes(term),
        )
        .map((item) => ({
          ...item,
          classroomCount: getClassroomCount(item.id),
        }));

      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column = divisionSortColumns[divisionSortKey(query.sort)];
      rows.sort((a, b) => {
        const primary =
          column === "classroomCount"
            ? a.classroomCount - b.classroomCount
            : viCollator.compare(a.name, b.name);
        if (primary !== 0) return direction * primary;
        const nameTie = viCollator.compare(a.name, b.name);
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
    async create(input: DivisionDraft) {
      const draft = divisionDraftSchema.parse(input);
      assertUniqueName(draft.name);
      let id: string;
      do {
        id = `div-demo-${++sequence}`;
      } while (divisions.has(id));
      const record: Division = { ...draft, id };
      divisions.set(id, record);
      return { ...record };
    },
    async update(id: DivisionId, input: DivisionDraft) {
      if (!divisions.has(id)) throw new Error("Không tìm thấy ngành.");
      const draft = divisionDraftSchema.parse(input);
      assertUniqueName(draft.name, id);
      const record: Division = { ...draft, id };
      divisions.set(id, record);
      return { ...record };
    },
    async remove(id: DivisionId) {
      if (!divisions.has(id)) throw new Error("Không tìm thấy ngành.");
      if (getClassroomCount(id) > 0) {
        throw new DivisionRuleError(
          "Không thể xóa ngành đang có lớp học. Hãy chuyển hoặc xóa các lớp thuộc ngành này trước.",
        );
      }
      divisions.delete(id);
    },
    snapshot() {
      return [...divisions.values()].map((item) => ({ ...item }));
    },
  };
}
