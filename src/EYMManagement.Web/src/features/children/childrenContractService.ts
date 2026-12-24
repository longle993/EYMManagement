import { z } from "zod";
import { getApiCatalogChildrenPaged } from "@/services/generated/children/children";
import type { GetApiCatalogChildrenPagedParams } from "@/services/generated/models/getApiCatalogChildrenPagedParams";
import { HttpError, type HttpOptions } from "@/services/http";

const unsignedInteger = z.union([
  z.number().int().nonnegative(),
  z
    .string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().nonnegative()),
]);

const pageSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      saintName: z.string().nullable(),
      surnameAndMiddleName: z.string(),
      givenName: z.string(),
      dateOfBirth: z.iso.date(),
      parentPhone: z.string().nullable(),
    }),
  ),
  page: unsignedInteger.refine((page) => page > 0),
  pageSize: unsignedInteger.refine((pageSize) => pageSize > 0),
  totalCount: unsignedInteger,
});

export async function readChildrenContractPage(
  params: GetApiCatalogChildrenPagedParams,
  options: HttpOptions,
) {
  const response = await getApiCatalogChildrenPaged(params, options);
  const page = pageSchema.safeParse(response);
  if (
    !page.success ||
    page.data.items.length > page.data.pageSize ||
    page.data.items.length > page.data.totalCount
  ) {
    throw new HttpError("invalid-response");
  }
  return page.data;
}
