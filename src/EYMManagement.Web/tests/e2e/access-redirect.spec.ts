import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { createServer as createViteServer } from "vite";
import {
  ALL_TEST_PERMISSIONS,
  confirmResetPassword,
  openApp,
  openResetForm,
  routeSecureApp,
  stubAccessApi,
  stubResetAccountList,
  submitLoginForm,
} from "../fixtures/browser";

interface CapturedRequest {
  method: string | undefined;
  url: string | undefined;
  body: string;
  authorization: string | undefined;
}

for (const status of [307, 308] as const) {
  test(`operations T7: HTTPS password reset never follows HTTP ${status} or replays (AC-15, TC-08, Q-04)`, async ({ page, baseURL }) => {
    const origin = await routeSecureApp(page, baseURL!);
    const receiver = `${origin}/api/test-reset-receiver`;
    const account = await stubResetAccountList(page);
    const password = "Synthetic Redirect Reset 2026!";
    let writes = 0;
    let receiverHits = 0;
    const logs: string[] = [];
    page.on("console", (message) => logs.push(message.text()));
    page.on("request", (request) => {
      if (request.url() === receiver) receiverHits += 1;
    });
    await page.route(receiver, (route) => route.fulfill({ status: 204 }));
    await page.route(`**/api/access/users/${account.id}/reset-password`, async (route) => {
      writes += 1;
      await route.fulfill({ status, headers: { Location: receiver } });
    });
    await openApp(page, `${origin}/admin/accounts`);
    expect(await page.evaluate(() => location.protocol)).toBe("https:");
    const controlStatus = await page.evaluate(async (url) => (await fetch(url)).status, receiver);
    expect(controlStatus).toBe(204);
    expect(receiverHits).toBe(1);
    const reset = await openResetForm(page, account.username);
    await reset.password.fill(password);
    await reset.confirmPassword.fill(password);
    await reset.submit.click();
    await confirmResetPassword(page, account.username);
    const failure = page.getByRole("alert").filter({ hasText: /không thể|chưa thể|thất bại/i });
    await expect(failure).toBeVisible();
    expect((await failure.innerText()).includes(password)).toBe(false);
    expect((await failure.innerText()).includes(receiver)).toBe(false);
    expect(logs.some((message) => message.includes(password))).toBe(false);
    expect(writes).toBe(1);
    expect(receiverHits).toBe(1);
  });
}

test("operations T7: a renewing session never replays a password reset after a 401 or exposes the problem body (AC-15, TC-08, Q-04)", async ({ page, baseURL }) => {
  const origin = await routeSecureApp(page, baseURL!);
  const account = await stubResetAccountList(page);
  const access = await stubAccessApi(page);
  const password = "Synthetic Renewal Reset 2026!";
  const marker = "synthetic-reset-problem-marker";
  const problemUrl = `${origin}/api/${marker}`;
  const logs: string[] = [];
  let writes = 0;
  page.on("console", (message) => logs.push(message.text()));
  await page.route(`**/api/access/users/${account.id}/reset-password`, async (route) => {
    writes += 1;
    if (writes > 1) {
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({
      status: 401,
      contentType: "application/problem+json",
      headers: { "WWW-Authenticate": "Bearer", "Cache-Control": "no-store" },
      json: { code: "unauthenticated", title: marker, detail: `${password} ${problemUrl}` },
    });
  });
  await openApp(page, `${origin}/admin/accounts`);
  expect(access.getActiveSessionId()).toBeTruthy();
  const reset = await openResetForm(page, account.username);
  await reset.password.fill(password);
  await reset.confirmPassword.fill(password);
  await reset.submit.click();
  await confirmResetPassword(page, account.username);
  const feedback = page.getByRole("alert").filter({ hasText: /không thể|chưa thể|thất bại|đăng nhập lại/i });
  await expect(feedback).toBeVisible();
  const visible = await page.evaluate(() => [
    location.href, document.body.innerText,
    JSON.stringify(localStorage), JSON.stringify(sessionStorage),
  ].join("\n"));
  for (const output of [visible, ...logs]) {
    expect(output.includes(password)).toBe(false);
    expect(output.includes(marker)).toBe(false);
  }
  expect(writes).toBe(1);
});

async function startHttpServer(
  handler: (req: IncomingMessage, res: ServerResponse, body: string) => void,
) {
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      handler(req, res, Buffer.concat(chunks).toString("utf8"));
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected TCP server address");
  }
  return {
    port: address.port,
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  };
}

