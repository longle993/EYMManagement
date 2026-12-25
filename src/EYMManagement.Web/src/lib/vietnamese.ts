export const viCollator = new Intl.Collator("vi", { numeric: true });

export function normalizeVietnamese(value: string) {
  return value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .trim();
}
