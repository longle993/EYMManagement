import { seedCatechists } from "@/data/mocks/seedCatechists";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { catechistDraftSchema } from "./catechistsSchema";
import {
  catechistSortColumns,
  catechistSortKey,
  type Catechist,
  type CatechistDraft,
  type CatechistListQuery,
  type CatechistsDemoService,
} from "./catechistsTypes";

export class CatechistRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatechistRuleError";
  }
}

export function createCatechistsDemoService(
  seed: readonly Catechist[] = seedCatechists,
  getAssignmentCount: (catechistId: string) => number = () => 0,
): CatechistsDemoService {
  const catechists = new Map(seed.map((item) => [item.id, { ...item }]));
  let sequence = 0;

  function createRecord(input: CatechistDraft) {
    const draft = catechistDraftSchema.parse(input);
    let id: string;
    do {
      id = `cat-demo-${++sequence}`;
    } while (catechists.has(id));
    const record: Catechist = { ...draft, id };
    catechists.set(id, record);
    return { ...record };
  }

  return {
    async list(query: CatechistListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = normalizeVietnamese(query.q);
      const matching = [...catechists.values()].filter((item) => {
        const fullText = normalizeVietnamese(
          `${item.saintName} ${item.surnameAndMiddleName} ${item.givenName}`,
        );
        return (
          (!term || fullText.includes(term)) &&
          (!query.bornFrom || item.dateOfBirth >= query.bornFrom) &&
          (!query.bornTo || item.dateOfBirth <= query.bornTo)
        );
      });

      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column = catechistSortColumns[catechistSortKey(query.sort)];
      matching.sort((a, b) => {
        const left = a[column];
        const right = b[column];
        if (column === "saintName" && Boolean(left) !== Boolean(right))
          return left ? -1 : 1;
        const primary =
          column === "dateOfBirth"
            ? left.localeCompare(right)
            : viCollator.compare(left, right);
        if (primary !== 0) return direction * primary;
        const tie = viCollator.compare(
          a.surnameAndMiddleName,
          b.surnameAndMiddleName,
        );
        return tie || a.id.localeCompare(b.id);
      });

      const offset = (query.page - 1) * query.pageSize;
      return {
        items: matching
          .slice(offset, offset + query.pageSize)
          .map((item) => ({ ...item })),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: matching.length,
      };
    },
    async create(input) {
      return createRecord(input);
    },
    async update(id, input) {
      if (!catechists.has(id)) throw new Error("Không tìm thấy giáo lý viên.");
      const updated: Catechist = { ...catechistDraftSchema.parse(input), id };
      catechists.set(id, updated);
      return { ...updated };
    },
    async remove(id) {
      if (!catechists.has(id))
        throw new Error("Không tìm thấy giáo lý viên.");
      if (getAssignmentCount(id) > 0) {
        throw new CatechistRuleError(
          "Không thể xóa giáo lý viên đang có phân công lớp học. Hãy gỡ phân công trước.",
        );
      }
      catechists.delete(id);
    },
    async applyImport(preview) {
      const records = preview.map((item) => catechistDraftSchema.parse(item));
      records.forEach(createRecord);
      return { added: records.length };
    },
    snapshot() {
      return [...catechists.values()].map((item) => ({ ...item }));
    },
  };
}
