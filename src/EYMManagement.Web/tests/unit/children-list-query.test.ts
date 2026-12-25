import { describe, expect, it } from "vitest";
import {
  parseChildListQuery,
  serializeChildListQuery,
} from "@/features/children/childrenListQuery";
import { childQuery } from "../fixtures/children";

describe("Child list URL state (AC-04, AC-09)", () => {
  it.each([
    "birth-date-asc",
    "birth-date-desc",
    "division-asc",
    "division-desc",
    "classroom-asc",
    "classroom-desc",
  ] as const)("round trips header sort %s", (sort) => {
    const query = { ...childQuery, sort, division: "Thiếu nhi" };
    expect(parseChildListQuery(serializeChildListQuery(query))).toEqual(query);
  });
  it("recovers defaults for invalid paging, sorting and impossible dates", () => {
    const invalid = new URLSearchParams(
      "q=++&page=-2&pageSize=20&sort=address&bornFrom=2025-02-29&bornTo=garbage",
    );
    expect(parseChildListQuery(invalid)).toEqual(childQuery);
    expect(serializeChildListQuery(childQuery).toString()).toBe("");
  });

  it.each([10, 25, 50, 100] as const)(
    "round trips search, filters, sort and page at size %i",
    (pageSize) => {
      const query = {
        ...childQuery,
        q: "Minh Thử",
        division: "Thiếu nhi",
        bornFrom: "2012-01-01",
        bornTo: "2015-01-01",
        sort: "name-desc" as const,
        page: 2,
        pageSize,
      };
      const url = serializeChildListQuery(query);
      expect(url.get("q")).toBe("Minh Thử");
      expect(url.get("pageSize")).toBe(
        pageSize === 25 ? null : String(pageSize),
      );
      expect(parseChildListQuery(url)).toEqual(query);
    },
  );
});
