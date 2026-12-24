import { createServer, type RequestListener } from "node:http";
import { once } from "node:events";
import { describe, expect, it } from "vitest";
import { readChildrenContractPage } from "@/features/children/childrenContractService";

async function withLocalTransport(
  handler: RequestListener,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(handler).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Expected a local HTTP address");
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

describe("Generated child page through Axios (AC-13)", () => {
  it("sends the approved method, path and paging parameters and unwraps the page", async () => {
    const body = { items: [], page: 2, pageSize: 10, totalCount: 11 };
    const requests: { method?: string; url?: string }[] = [];
    await withLocalTransport(
      (request, response) => {
        requests.push({ method: request.method, url: request.url });
        response
          .writeHead(200, { "content-type": "application/json" })
          .end(JSON.stringify(body));
      },
      async (baseUrl) => {
        expect(
          await readChildrenContractPage(
            { page: 2, pageSize: 10 },
            { baseUrl },
          ),
        ).toEqual(body);
      },
    );
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("GET");
    const url = new URL(requests[0].url ?? "", "http://127.0.0.1");
    expect(url.pathname).toBe("/api/catalog/children/paged");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "2",
      pageSize: "10",
    });
  });

  it.each([
    [200, "{}", "invalid-response"],
    [204, "", "invalid-response"],
    [401, '{"detail":"private diagnostic"}', "unauthorized"],
    [500, '{"detail":"private diagnostic"}', "server"],
  ] as const)(
    "normalizes HTTP %i without returning raw transport data",
    async (status, body, kind) => {
      await withLocalTransport(
        (_request, response) => {
          response
            .writeHead(status, { "content-type": "application/json" })
            .end(body);
        },
        async (baseUrl) => {
          const error = await readChildrenContractPage(
            { page: 1, pageSize: 25 },
            { baseUrl },
          ).catch((failure: unknown) => failure);
          expect(error).toMatchObject({ kind });
          expect(JSON.stringify(error)).not.toContain("private diagnostic");
          expect(JSON.stringify(error)).not.toContain(baseUrl);
          expect((error as Error).message).not.toMatch(
            /private diagnostic|127\.0\.0\.1/,
          );
        },
      );
    },
  );
});
