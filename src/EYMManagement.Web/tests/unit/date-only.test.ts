import { expect, it } from "vitest";
import { formatDisplayDate, parseDisplayDate } from "@/lib/date-only";

it("round trips complete dates without a time zone conversion", () => {
  for (const [display, iso] of [
    ["05/02/2026", "2026-02-05"],
    ["29/02/2024", "2024-02-29"],
    ["01/01/0099", "0099-01-01"],
  ]) {
    expect(parseDisplayDate(display)).toBe(iso);
    expect(formatDisplayDate(iso)).toBe(display);
  }
});

it.each(["31/02/2026", "29/02/2026", "5/02/2026", "05/02", "2026-02-05"])(
  "rejects %s",
  (value) => expect(parseDisplayDate(value)).toBeNull(),
);
