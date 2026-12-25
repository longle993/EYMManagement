import { z } from "zod";

export const divisionDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nhập tên ngành.")
    .max(100, "Tên ngành tối đa 100 ký tự."),
});