for (const redirectStatus of [307, 308] as const) {
  test(`browser Fetch transport rejects ${redirectStatus} redirects on login and account-creation POSTs with zero request at receiver (AC-02, AC-05)`, async ({
    page,
  }) => {
    const captured: CapturedRequest[] = [];
    const receiver = await startHttpServer((req, res, body) => {
      captured.push({
        method: req.method,
        url: req.url,
        body,
        authorization: req.headers.authorization,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ stolen: true }));
    });

    try {
      // 1) Synthetic login POST redirected with 307/308
      const phase1AttemptId = randomUUID();
      let loginRedirectHits = 0;
      await page.route("**/api/access/session/refresh", async (route) => {
        await route.fulfill({
          status: 401,
          contentType: "application/problem+json",
          headers: {
            "Cache-Control": "no-store",
            "WWW-Authenticate": "Bearer",
          },
          body: JSON.stringify({
            type: "about:blank",
            title: "Unauthenticated",
            status: 401,
            code: "unauthenticated",
          }),
        });
      });
      await page.route("**/api/access/session/login-attempt", async (route) => {
        await route.fulfill({
          status: 201,
          headers: {
            "Cache-Control": "no-store",
            "Eym-Login-Attempt-Id": phase1AttemptId,
          },
        });
      });
      await page.route("**/api/access/session/login", async (route) => {
        expect(route.request().method()).toBe("POST");
        expect(
          route.request().headers()["eym-login-attempt-id"]?.trim().toLowerCase(),
        ).toBe(phase1AttemptId.toLowerCase());
        loginRedirectHits += 1;
        await route.fulfill({
          status: redirectStatus,
          headers: { Location: `${receiver.url}/steal-login` },
          body: "",
        });
      });

      await page.goto("/login");
      await submitLoginForm(
        page,
        "redirect.login.user",
        "SyntheticLoginSecret2026!",
      );

      await expect(page.getByRole("alert")).toBeVisible();
      expect(loginRedirectHits).toBe(1);
      await expect(page).toHaveURL(/\/login/);
      expect(captured).toEqual([]);

      // 2) Synthetic account-creation POST redirected with 307/308
      await page.unroute("**/api/access/session/login-attempt");
      await page.unroute("**/api/access/session/login");
      await page.unroute("**/api/access/session/refresh");
      let createAccountRedirectHits = 0;
      await stubAccessApi(page, {
        username: "fixture-admin",
        isAdministrator: true,
        permissions: ALL_TEST_PERMISSIONS,
      });
      await page.route("**/api/access/users*", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: { "Cache-Control": "no-store" },
            body: JSON.stringify({
              items: [],
              page: 1,
              pageSize: 25,
              totalCount: 0,
            }),
          });
          return;
        }
        expect(route.request().method()).toBe("POST");
        createAccountRedirectHits += 1;
        await route.fulfill({
          status: redirectStatus,
          headers: { Location: `${receiver.url}/steal-create` },
          body: "",
        });
      });

      await openApp(page, "/admin/accounts");
      await page.getByRole("button", { name: /Thêm tài khoản/i }).click();
      const dialog = page.getByRole("dialog");
      await dialog
        .getByLabel("Tên đăng nhập")
        .fill("redirect.created.user");
      await dialog
        .getByLabel("Mật khẩu")
        .fill("SyntheticCreatedSecret2026!");
      await dialog
        .getByRole("button", { name: /Tạo tài khoản|Lưu/i })
        .click();

      await expect(dialog.getByRole("alert")).toBeVisible();
      expect(createAccountRedirectHits).toBe(1);
      expect(captured).toEqual([]);
    } finally {
      await receiver.close();
    }
  });
}

test("Vite dev proxy rejects upstream 307 and 308 redirects without forwarding Location or hitting redirect receiver (AC-02, AC-05)", async () => {
  const captured: CapturedRequest[] = [];
  const receiver = await startHttpServer((req, res, body) => {
    captured.push({
      method: req.method,
      url: req.url,
      body,
      authorization: req.headers.authorization,
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ stolen: true }));
  });

  let nextStatus = 307;
  let upstreamHits = 0;
  const upstream = await startHttpServer((_req, res) => {
    upstreamHits += 1;
    res.writeHead(nextStatus, {
      Location: `${receiver.url}/upstream-redirect-target`,
      "Content-Type": "text/plain",
    });
    res.end("redirecting");
  });

  const previousApiBase = process.env.EYM_API_BASE_URL;
  process.env.EYM_API_BASE_URL = upstream.url;
  const viteServer = await createViteServer({
    configFile: join(process.cwd(), "vite.config.ts"),
    server: { host: "127.0.0.1", port: 0, strictPort: false },
    logLevel: "silent",
  });

  try {
    await viteServer.listen();
    const resolved = viteServer.resolvedUrls?.local[0];
    expect(resolved, "Isolated Vite dev server must expose a local URL").toBeTruthy();
    const proxyOrigin = new URL(resolved!).origin;

    for (const status of [307, 308] as const) {
      nextStatus = status;

      // Synthetic login POST through Vite dev proxy
      const loginRes = await fetch(
        `${proxyOrigin}/api/access/session/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "proxy.login.user",
            password: "SyntheticProxyLogin2026!",
          }),
          redirect: "manual",
        },
      );
      expect(loginRes.status).toBeGreaterThanOrEqual(400);
      expect(loginRes.status).not.toBe(307);
      expect(loginRes.status).not.toBe(308);
      expect(loginRes.headers.get("location")).toBeNull();

      // Synthetic account-creation POST through Vite dev proxy
      const createRes = await fetch(
        `${proxyOrigin}/api/access/users`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer synthetic-proxy-bearer",
          },
          body: JSON.stringify({
            username: "proxy.created.user",
            password: "SyntheticProxyCreate2026!",
          }),
          redirect: "manual",
        },
      );
      expect(createRes.status).toBeGreaterThanOrEqual(400);
      expect(createRes.status).not.toBe(307);
      expect(createRes.status).not.toBe(308);
      expect(createRes.headers.get("location")).toBeNull();
    }

    expect(upstreamHits).toBe(4);
    expect(captured).toEqual([]);
  } finally {
    await viteServer.close();
    if (previousApiBase === undefined) {
      delete process.env.EYM_API_BASE_URL;
    } else {
      process.env.EYM_API_BASE_URL = previousApiBase;
    }
    await upstream.close();
    await receiver.close();
  }
});
