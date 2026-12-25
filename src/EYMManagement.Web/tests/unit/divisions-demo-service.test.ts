import { describe, expect, it } from "vitest";
import { seedDivisions } from "@/data/mocks/seedDivisions";
import { createDivisionsDemoService } from "@/features/divisions/divisionsDemoService";
import {
  DivisionRuleError,
  type DivisionListQuery,
} from "@/features/divisions/divisionTypes";

const baseQuery: DivisionListQuery = {
  q: "",
  sort: "name-asc",
  page: 1,
  pageSize: 25,
};

describe("divisionsDemoService", () => {
  it("seeds the four core divisions plus Chiên con and exposes live classroom counts", async () => {
    const counts: Record<string, number> = {
      "div-au-nhi": 8,
      "div-thieu-nhi": 8,
      "div-nghia-si": 8,
      "div-hiep-si": 8,
      "div-chien-con": 0,
    };
    const service = createDivisionsDemoService(
      seedDivisions,
      (id) => counts[id] ?? 0,
    );
    const page = await service.list(baseQuery, new AbortController().signal);
    expect(page.totalCount).toBe(5);
    expect(page.items.map((item) => item.name)).toEqual([
      "Ấu nhi",
      "Chiên con",
      "Hiệp sĩ",
      "Nghĩa sĩ",
      "Thiếu nhi",
    ]);
    expect(
      page.items.find((item) => item.id === "div-chien-con")?.classroomCount,
    ).toBe(0);
    expect(
      page.items.find((item) => item.id === "div-au-nhi")?.classroomCount,
    ).toBe(8);

    const byCountAsc = await service.list(
      { ...baseQuery, sort: "classroom-count-asc" },
      new AbortController().signal,
    );
    expect(byCountAsc.items[0].id).toBe("div-chien-con");

    counts["div-chien-con"] = 12;
    const byCountDesc = await service.list(
      { ...baseQuery, sort: "classroom-count-desc" },
      new AbortController().signal,
    );
    expect(byCountDesc.items[0].id).toBe("div-chien-con");
    expect(byCountDesc.items[0].classroomCount).toBe(12);
  });

  it("enforces trimmed case-insensitive unique names, allows self-update, and supports accent-insensitive search", async () => {
    const service = createDivisionsDemoService(seedDivisions, () => 0);

    await expect(service.create({ name: " ấu nhi " })).rejects.toThrow(
      DivisionRuleError,
    );

    const created = await service.create({ name: "  Dự trưởng  " });
    expect(created.name).toBe("Dự trưởng");

    // Self-update with same name/casing variation succeeds
    const selfUpdated = await service.update(created.id, {
      name: "  DỰ TRƯỞNG ",
    });
    expect(selfUpdated.name).toBe("DỰ TRƯỞNG");

    // Renaming to conflict with another division fails and leaves record intact
    await expect(
      service.update(created.id, { name: " thiếu nhi " }),
    ).rejects.toThrow(DivisionRuleError);
    expect(
      service.snapshot().find((item) => item.id === created.id)?.name,
    ).toBe("DỰ TRƯỞNG");

    // Validation: empty or >100 chars rejected
    await expect(service.create({ name: "   " })).rejects.toThrow();
    await expect(service.create({ name: "A".repeat(101) })).rejects.toThrow();

    // Accent-insensitive search
    const search = await service.list(
      { ...baseQuery, q: "au nhi" },
      new AbortController().signal,
    );
    expect(search.items.map((item) => item.id)).toEqual(["div-au-nhi"]);
  });

  it("refuses deletion when classrooms exist and deletes cleanly when classroom count is zero", async () => {
    const counts: Record<string, number> = {
      "div-au-nhi": 2,
      "div-chien-con": 0,
    };
    const service = createDivisionsDemoService(
      seedDivisions,
      (id) => counts[id] ?? 0,
    );

    await expect(service.remove("div-au-nhi")).rejects.toThrow(
      "Không thể xóa ngành đang có lớp học. Hãy chuyển hoặc xóa các lớp thuộc ngành này trước.",
    );
    expect(
      service.snapshot().some((item) => item.id === "div-au-nhi"),
    ).toBe(true);

    await service.remove("div-chien-con");
    expect(
      service.snapshot().some((item) => item.id === "div-chien-con"),
    ).toBe(false);
  });
});
