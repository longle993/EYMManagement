import { expect, type Page } from "@playwright/test";

export async function openApp(page: Page, path: string) {
  const response = await page.goto(path);
  expect(
    response?.status(),
    `The Vite app must serve the SPA document at ${path}`,
  ).toBe(200);
}

export function observeBrowser(page: Page) {
  const failures: string[] = [];
  const unexpectedRequests: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.pathname.startsWith("/api/") ||
      ["fetch", "xhr"].includes(request.resourceType())
    ) {
      unexpectedRequests.push(url.pathname);
    }
  });
  return () => {
    expect(failures).toEqual([]);
    expect(unexpectedRequests).toEqual([]);
  };
}

export { labels } from "./children";
