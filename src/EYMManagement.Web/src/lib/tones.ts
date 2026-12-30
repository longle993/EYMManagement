import { normalizeVietnamese } from "./vietnamese";

export type AccentTone = "blue" | "teal" | "violet" | "orange" | "primary";

export const accentBadgeClasses: Record<AccentTone, string> = {
  blue: "bg-widget-blue-surface text-widget-blue ring-1 ring-inset ring-widget-blue/15",
  teal: "bg-widget-teal-surface text-widget-teal ring-1 ring-inset ring-widget-teal/15",
  violet:
    "bg-widget-violet-surface text-widget-violet ring-1 ring-inset ring-widget-violet/15",
  orange:
    "bg-widget-orange-surface text-widget-orange ring-1 ring-inset ring-widget-orange/15",
  primary: "bg-accent text-primary ring-1 ring-inset ring-primary/15",
};

export const accentBarColors: Record<AccentTone, string> = {
  blue: "var(--color-widget-blue)",
  teal: "var(--color-widget-teal)",
  violet: "var(--color-widget-violet)",
  orange: "var(--color-widget-orange)",
  primary: "var(--color-primary)",
};

const orderedTones: readonly AccentTone[] = [
  "orange",
  "teal",
  "blue",
  "violet",
  "primary",
];

export function divisionTone(name: string): AccentTone {
  const key = normalizeVietnamese(name).trim();
  if (key.includes("chien")) return "orange";
  if (key.includes("au")) return "teal";
  if (key.includes("thieu")) return "blue";
  if (key.includes("nghia")) return "violet";
  if (key.includes("hiep")) return "primary";
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return orderedTones[hash % orderedTones.length];
}

export function divisionBadgeClass(name: string): string {
  return accentBadgeClasses[divisionTone(name)];
}
