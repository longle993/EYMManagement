import type { CatechistListQuery } from "./catechistsTypes";

export const catechistListKey = ["catechists", "list"] as const;
export const catechistSummaryKey = ["catechists", "summary"] as const;
export const catechistsListKey = (query: CatechistListQuery) =>
  [...catechistListKey, query] as const;
