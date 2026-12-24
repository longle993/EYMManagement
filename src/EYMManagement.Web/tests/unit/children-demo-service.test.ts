import { describe, expect, it } from "vitest";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import { childDraft, childQuery, childrenFixture } from "../fixtures/children";

describe("Fictional children repository (AC-04, AC-05, AC-18)", () => {
  it("filters across the full dataset, sorts before pagination and breaks ties by stable ID", async () => {
    const service = createChildrenDemoService(childrenFixture);
    const signal = new AbortController().signal;
    const search = await service.list(
      { ...childQuery, q: "Người Tìm", pageSize: 10 },
      signal,
    );
    expect(search.totalCount).toBe(1);
    expect(search.items.map((child) => child.id)).toEqual(["later"]);

    const query = {
      ...childQuery,
      division: "Thiếu nhi",
      bornFrom: "2014-01-01",
      bornTo: "2014-12-31",
      sort: "name-desc" as const,
      pageSize: 10 as const,
    };
    const page = await service.list(query, signal);
    expect(page.totalCount).toBe(10);
    expect(page.items.map((child) => child.id)).toEqual([
      "a-29",
      "a-25",
      "a-23",
      "a-19",
      "a-17",
      "a-13",
      "a-11",
      "a-07",
      "a-05",
      "a-01",
    ]);

    const tied = await service.list(
      { ...childQuery, q: "Yến Trùng", sort: "name-desc" },
      signal,
    );
    expect(tied.items.map((child) => child.id)).toEqual(["tie-a", "tie-b"]);

    const secondPage = await service.list(
      { ...childQuery, q: "An", page: 2, pageSize: 10 },
      signal,
    );
    expect(secondPage.totalCount).toBe(30);
    expect(secondPage.items.map((child) => child.id)).toEqual(
      Array.from({ length: 10 }, (_, index) => `a-${index + 10}`),
    );
  });

  it("updates and deletes exactly the addressed record while a new repository has the original seed", async () => {
    const service = createChildrenDemoService();
    const signal = new AbortController().signal;
    const original = await service.list(childQuery, signal);
    expect(original.totalCount).toBe(100);
    const created = await service.create(childDraft);
    expect((await service.list(childQuery, signal)).totalCount).toBe(101);

    const edited = await service.update(created.id, {
      ...childDraft,
      name: "Trần Minh Đã Sửa",
    });
    expect(edited.id).toBe(created.id);
    expect(
      (await service.list({ ...childQuery, q: edited.name }, signal)).items,
    ).toEqual([edited]);

    await service.remove(created.id);
    expect((await service.list(childQuery, signal)).totalCount).toBe(100);
    expect(
      (await createChildrenDemoService().list(childQuery, signal)).items,
    ).toEqual(original.items);
  });
});
