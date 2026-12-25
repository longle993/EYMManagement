import { seedChildren } from "@/data/mocks/seedChildren";
import {
  legacyDivisionIdByName,
  seedDivisions,
} from "@/data/mocks/seedDivisions";
import type { Division, DivisionId } from "@/features/divisions/divisionTypes";
import { normalizeVietnamese, viCollator } from "@/lib/vietnamese";
import { childDraftSchema } from "./childrenSchema";
import { childSortColumns, childSortKey } from "./childrenTypes";
import type {
  Child,
  ChildDraft,
  ChildListQuery,
  ChildrenDemoService,
} from "./childrenTypes";

const nameOrder = viCollator;
const searchText = normalizeVietnamese;

function normalizeLabel(value: string) {
  return value.trim().toLocaleLowerCase("vi");
}

interface StoredChild {
  id: string;
  name: string;
  birthDate: string;
  divisionId?: DivisionId;
  fallbackDivision: string;
  classroom: string;
}

export function createChildrenDemoService(
  seed: readonly Child[] = seedChildren,
  getDivisions: () => readonly Division[] = () => seedDivisions,
): ChildrenDemoService {
  function resolveDivision(value: string): {
    divisionId?: DivisionId;
    label: string;
  } {
    const divisions = getDivisions();
    const byId = divisions.find((division) => division.id === value);
    if (byId) return { divisionId: byId.id, label: byId.name };
    const normalized = normalizeLabel(value);
    const byName = divisions.find(
      (division) => normalizeLabel(division.name) === normalized,
    );
    if (byName) return { divisionId: byName.id, label: byName.name };
    return {
      divisionId: legacyDivisionIdByName[value],
      label: value,
    };
  }

  function toStored(child: Child): StoredChild {
    if (child.divisionId) {
      const liveById = getDivisions().find(
        (division) => division.id === child.divisionId,
      );
      return {
        id: child.id,
        name: child.name,
        birthDate: child.birthDate,
        divisionId: child.divisionId,
        fallbackDivision: liveById?.name ?? child.division,
        classroom: child.classroom,
      };
    }
    const resolved = resolveDivision(child.division);
    return {
      id: child.id,
      name: child.name,
      birthDate: child.birthDate,
      divisionId: resolved.divisionId,
      fallbackDivision: resolved.label,
      classroom: child.classroom,
    };
  }

  function toPublic(stored: StoredChild): Child {
    const liveDivision = stored.divisionId
      ? getDivisions().find((division) => division.id === stored.divisionId)
      : undefined;
    return {
      id: stored.id,
      name: stored.name,
      birthDate: stored.birthDate,
      division: liveDivision?.name ?? stored.fallbackDivision,
      ...(stored.divisionId ? { divisionId: stored.divisionId } : {}),
      classroom: stored.classroom,
    };
  }

  const children = new Map<string, StoredChild>(
    seed.map((child) => [child.id, toStored(child)]),
  );
  let sequence = 0;

  function createChild(input: ChildDraft) {
    let id: string;
    do {
      id = `demo-added-${++sequence}`;
    } while (children.has(id));
    const resolved = resolveDivision(input.division);
    const stored: StoredChild = {
      id,
      name: input.name,
      birthDate: input.birthDate,
      divisionId: resolved.divisionId,
      fallbackDivision: resolved.label,
      classroom: input.classroom,
    };
    children.set(id, stored);
    return toPublic(stored);
  }

  return {
    async list(query: ChildListQuery, signal: AbortSignal) {
      signal.throwIfAborted();
      const term = searchText(query.q);
      const liveDivisions = getDivisions();
      const filterDivisionId = query.division
        ? (liveDivisions.find(
            (division) =>
              division.id === query.division ||
              division.name === query.division,
          )?.id ?? null)
        : null;
      const matching = [...children.values()]
        .map((stored) => ({ stored, item: toPublic(stored) }))
        .filter(
          ({ stored, item }) =>
            searchText(item.name).includes(term) &&
            (!query.division ||
              (filterDivisionId
                ? stored.divisionId === filterDivisionId
                : stored.divisionId === query.division ||
                  item.division === query.division)) &&
            (!query.bornFrom || item.birthDate >= query.bornFrom) &&
            (!query.bornTo || item.birthDate <= query.bornTo),
        )
        .map(({ item }) => item);
      const direction = query.sort.endsWith("-desc") ? -1 : 1;
      const column = childSortColumns[childSortKey(query.sort)];
      matching.sort((a, b) => {
        const left = a[column];
        const right = b[column];
        if (column === "classroom" && Boolean(left) !== Boolean(right))
          return left ? -1 : 1;
        const order =
          column === "birthDate"
            ? left.localeCompare(right)
            : nameOrder.compare(left, right);
        return direction * order || a.id.localeCompare(b.id);
      });
      const offset = (query.page - 1) * query.pageSize;
      return {
        items: matching.slice(offset, offset + query.pageSize),
        page: query.page,
        pageSize: query.pageSize,
        totalCount: matching.length,
      };
    },
    async create(input) {
      return createChild(childDraftSchema.parse(input));
    },
    async update(id, input) {
      const existing = children.get(id);
      if (!existing) throw new Error("Không tìm thấy thiếu nhi.");
      const draft = childDraftSchema.parse(input);
      const divisions = getDivisions();
      const existingIsOrphan = Boolean(
        existing.divisionId &&
          !divisions.some((division) => division.id === existing.divisionId),
      );
      const keepsOrphan =
        existingIsOrphan &&
        (draft.division === existing.divisionId ||
          draft.division === `__orphan__:${existing.fallbackDivision}` ||
          draft.divisionId === existing.divisionId ||
          (!draft.divisionId &&
            normalizeLabel(draft.division) ===
              normalizeLabel(existing.fallbackDivision)));

      let nextDivisionId: DivisionId | undefined;
      let nextFallbackDivision: string;

      if (keepsOrphan) {
        nextDivisionId = existing.divisionId;
        nextFallbackDivision = existing.fallbackDivision;
      } else if (draft.divisionId) {
        const liveById = divisions.find(
          (division) => division.id === draft.divisionId,
        );
        nextDivisionId = draft.divisionId;
        nextFallbackDivision = liveById?.name ?? draft.division;
      } else {
        const resolved = resolveDivision(draft.division);
        nextDivisionId = resolved.divisionId;
        nextFallbackDivision = resolved.label;
      }

      const stored: StoredChild = {
        id,
        name: draft.name,
        birthDate: draft.birthDate,
        divisionId: nextDivisionId,
        fallbackDivision: nextFallbackDivision,
        classroom: draft.classroom,
      };
      children.set(id, stored);
      return toPublic(stored);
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
      return [...children.values()].map(toPublic);
    },
  };
}
