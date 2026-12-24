import { expect, it } from "vitest";
import { readChildrenContractPage } from "@/features/children/childrenContractService";

it("reads the isolated Development child catalog with the generated client (AC-13)", async () => {
  const baseUrl = process.env.EYM_API_BASE_URL;
  const bearerToken = process.env.EYM_API_BEARER_TOKEN;
  if (!baseUrl || !bearerToken)
    throw new Error("The isolated API URL and test bearer token are required");
  const page = await readChildrenContractPage(
    { page: 1, pageSize: 10 },
    { baseUrl, bearerToken },
  );
  expect(page).toMatchObject({
    page: 1,
    pageSize: 10,
    totalCount: expect.any(Number),
  });
  expect(Array.isArray(page.items)).toBe(true);
  expect(page.items.length).toBeLessThanOrEqual(10);
});
