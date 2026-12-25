import { describe, expect, it } from "vitest";
import { createChildrenDemoService } from "@/features/children/childrenDemoService";
import { childDraft, childQuery, childrenFixture } from "../fixtures/children";

describe("Fictional children repository (AC-04, AC-05, AC-18)", () => {
  it("orders dates chronologically and leaves blank classes last in both directions", async () => {
    const service = createChildrenDemoService([
      { ...childDraft, id: "blank", classroom: "", birthDate: "2013-01-01" },
      { ...childDraft, id: "b", classroom: "Lớp 2", birthDate: "2012-12-31" },
      { ...childDraft, id: "a", classroom: "Lớp 1", birthDate: "2014-01-01" },
    ]);
    const signal = new AbortController().signal;
    for (const [sort, order] of [
      ["birth-date-asc", ["b", "blank", "a"]],
      ["classroom-asc", ["a", "b", "blank"]],
      ["classroom-desc", ["b", "a", "blank"]],
    ] as const) {
      expect(
        (await service.list({ ...childQuery, sort }, signal)).items.map(
          ({ id }) => id,
        ),
      ).toEqual(order);
    }
  });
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

  it("propagates division renames and preserves a removed empty division label without reassigning", async () => {
    let liveDivisions = [
      { id: "div-au-nhi", name: "Ấu nhi" },
      { id: "div-chien-con", name: "Chiên con" },
    ];
    const service = createChildrenDemoService(
      [
        { ...childDraft, id: "c-1", division: "Ấu nhi" },
        { ...childDraft, id: "c-2", division: "Chiên con" },
      ],
      () => liveDivisions,
    );
    liveDivisions = [{ id: "div-au-nhi", name: "Ấu nhi Đổi tên" }];
    const page = await service.list(childQuery, new AbortController().signal);
    expect(page.items.find((c) => c.id === "c-1")?.division).toBe(
      "Ấu nhi Đổi tên",
    );
    expect(page.items.find((c) => c.id === "c-2")?.division).toBe("Chiên con");
  });

  it("preserves orphan child division identity when a replacement division reuses the same name unless explicitly reassigned (TC-02)", async () => {
    let liveDivisions = [
      { id: "div-au-nhi", name: "Ấu nhi" },
      { id: "div-chien-con", name: "Chiên con" },
    ];
    const service = createChildrenDemoService(
      [{ ...childDraft, id: "c-orphan", division: "Chiên con" }],
      () => liveDivisions,
    );

    // Delete empty division "div-chien-con" and create a new division with the same label
    liveDivisions = [
      { id: "div-au-nhi", name: "Ấu nhi" },
      { id: "div-chien-con-new", name: "Chiên con" },
    ];

    const beforeSave = service.snapshot()[0];
    expect(beforeSave.division).toBe("Chiên con");
    expect(beforeSave.divisionId).toBe("div-chien-con");

    // Save child changing only an unrelated field (classroom)
    const saved = await service.update("c-orphan", {
      name: beforeSave.name,
      birthDate: beforeSave.birthDate,
      division: beforeSave.divisionId ?? beforeSave.division,
      classroom: "Lớp mới",
    });
    expect(saved.classroom).toBe("Lớp mới");
    expect(saved.divisionId).toBe("div-chien-con");
    expect(saved.division).toBe("Chiên con");

    // Renaming the replacement division must NOT affect the orphan child
    liveDivisions = [
      { id: "div-au-nhi", name: "Ấu nhi" },
      { id: "div-chien-con-new", name: "Chiên con mới" },
    ];
    expect(service.snapshot()[0].division).toBe("Chiên con");

    // Filtering by the replacement division must NOT include the orphan
    const filtered = await service.list(
      { ...childQuery, division: "div-chien-con-new" },
      new AbortController().signal,
    );
    expect(filtered.totalCount).toBe(0);

    // Explicitly reassigning to the new division ID links the child
    const relinked = await service.update("c-orphan", {
      name: saved.name,
      birthDate: saved.birthDate,
      division: "div-chien-con-new",
      classroom: saved.classroom,
    });
    expect(relinked.divisionId).toBe("div-chien-con-new");
    expect(relinked.division).toBe("Chiên con mới");
  });
});
