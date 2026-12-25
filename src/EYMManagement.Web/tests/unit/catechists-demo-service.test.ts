import { describe, expect, it } from "vitest";
import { createCatechistsDemoService } from "@/features/catechists/catechistsDemoService";

describe("catechistsDemoService", () => {
  it("allows blank saint names, sorts blanks last, rejects future dates, and supports accent-insensitive search", async () => {
    const service = createCatechistsDemoService([
      {
        id: "c-1",
        saintName: "",
        surnameAndMiddleName: "Nguyễn",
        givenName: "An",
        dateOfBirth: "2000-05-10",
      },
      {
        id: "c-2",
        saintName: "Giuse",
        surnameAndMiddleName: "Trần Văn",
        givenName: "Bình",
        dateOfBirth: "1998-03-20",
      },
    ]);

    await expect(
      service.create({
        saintName: "",
        surnameAndMiddleName: "Lê",
        givenName: "Tương Lai",
        dateOfBirth: "2999-01-01",
      }),
    ).rejects.toThrow();

    const created = await service.create({
      saintName: "",
      surnameAndMiddleName: "Phạm",
      givenName: "Châu",
      dateOfBirth: "2001-02-05",
    });
    expect(created.saintName).toBe("");

    const asc = await service.list(
      {
        q: "",
        bornFrom: null,
        bornTo: null,
        sort: "saint-name-asc",
        page: 1,
        pageSize: 25,
      },
      new AbortController().signal,
    );
    expect(asc.items[0].saintName).toBe("Giuse");
    expect(asc.items.at(-1)?.saintName).toBe("");

    const desc = await service.list(
      {
        q: "",
        bornFrom: null,
        bornTo: null,
        sort: "saint-name-desc",
        page: 1,
        pageSize: 25,
      },
      new AbortController().signal,
    );
    expect(desc.items[0].saintName).toBe("Giuse");
    expect(desc.items.at(-1)?.saintName).toBe("");

    const search = await service.list(
      {
        q: "tran van",
        bornFrom: null,
        bornTo: null,
        sort: "given-name-asc",
        page: 1,
        pageSize: 25,
      },
      new AbortController().signal,
    );
    expect(search.totalCount).toBe(1);
    expect(search.items[0].id).toBe("c-2");
  });
});
