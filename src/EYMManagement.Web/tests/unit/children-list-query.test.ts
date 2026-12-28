import { describe, expect, it } from "vitest";
import {
  defaultChildListQuery,
  parseChildListQuery,
  serializeChildListQuery,
} from "@/features/children/childrenListQuery";
import type { ChildListQuery } from "@/features/children/childrenTypes";

describe("Child list URL state (AC-04, AC-09, cutover AC-10–AC-11)", () => {
  it.each([
    "name-asc",
    "name-desc",
    "birth-date-asc",
    "birth-date-desc",
  ] as const)("round trips supported live header sort %s", (sort) => {
    const query: ChildListQuery = { ...defaultChildListQuery, sort };
    expect(parseChildListQuery(serializeChildListQuery(query))).toEqual(query);
  });

  it.each([
    "division-asc",
    "division-desc",
    "classroom-asc",
    "classroom-desc",
  ] as const)(
    "excludes obsolete sort %s and division/classroom parameters from live URL state",
    (obsoleteSort) => {
      const legacyParams = new URLSearchParams({
        sort: obsoleteSort,
        division: "Thiếu nhi",
        classroom: "Lớp mẫu",
      });
      const parsed = parseChildListQuery(legacyParams);
      expect(parsed).toEqual(defaultChildListQuery);
      expect("division" in parsed).toBe(false);

      const serialized = serializeChildListQuery({
        ...defaultChildListQuery,
        division: "Thiếu nhi",
      });
      expect(serialized.get("division")).toBeNull();
      expect(serialized.get("classroom")).toBeNull();
      expect(serialized.toString()).toBe("");
    },
  );

  it("recovers defaults for invalid paging, sorting, impossible dates, and reversed date bounds", () => {
    const invalid = new URLSearchParams(
      "q=++&page=-2&pageSize=20&sort=address&bornFrom=2025-02-29&bornTo=garbage",
    );
    expect(parseChildListQuery(invalid)).toEqual(defaultChildListQuery);
    expect(serializeChildListQuery(defaultChildListQuery).toString()).toBe("");

    const reversed = new URLSearchParams(
      "bornFrom=2016-05-01&bornTo=2015-05-01",
    );
    expect(parseChildListQuery(reversed)).toEqual(defaultChildListQuery);
  });

  it.each([10, 25, 50, 100] as const)(
    "round trips search, date filters, sort and page at size %i",
    (pageSize) => {
      const query: ChildListQuery = {
        ...defaultChildListQuery,
        q: "Minh Thử",
        bornFrom: "2012-01-01",
        bornTo: "2015-01-01",
        sort: "name-desc",
        page: 2,
        pageSize,
      };
      const url = serializeChildListQuery(query);
      expect(url.get("q")).toBe("Minh Thử");
      expect(url.get("division")).toBeNull();
      expect(url.get("pageSize")).toBe(
        pageSize === 25 ? null : String(pageSize),
      );
      expect(parseChildListQuery(url)).toEqual(query);
    },
  );
});
