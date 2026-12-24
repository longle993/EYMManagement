import { seedChildren } from "@/data/mocks/seedChildren";
import { childDraftSchema } from "./childrenSchema";
import type {
  Child,
  ChildDraft,
  ChildListQuery,
  ChildrenDemoService,
} from "./childrenTypes";

const nameOrder = new Intl.Collator("vi", { numeric: true });
const searchText = (value: string) =>
  value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .trim();

export function createChildrenDemoService(
  seed: readonly Child[] = seedChildren,
): ChildrenDemoService {
  const children = new Map(seed.map((child) => [child.id, { ...child }]));
  let sequence = 0;

  function createChild(input: ChildDraft) {
    let id: string;
    do {
      id = `demo-added-${++sequence}`;
    } while (children.has(id));
    const child = { ...input, id };
    children.set(id, child);
    return { ...child };
  }

  return {
    async list(query: ChildListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = searchText(query.q);
      const matching = [...children.values()].filter(
        (child) =>
          searchText(child.name).includes(term) &&
          (!query.division || child.division === query.division) &&
          (!query.bornFrom || child.birthDate >= query.bornFrom) &&
          (!query.bornTo || child.birthDate <= query.bornTo),
      );
      const direction = query.sort === "name-desc" ? -1 : 1;
      matching.sort(
        (a, b) =>
          direction * nameOrder.compare(a.name, b.name) ||
          a.id.localeCompare(b.id),
      );
      const offset = (query.page - 1) * query.pageSize;
      return {
        items: matching
          .slice(offset, offset + query.pageSize)
          .map((child) => ({ ...child })),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: matching.length,
      };
    },
    async create(input) {
      return createChild(childDraftSchema.parse(input));
    },
    async update(id, input) {
      if (!children.has(id)) throw new Error("Không tìm thấy thiếu nhi.");
      const child = { ...childDraftSchema.parse(input), id };
      children.set(id, child);
      return { ...child };
    },
    async remove(id) {
      if (!children.delete(id)) throw new Error("Không tìm thấy thiếu nhi.");
    },
    async applyImport(preview) {
      const records = preview.map((child) => childDraftSchema.parse(child));
      records.forEach(createChild);
      return { added: records.length };
    },
    snapshot() {
      return [...children.values()].map((child) => ({ ...child }));
    },
  };
}
