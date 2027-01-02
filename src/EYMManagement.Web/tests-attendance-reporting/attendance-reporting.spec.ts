import {
  expect,
  test,
  type APIResponse,
  type Page,
  type Request,
  type Response,
  type Route,
} from "@playwright/test";
import { startCutoverHttpsFixture } from "../tests-cutover/https-fixture.mjs";
import { signIn } from "../tests-qr-attendance/qrFixture";

const reportRoute = "/reports/catechist-attendance";
const registerRoute = "/catechist-attendance";
const schedulesRoute = "/attendance-schedules";
const dashboardAdminRoute = "/admin/dashboards";
const reportApi = "/api/catalog/reports/catechist-attendance";
const dashboardApi = "/api/dashboards";
const scheduleApi = "/api/catalog/lesson-schedules";
const attendanceApi = "/api/catalog/catechist-attendance";

const coreGrants: [string, string][] = [
  ["CATECHIST", "VIEW"],
  ["CATECHIST_ATTENDANCE", "VIEW"],
  ["LESSON_SCHEDULE", "VIEW"],
];
const catalogGrants: [string, string][] = [
  ["ACADEMIC_YEAR", "VIEW"],
  ["DIVISION", "VIEW"],
  ["CLASS", "VIEW"],
  ["CATECHIST_ASSIGNMENT", "VIEW"],
];

type Fixture = Awaited<ReturnType<typeof startCutoverHttpsFixture>>;

function vietnamNow(): Date {
  return new Date(Date.now() + 7 * 3_600_000);
}

function localDate(offsetDays: number): string {
  return new Date(vietnamNow().getTime() + offsetDays * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function addIsoDays(isoDate: string, offsetDays: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + offsetDays);
  return parsed.toISOString().slice(0, 10);
}

function soonLessonWindow(startOffsetSeconds = 5, durationSeconds = 3): {
  date: string;
  startTime: string;
  endTime: string;
  checkedInAt: string;
  completeAtUtcMs: number;
} {
  const leadSeconds = Math.max(startOffsetSeconds, 5);
  const clampedDurationSeconds = Math.min(Math.max(durationSeconds, 1), 59);
  const startUtcMs =
    Math.ceil((Date.now() + leadSeconds * 1000) / 60_000) * 60_000;
  const endUtcMs = startUtcMs + clampedDurationSeconds * 1000;
  const startVn = new Date(startUtcMs + 7 * 3_600_000);
  const endVn = new Date(endUtcMs + 7 * 3_600_000);
  const date = startVn.toISOString().slice(0, 10);
  const startTime = startVn.toISOString().slice(11, 19);
  const endTime = endVn.toISOString().slice(11, 19);
  return {
    date,
    startTime,
    endTime,
    checkedInAt: `${date}T${startTime}`,
    completeAtUtcMs: endUtcMs + 1000,
  };
}

async function waitUntilUtcMs(targetUtcMs: number): Promise<void> {
  const remaining = targetUtcMs - Date.now();
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

async function closeFixtureWithContext(page: Page, fixture: Fixture): Promise<void> {
  try {
    if (!page.isClosed()) {
      await page.context().close();
    }
  } finally {
    await fixture.close();
  }
}

interface HeldUpstreamMeta {
  method: string;
  url: string;
  status: number;
  bodyText: string;
}

interface HeldUpstreamHandle {
  waitHeld: (label: string, timeoutMs?: number) => Promise<HeldUpstreamMeta>;
  release: () => Promise<void>;
  dispose: () => Promise<void>;
}

interface MarkerObservation {
  marker: string;
  source: string;
}

interface MarkerObserverHandle {
  stop: () => Promise<MarkerObservation[]>;
}

async function armHeldUpstreamResponse(
  page: Page,
  pathname: string,
  method = "GET",
  match?: (url: URL) => boolean,
): Promise<HeldUpstreamHandle> {
  let resolveHeld!: (meta: HeldUpstreamMeta) => void;
  let rejectHeld!: (reason: unknown) => void;
  const heldPromise = new Promise<HeldUpstreamMeta>((resolve, reject) => {
    resolveHeld = resolve;
    rejectHeld = reject;
  });
  heldPromise.catch(() => undefined);

  let releaseGate!: () => void;
  const releasePromise = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });

  let captured = false;
  let disposed = false;
  let settledAfterRelease: Promise<void> = Promise.resolve();
  const urlPredicate = (url: URL) => url.pathname === pathname && (!match || match(url));

  const handler = async (route: Route): Promise<void> => {
    const req = route.request();
    if (captured || req.method() !== method) {
      await route.fallback();
      return;
    }
    captured = true;

    let markFulfillDone!: () => void;
    settledAfterRelease = new Promise<void>((resolve) => {
      markFulfillDone = resolve;
    });

    try {
      let upstreamResponse: APIResponse;
      let status: number;
      let bodyText: string;
      try {
        upstreamResponse = await route.fetch();
        status = upstreamResponse.status();
        bodyText = await upstreamResponse.text();
      } catch (error) {
        rejectHeld(error);
        await route.abort().catch(() => undefined);
        return;
      }

      resolveHeld({
        method: req.method(),
        url: req.url(),
        status,
        bodyText,
      });

      await releasePromise;

      try {
        await route.fulfill({ response: upstreamResponse });
      } catch {
        // Original browser request may have been aborted or page closed while held.
      }
    } finally {
      markFulfillDone();
    }
  };

  await page.route(urlPredicate, handler);

  const unrouteAndRelease = async (): Promise<void> => {
    if (!disposed) {
      disposed = true;
      await page.unroute(urlPredicate, handler).catch(() => undefined);
    }
    releaseGate();
    await settledAfterRelease;
  };

  return {
    async waitHeld(label: string, timeoutMs = 10_000): Promise<HeldUpstreamMeta> {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          heldPromise,
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error(`Timed out waiting for held request: ${label}`)),
              timeoutMs,
            );
          }),
        ]);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    },
    release: unrouteAndRelease,
    dispose: unrouteAndRelease,
  };
}

function trackHeldRequestSettlement(
  page: Page,
  predicate: (req: Request) => boolean,
): { waitSettled: (label: string, timeoutMs?: number) => Promise<"responded" | "aborted"> } {
  let resolveSettled!: (outcome: "responded" | "aborted") => void;
  const settledPromise = new Promise<"responded" | "aborted">((resolve) => {
    resolveSettled = resolve;
  });

  const cleanup = () => {
    page.off("response", onResponse);
    page.off("requestfailed", onFailed);
  };
  const onResponse = (res: Response) => {
    if (predicate(res.request())) {
      cleanup();
      resolveSettled("responded");
    }
  };
  const onFailed = (req: Request) => {
    if (predicate(req)) {
      cleanup();
      resolveSettled("aborted");
    }
  };

  page.on("response", onResponse);
  page.on("requestfailed", onFailed);

  return {
    async waitSettled(label: string, timeoutMs = 10_000): Promise<"responded" | "aborted"> {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          settledPromise,
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              cleanup();
              reject(new Error(`Timed out waiting for held request to settle: ${label}`));
            }, timeoutMs);
          }),
        ]);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    },
  };
}

async function waitAnimationFrames(page: Page, frames = 2): Promise<void> {
  await page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let remaining = count;
        const step = () => {
          remaining -= 1;
          if (remaining <= 0) {
            resolve();
            return;
          }
          window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      }),
    frames,
  );
}

async function startMarkerPaintObserver(
  page: Page,
  markers: readonly string[],
): Promise<MarkerObserverHandle> {
  const observerId = `__eymMarkerObserver_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  await page.evaluate(
    ({ id, watchedMarkers }) => {
      const hits: { marker: string; source: string }[] = [];
      const seen = new Set<string>();

      const scan = (source: string) => {
        const root = document.body;
        if (!root) return;
        const renderedText = root.innerText ?? "";
        const domText = root.textContent ?? "";
        for (const marker of watchedMarkers) {
          if (renderedText.includes(marker) || domText.includes(marker)) {
            const key = `${source}:${marker}`;
            if (!seen.has(key) && hits.length < 50) {
              seen.add(key);
              hits.push({ marker, source });
            }
          }
        }
      };

      scan("initial");

      const observer = new MutationObserver(() => {
        scan("mutation");
      });
      observer.observe(document.documentElement, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
      });

      let rafId = 0;
      let active = true;
      const tick = () => {
        if (!active) return;
        scan("raf");
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);

      const registry = window as unknown as Record<
        string,
        () => { marker: string; source: string }[]
      >;
      registry[id] = () => {
        active = false;
        window.cancelAnimationFrame(rafId);
        observer.disconnect();
        scan("final");
        delete registry[id];
        return hits;
      };
    },
    { id: observerId, watchedMarkers: [...markers] },
  );

  return {
    async stop(): Promise<MarkerObservation[]> {
      return page.evaluate((id) => {
        const registry = window as unknown as Record<
          string,
          (() => { marker: string; source: string }[]) | undefined
        >;
        const stopFn = registry[id];
        if (!stopFn) throw new Error("Marker observation was lost before the revisit completed.");
        return stopFn();
      }, observerId);
    },
  };
}

function nextSundayFrom(offsetDays: number): string {
  const base = new Date(Date.now() + 7 * 3_600_000 + offsetDays * 86_400_000);
  const delta = (7 - base.getUTCDay()) % 7;
  base.setUTCDate(base.getUTCDate() + delta);
  return base.toISOString().slice(0, 10);
}

function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

function weekday(isoDate: string): string {
  return new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" })
    .format(new Date(`${isoDate}T00:00:00Z`))
    .toLowerCase();
}

async function createYear(
  fixture: Fixture,
  bearer: string,
  name: string,
  isCurrent: boolean,
  startDate: string,
  endDate: string,
): Promise<string> {
  const result = await fixture.apiRequest("POST", "/api/catalog/academic-years", {
    bearer,
    body: { name, isCurrent, startDate, endDate },
  });
  expect(result.status).toBe(201);
  return result.json.id as string;
}

async function createDivision(fixture: Fixture, bearer: string, name: string): Promise<string> {
  const result = await fixture.apiRequest("POST", "/api/catalog/divisions", {
    bearer,
    body: { name },
  });
  expect(result.status).toBe(201);
  return result.json.id as string;
}

async function createClassroom(
  fixture: Fixture,
  bearer: string,
  academicYearId: string,
  divisionId: string,
  classCode: string,
  name: string,
): Promise<string> {
  const result = await fixture.apiRequest("POST", "/api/catalog/classrooms", {
    bearer,
    body: { academicYearId, divisionId, classCode, name },
  });
  expect(result.status).toBe(201);
  return result.json.id as string;
}

async function createCatechist(
  fixture: Fixture,
  bearer: string,
  givenName: string,
): Promise<string> {
  const result = await fixture.apiRequest("POST", "/api/catalog/catechists", {
    bearer,
    body: {
      saintName: "Maria",
      surnameAndMiddleName: "Trần",
      givenName,
      dateOfBirth: "1995-01-01",
    },
  });
  expect(result.status).toBe(201);
  return result.json.id as string;
}

async function assignCatechist(
  fixture: Fixture,
  bearer: string,
  academicYearId: string,
  classroomId: string,
  catechistId: string,
): Promise<void> {
  const result = await fixture.apiRequest(
    "POST",
    `/api/catalog/academic-years/${academicYearId}/catechist-assignments`,
    { bearer, body: { classroomId, catechistId } },
  );
  expect(result.status).toBe(204);
}

async function findRole(fixture: Fixture, bearer: string, namePrefix: string): Promise<string> {
  const list = await fixture.apiRequest("GET", "/api/access/roles", { bearer });
  expect(list.status).toBe(200);
  const role = list.json.items.find((entry: { id: string; name: string }) =>
    entry.name.startsWith(namePrefix),
  );
  expect(role, namePrefix).toBeTruthy();
  return role.id as string;
}

async function grant(
  fixture: Fixture,
  bearer: string,
  roleId: string,
  grants: readonly [string, string][],
): Promise<void> {
  for (const [resource, action] of grants) {
    const result = await fixture.apiRequest(
      "PUT",
      `/api/access/roles/${roleId}/permissions/${resource}/${action}`,
      { bearer },
    );
    expect(result.status, `${resource}:${action}`).toBe(204);
  }
}

test("Registration hides the year, scopes classroom choices, and persists the current roster year", async ({
  page,
}) => {
  const fixture = await startCutoverHttpsFixture();
  try {
    const bearer = await fixture.getAdminBearer();
    const adminRole = await findRole(fixture, bearer, "Administrator");
    await grant(fixture, bearer, adminRole, [
      ...coreGrants,
      ...catalogGrants,
      ["LESSON_SCHEDULE", "CREATE"],
      ["DIVISION", "CREATE"],
      ["CLASS", "CREATE"],
    ]);
    const currentYear = await createYear(
      fixture,
      bearer,
      "Năm học hiện tại kiểm thử",
      true,
      localDate(-30),
      localDate(90),
    );
    const futureYear = await createYear(
      fixture,
      bearer,
      "Năm học tiếp theo kiểm thử",
      false,
      localDate(91),
      localDate(180),
    );

    const division = await createDivision(fixture, bearer, "Ngành đăng ký");
    const classroom = await createClassroom(fixture, bearer, currentYear, division, "REG", "Lớp năm hiện tại");
    await createClassroom(fixture, bearer, futureYear, division, "OTHER", "Lớp năm khác");

    await signIn(page, fixture.origin, fixture, schedulesRoute);
    const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
    await toolbar.getByRole("button", { name: "Thêm mới", exact: true }).click();
    const dialog = page.getByRole("dialog");

    await expect(dialog.getByRole("combobox", { name: /năm học/i })).toHaveCount(0);
    await dialog.getByRole("combobox", { name: "Đối tượng điểm danh" }).click();
    await page.getByRole("option", { name: "Theo lớp học" }).click();
    await expect(dialog.getByRole("checkbox", { name: "Lớp năm khác" })).toHaveCount(0);
    await dialog.getByRole("checkbox", { name: "Lớp năm hiện tại" }).press("Space");

    const sundayIso = nextSundayFrom(5);
    const sundayDisplay = formatDisplayDate(sundayIso);
    await dialog.getByRole("textbox", { name: "Tên lịch điểm danh" }).fill("Lịch kiểm thử theo năm");
    await dialog.getByLabel("Từ ngày").fill(sundayDisplay);
    await dialog.getByLabel("Đến ngày").fill(sundayDisplay);
    await dialog.getByRole("textbox", { name: "Giờ bắt đầu" }).fill("08:00");
    await dialog.getByRole("textbox", { name: "Giờ kết thúc" }).fill("10:00");

    const saved = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === scheduleApi &&
        response.request().method() === "POST",
    );
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    const response = await saved;
    expect(response.status()).toBe(201);
    expect(response.request().postDataJSON()).toMatchObject({
      expectedCurrentAcademicYearId: currentYear,
      roster: { academicYearId: currentYear, mode: "classrooms", ids: [classroom] },
    });

    const created = await response.json();
    const detail = await fixture.apiRequest("GET", `${scheduleApi}/${created.id}`, { bearer });
    expect(detail.status).toBe(200);
    expect(detail.json.roster.academicYearId).toBe(currentYear);
  } finally {
    await closeFixtureWithContext(page, fixture);
  }
});

test("AC-07, AC-11, TC-04: attendance register manages excused leave with reason protection and Report never leaks reasons", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const fixture = await startCutoverHttpsFixture();
  try {
    const bearer = await fixture.getAdminBearer();
    const adminRole = await findRole(fixture, bearer, "Administrator");
    await grant(fixture, bearer, adminRole, [
      ...coreGrants,
      ...catalogGrants,
      ["LESSON_SCHEDULE", "CREATE"],
    ]);
    const year = await createYear(
      fixture,
      bearer,
      "Năm học nghỉ phép kiểm thử",
      true,
      localDate(-30),
      localDate(90),
    );
    const catechistId = await createCatechist(fixture, bearer, "Nghỉ Phép Mẫu");
    const lesson = soonLessonWindow(3, 3);
    const schedule = await fixture.apiRequest("POST", scheduleApi, {
      bearer,
      body: {
        name: "Buổi học kiểm thử nghỉ phép",
        startDate: lesson.date,
        endDate: lesson.date,
        weekdays: [weekday(lesson.date)],
        startTime: lesson.startTime,
        endTime: lesson.endTime,
        roster: { academicYearId: year, mode: "catechists", ids: [catechistId] },
      },
    });
    expect(schedule.status).toBe(201);
    await waitUntilUtcMs(lesson.completeAtUtcMs);

    const privateReason = "Lý do riêng tư kiểm thử nghỉ phép";
    const leaveWriter = await fixture.createScopedUser(
      "leave-writer-web",
      "FixtureLeaveWriter!2026",
      [
        ...coreGrants,
        ["ACADEMIC_YEAR", "VIEW"],
        ["CATECHIST_ATTENDANCE_LEAVE", "CREATE"],
        ["CATECHIST_ATTENDANCE_LEAVE", "UPDATE"],
        ["CATECHIST_ATTENDANCE_LEAVE", "DELETE"],
        ["REPORT", "VIEW"],
      ],
    );
    const leaveReasonReader = await fixture.createScopedUser(
      "leave-reason-web",
      "FixtureLeaveReason!2026",
      [
        ...coreGrants,
        ["ACADEMIC_YEAR", "VIEW"],
        ["CATECHIST_ATTENDANCE_LEAVE", "VIEW"],
        ["REPORT", "VIEW"],
      ],
    );

    await signIn(page, fixture.origin, leaveWriter, registerRoute);
    await expect(page).toHaveURL(new RegExp(`${registerRoute}(?:\\?|$)`));
    await page.getByRole("button", { name: /nghỉ phép|xin phép/i }).click();
    const leaveDialog = page.getByRole("dialog");
    await leaveDialog.getByLabel(/lý do/i).fill(privateReason);
    const leaveSaved = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.includes("/leave/") &&
        response.request().method() === "PUT",
    );
    await leaveDialog.getByRole("button", { name: /lưu|xác nhận/i }).last().click();
    expect((await leaveSaved).status()).toBe(201);

    await page.goto(`${fixture.origin}${reportRoute}`);
    await page.getByRole("tab", { name: /chi tiết/i }).click();
    await expect(page.getByRole("row", { name: /Nghỉ Phép Mẫu/ })).toContainText(/có phép/i);
    await expect(page.getByText(privateReason, { exact: false })).toHaveCount(0);

    const readerContext = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const readerPage = await readerContext.newPage();
      await signIn(readerPage, fixture.origin, leaveReasonReader, registerRoute);
      await expect(readerPage).toHaveURL(new RegExp(`${registerRoute}(?:\\?|$)`));
      await expect(
        readerPage.getByRole("heading", { name: "Sổ điểm danh giáo lý viên", exact: true }),
      ).toBeVisible();

      const reasonTrigger = readerPage.getByRole("button", {
        name: /nghỉ phép|xem lý do|lịch sử/i,
      });
      await reasonTrigger.click();
      await expect(readerPage.getByText(privateReason, { exact: false }).first()).toBeVisible();

      // Revoke CATECHIST_ATTENDANCE_LEAVE:VIEW in the same session while the private reason is still
      // visible in the open dialog (without manual dismissal), keeping CATECHIST_ATTENDANCE:VIEW and
      // register eligibility intact (AC-07, AC-11, TC-04, TC-11).
      const reasonReaderRole = await findRole(fixture, bearer, "role-leave-reason-web-");
      const revokedReasonGrant = await fixture.apiRequest(
        "DELETE",
        `/api/access/roles/${reasonReaderRole}/permissions/CATECHIST_ATTENDANCE_LEAVE/VIEW`,
        { bearer },
      );
      expect(revokedReasonGrant.status).toBe(204);
      await expect(readerPage.getByText(privateReason, { exact: false }).first()).toBeVisible();

      // Headless Chromium keeps both tabs visible. Dispatch the visibility event and let the app
      // run the normal session.admit and access refresh while the reason remains open.
      const readerAccessRefreshed = readerPage.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/access/me" &&
          res.request().method() === "GET" &&
          res.status() === 200,
      );
      await readerPage.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      const refreshedMe = await readerAccessRefreshed;
      const refreshedJson = (await refreshedMe.json()) as {
        permissions: { function: string; action: string }[];
      };
      expect(refreshedJson.permissions).toContainEqual({ function: "CATECHIST_ATTENDANCE", action: "VIEW" });
      expect(refreshedJson.permissions).not.toContainEqual({ function: "CATECHIST_ATTENDANCE_LEAVE", action: "VIEW" });

      // Protected reason text must drop automatically without any manual dismissal while the register stays eligible.
      await expect(readerPage.getByText(privateReason, { exact: false })).toHaveCount(0);
      await expect(readerPage).toHaveURL(new RegExp(`${registerRoute}(?:\\?|$)`));
      await expect(
        readerPage.getByRole("heading", { name: "Sổ điểm danh giáo lý viên", exact: true }),
      ).toBeVisible();

      // Continuously observe protected-marker paint from the expected clearing point through the
      // same-session revisit of the original reason/history view.
      const leaveMarkerObserver = await startMarkerPaintObserver(readerPage, [privateReason]);
      try {
        const openReasonDialog = readerPage.getByRole("dialog");
        if (await openReasonDialog.isVisible()) {
          await expect(
            readerPage.getByText(/không có quyền|từ chối truy cập/i).first(),
          ).toBeVisible();
          await readerPage.keyboard.press("Escape");
          await expect(openReasonDialog).toHaveCount(0);
        }

        await expect(readerPage).toHaveURL(new RegExp(`${registerRoute}(?:\\?|$)`));
        await expect(
          readerPage.getByRole("heading", { name: "Sổ điểm danh giáo lý viên", exact: true }),
        ).toBeVisible();
        await expect(readerPage.getByText(privateReason, { exact: false })).toHaveCount(0);

        // Revisit the original leave reason/history in the same session; protected text must never repaint.
        if ((await reasonTrigger.isVisible()) && (await reasonTrigger.isEnabled())) {
          const revisitReasonChecks: Promise<void>[] = [];
          const onRevisitReasonResponse = (res: Response) => {
            const pathname = new URL(res.url()).pathname;
            if (
              pathname.includes("/leave/") &&
              (pathname.endsWith("/reason") || pathname.endsWith("/history")) &&
              res.request().method() === "GET"
            ) {
              revisitReasonChecks.push(
                (async () => {
                  expect(res.status()).toBe(403);
                  expect(JSON.stringify(await res.json())).not.toContain(privateReason);
                })(),
              );
            }
          };
          readerPage.on("response", onRevisitReasonResponse);
          try {
            await reasonTrigger.click();
            await readerPage.waitForLoadState("networkidle").catch(() => undefined);
            await waitAnimationFrames(readerPage, 2);
            await Promise.all(revisitReasonChecks);
            await expect(readerPage.getByText(privateReason, { exact: false })).toHaveCount(0);
          } finally {
            readerPage.off("response", onRevisitReasonResponse);
          }
        } else {
          await waitAnimationFrames(readerPage, 2);
          await expect(readerPage.getByText(privateReason, { exact: false })).toHaveCount(0);
        }

        const observedLeaveHits = await leaveMarkerObserver.stop();
        expect(observedLeaveHits).toEqual([]);
      } catch (error) {
        await leaveMarkerObserver.stop().catch(() => undefined);
        throw error;
      }
    } finally {
      await readerContext.close();
    }
  } finally {
    await closeFixtureWithContext(page, fixture);
  }
});

test("AC-01, AC-09–AC-11, TC-05, TC-08–TC-09, TC-11: built Report supports cascade filters, tabs, date validation, Excel export and clears stale data across same-session in-flight revocation", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const fixture = await startCutoverHttpsFixture();
  try {
    const bearer = await fixture.getAdminBearer();
    const adminRole = await findRole(fixture, bearer, "Administrator");
    await grant(fixture, bearer, adminRole, [
      ...coreGrants,
      ...catalogGrants,
      ["CATECHIST", "CREATE"],
      ["DIVISION", "CREATE"],
      ["CLASS", "CREATE"],
      ["CATECHIST_ASSIGNMENT", "CREATE"],
      ["LESSON_SCHEDULE", "CREATE"],
      ["CATECHIST_ATTENDANCE", "CREATE"],
    ]);

    const yearStartDate = localDate(-30);
    const yearEndDate = localDate(90);
    const outOfYearFromDate = addIsoDays(yearStartDate, -1);
    const year = await createYear(
      fixture,
      bearer,
      "Năm học kiểm thử báo cáo",
      true,
      yearStartDate,
      yearEndDate,
    );
    const divisionA = await createDivision(fixture, bearer, "Ngành Ấu kiểm thử");
    const divisionB = await createDivision(fixture, bearer, "Ngành Thiếu kiểm thử");
    const classA = await createClassroom(fixture, bearer, year, divisionA, "RA1", "Lớp Ấu A");
    await createClassroom(fixture, bearer, year, divisionB, "RB1", "Lớp Thiếu B");

    const assignedPerson = await createCatechist(fixture, bearer, "Báo Cáo Mẫu");
    const unassignedPerson = await createCatechist(fixture, bearer, "Chưa Phân Công");
    await assignCatechist(fixture, bearer, year, classA, assignedPerson);

    const lesson = soonLessonWindow(3, 3);
    const schedule = await fixture.apiRequest("POST", scheduleApi, {
      bearer,
      body: {
        name: "Buổi học đối chiếu",
        startDate: lesson.date,
        endDate: lesson.date,
        weekdays: [weekday(lesson.date)],
        startTime: lesson.startTime,
        endTime: lesson.endTime,
        roster: { academicYearId: year, mode: "all-assigned", ids: [] },
      },
    });
    expect(schedule.status).toBe(201);
    await waitUntilUtcMs(lesson.completeAtUtcMs);

    const onTimeCheckIn = await fixture.apiRequest("POST", attendanceApi, {
      bearer,
      body: {
        catechistId: assignedPerson,
        scheduleId: schedule.json.id,
        lessonDate: lesson.date,
        checkedInAt: lesson.checkedInAt,
      },
    });
    expect(onTimeCheckIn.status).toBe(201);
    const offRosterCheckIn = await fixture.apiRequest("POST", attendanceApi, {
      bearer,
      body: {
        catechistId: unassignedPerson,
        scheduleId: schedule.json.id,
        lessonDate: lesson.date,
        checkedInAt: lesson.checkedInAt,
      },
    });
    expect(offRosterCheckIn.status).toBe(201);

    const reader = await fixture.createScopedUser(
      "report-reader",
      "FixtureReportReader!2026",
      [...coreGrants, ...catalogGrants, ["REPORT", "VIEW"], ["REPORT", "EXPORT"]],
    );
    await signIn(page, fixture.origin, reader, reportRoute);
    await expect(page).toHaveURL(new RegExp(`${reportRoute}(?:\\?|$)`));
    await expect(page.getByRole("heading", { name: /báo cáo điểm danh/i })).toBeVisible();

    const divisionCombo = page.getByRole("combobox", { name: /ngành/i });
    await divisionCombo.click();
    await page.getByRole("option", { name: "Ngành Ấu kiểm thử" }).click();
    const classroomCombo = page.getByRole("combobox", { name: /lớp/i });
    await classroomCombo.click();
    await expect(page.getByRole("option", { name: "Lớp Ấu A" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Lớp Thiếu B" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("tab", { name: /theo buổi học/i }).click();
    await expect(page.getByRole("row", { name: /Buổi học đối chiếu/ })).toBeVisible();
    await page.getByRole("tab", { name: /chi tiết/i }).click();
    await expect(page.getByRole("row", { name: /Báo Cáo Mẫu/ })).toContainText(/đúng giờ/i);

    const searchInput = page
      .getByRole("searchbox", { name: /tìm giáo lý viên/i })
      .or(page.getByRole("textbox", { name: /tìm giáo lý viên/i }));
    await searchInput.fill("Báo Cáo Mẫu");
    await searchInput.press("Enter");

    const downloadPromise = page.waitForEvent("download");
    const exportResponse = page.waitForResponse(
      (response) => new URL(response.url()).pathname === `${reportApi}/export`,
    );
    await page.getByRole("button", { name: /xuất excel/i }).click();
    const response = await exportResponse;
    expect(response.ok()).toBe(true);
    expect(new URL(response.url()).searchParams.get("q")).toBe("Báo Cáo Mẫu");
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.xlsx$/i);

    await page.goto(
      `${fixture.origin}${reportRoute}?academicYearId=${year}&fromDate=${outOfYearFromDate}`,
    );
    await expect(page.getByText(/khoảng ngày|phạm vi năm học/i).first()).toBeVisible();

    // Return to valid Report data before testing same-session in-flight source-grant revocation (AC-11, TC-11).
    await page.goto(`${fixture.origin}${reportRoute}?academicYearId=${year}`);
    const yearCombo = page.getByRole("combobox", { name: /năm học/i });
    await expect(yearCombo).toContainText("Năm học kiểm thử báo cáo");
    await page.getByRole("tab", { name: /chi tiết/i }).click();
    await searchInput.fill("Báo Cáo Mẫu");
    await searchInput.press("Enter");
    await expect(page.getByRole("row", { name: /Báo Cáo Mẫu/ })).toBeVisible();
    await expect(page.getByText("Chưa Phân Công", { exact: false })).toHaveCount(0);

    // Hold a pre-revocation 200 OK Chi tiết query whose payload carries the concrete marker "Chưa Phân Công".
    const isHeldReportQuery = (url: URL) =>
      url.searchParams.get("tab") === "details" && url.searchParams.get("q") === "Chưa";
    const heldReport = await armHeldUpstreamResponse(
      page,
      reportApi,
      "GET",
      isHeldReportQuery,
    );
    try {
      const heldReportSettlement = trackHeldRequestSettlement(
        page,
        (req) =>
          req.method() === "GET" &&
          new URL(req.url()).pathname === reportApi &&
          isHeldReportQuery(new URL(req.url())),
      );
      await searchInput.fill("Chưa");
      await searchInput.press("Enter");
      const heldReportMeta = await heldReport.waitHeld(`GET ${reportApi}?q=Chưa`);
      expect(heldReportMeta.status).toBe(200);
      expect(isHeldReportQuery(new URL(heldReportMeta.url))).toBe(true);
      expect(JSON.stringify(JSON.parse(heldReportMeta.bodyText))).toContain("Chưa Phân Công");

      // Revoke CATECHIST_ATTENDANCE:VIEW in the same session while REPORT:VIEW and year eligibility remain,
      // and while the verified pre-revocation 200 OK Report response is still held in flight.
      const readerRole = await findRole(fixture, bearer, "role-report-reader-");
      const removed = await fixture.apiRequest(
        "DELETE",
        `/api/access/roles/${readerRole}/permissions/CATECHIST_ATTENDANCE/VIEW`,
        { bearer },
      );
      expect(removed.status).toBe(204);

      const revokedReportResponse = page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === reportApi &&
          res.request().method() === "GET" &&
          res.status() === 403,
      );
      const accessRefreshed = page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/access/me" &&
          res.request().method() === "GET" &&
          res.status() === 200,
      );
      await page.getByRole("tab", { name: /theo buổi học/i }).click();
      expect((await revokedReportResponse).status()).toBe(403);
      expect((await accessRefreshed).status()).toBe(200);

      // While the earlier pre-revocation response is still held (loading), stale rows must already be cleared.
      await expect(page).toHaveURL(new RegExp(`${reportRoute}(?:\\?|$)`));
      await expect(yearCombo).toContainText("Năm học kiểm thử báo cáo");
      await expect(page.getByText("Báo Cáo Mẫu", { exact: false })).toHaveCount(0);
      await expect(page.getByText("Chưa Phân Công", { exact: false })).toHaveCount(0);
      await expect(page.getByText("Buổi học đối chiếu", { exact: false })).toHaveCount(0);
      await expect(page.getByText(/không có quyền|từ chối truy cập/i).first()).toBeVisible();

      // Continuously observe synthetic marker paint across held-response release and the original-tab/key revisit.
      const reportMarkerObserver = await startMarkerPaintObserver(page, [
        "Chưa Phân Công",
        "Báo Cáo Mẫu",
        "Buổi học đối chiếu",
      ]);
      try {
        // Release the held pre-revocation 200 OK response and await deterministic settlement (delivered or aborted).
        await heldReport.release();
        await heldReportSettlement.waitSettled(`GET ${reportApi}?q=Chưa`);
        await waitAnimationFrames(page, 2);
        await expect(page).toHaveURL(new RegExp(`${reportRoute}(?:\\?|$)`));
        await expect(yearCombo).toContainText("Năm học kiểm thử báo cáo");
        await expect(page.getByText("Báo Cáo Mẫu", { exact: false })).toHaveCount(0);
        await expect(page.getByText("Chưa Phân Công", { exact: false })).toHaveCount(0);
        await expect(page.getByText("Buổi học đối chiếu", { exact: false })).toHaveCount(0);
        await expect(page.getByText(/không có quyền|từ chối truy cập/i).first()).toBeVisible();

        // Revisit the original Chi tiết tab and held filter in the same session to verify the held query key
        // did not retain sensitive rows (even transiently) while year eligibility remains intact.
        const revisitReportStatuses: number[] = [];
        const onRevisitReportResponse = (res: Response) => {
          if (new URL(res.url()).pathname === reportApi && res.request().method() === "GET") {
            revisitReportStatuses.push(res.status());
          }
        };
        page.on("response", onRevisitReportResponse);
        try {
          await page.getByRole("tab", { name: /chi tiết/i }).click();
          if ((await searchInput.isVisible()) && (await searchInput.inputValue()) !== "Chưa") {
            await searchInput.fill("Chưa");
            await searchInput.press("Enter");
          }
          await expect(page.getByText("Chưa Phân Công", { exact: false })).toHaveCount(0);
          await expect(page.getByText("Báo Cáo Mẫu", { exact: false })).toHaveCount(0);
          await expect(page.getByText("Buổi học đối chiếu", { exact: false })).toHaveCount(0);

          await page.waitForLoadState("networkidle").catch(() => undefined);
          await waitAnimationFrames(page, 2);
          await expect(page).toHaveURL((url) => url.pathname === reportRoute && isHeldReportQuery(url));
          await expect(yearCombo).toContainText("Năm học kiểm thử báo cáo");
          await expect(page.getByText(/không có quyền|từ chối truy cập/i).first()).toBeVisible();
          await expect(page.getByText("Chưa Phân Công", { exact: false })).toHaveCount(0);
          await expect(page.getByText("Báo Cáo Mẫu", { exact: false })).toHaveCount(0);
          await expect(page.getByText("Buổi học đối chiếu", { exact: false })).toHaveCount(0);
          for (const status of revisitReportStatuses) {
            expect(status).toBe(403);
          }
        } finally {
          page.off("response", onRevisitReportResponse);
        }

        const observedReportHits = await reportMarkerObserver.stop();
        expect(observedReportHits).toEqual([]);
      } catch (error) {
        await reportMarkerObserver.stop().catch(() => undefined);
        throw error;
      }
    } finally {
      await heldReport.dispose();
    }
  } finally {
    await closeFixtureWithContext(page, fixture);
  }
});

test("AC-12–AC-13, TC-10: Administrator configures a Dashboard layout, assigns roles and widgets, and saves arrangement", async ({
  page,
}) => {
  const fixture = await startCutoverHttpsFixture();
  try {
    const bearer = await fixture.getAdminBearer();
    const adminRole = await findRole(fixture, bearer, "Administrator");
    await grant(fixture, bearer, adminRole, [
      ...coreGrants,
      ...catalogGrants,
      ["DASHBOARD", "VIEW"],
    ]);
    await createYear(
      fixture,
      bearer,
      "Năm học cấu hình Dashboard",
      true,
      localDate(-30),
      localDate(90),
    );
    const viewerRoleName = "Dashboard Test Viewer";
    const viewerRole = await fixture.apiRequest("POST", "/api/access/roles", {
      bearer,
      body: { name: viewerRoleName },
    });
    expect(viewerRole.status).toBe(201);
    const viewerRoleId = viewerRole.json.id as string;
    await grant(fixture, bearer, viewerRoleId, [["DASHBOARD", "VIEW"]]);

    await signIn(page, fixture.origin, fixture, dashboardAdminRoute);
    await expect(page).toHaveURL(new RegExp(`${dashboardAdminRoute}(?:\\?|$)`));
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible();

    await page.getByRole("button", { name: /thêm mới|tạo bố cục/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/tên bố cục|tên dashboard/i).fill("Bảng điều khiển quản trị kiểm thử");
    await dialog.getByText(viewerRoleName, { exact: true }).click();
    await expect(dialog.getByRole("checkbox", { name: viewerRoleName })).toBeChecked();
    await dialog.getByRole("button", { name: /thêm tiện ích/i }).click();
    const createdLayout = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `${dashboardApi}/layouts` &&
        response.request().method() === "POST",
    );
    await dialog.getByRole("button", { name: /lưu/i }).last().click();
    const createdResponse = await createdLayout;
    expect(createdResponse.status()).toBe(201);
    const createdId = (await createdResponse.json()).id as string;

    const savedLayout = await fixture.apiRequest("GET", `${dashboardApi}/layouts/${createdId}`, {
      bearer,
    });
    expect(savedLayout.status).toBe(200);
    expect(savedLayout.json.name).toBe("Bảng điều khiển quản trị kiểm thử");
    expect(savedLayout.json.roleIds).toContain(viewerRoleId);
    expect(savedLayout.json.widgets).toHaveLength(2);

    await page.getByRole("button", { name: /đưa vào thứ tự/i }).first().click();
    await page.getByRole("button", { name: /mặc định/i }).first().click();
    const savedArrangement = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `${dashboardApi}/arrangement` &&
        response.request().method() === "PUT",
    );
    await page.getByRole("button", { name: /lưu sắp xếp/i }).click();
    expect((await savedArrangement).status()).toBe(200);

    const arrangement = await fixture.apiRequest("GET", `${dashboardApi}/arrangement`, { bearer });
    expect(arrangement.status).toBe(200);
    expect(arrangement.json.orderedLayoutIds).toEqual([createdId]);
    expect(arrangement.json.defaultLayoutId).toBe(createdId);
  } finally {
    await closeFixtureWithContext(page, fixture);
  }
});

test("AC-11–AC-13, TC-11–TC-12: Overview falls back before configuration, renders multi-widget layouts with drill-down, remembers selection and clears stale data across same-session in-flight revocation", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const fixture = await startCutoverHttpsFixture();
  try {
    const bearer = await fixture.getAdminBearer();
    const adminRole = await findRole(fixture, bearer, "Administrator");
    await grant(fixture, bearer, adminRole, [
      ...coreGrants,
      ...catalogGrants,
      ["CATECHIST", "CREATE"],
      ["DIVISION", "CREATE"],
      ["CLASS", "CREATE"],
      ["CATECHIST_ASSIGNMENT", "CREATE"],
      ["LESSON_SCHEDULE", "CREATE"],
      ["CATECHIST_ATTENDANCE", "CREATE"],
    ]);
    const year = await createYear(
      fixture,
      bearer,
      "Năm học Dashboard kiểm thử",
      true,
      localDate(-30),
      localDate(90),
    );
    await signIn(page, fixture.origin, fixture, "/");
    await expect(page.getByRole("heading", { name: "Tổng quan", exact: true })).toBeVisible();

    const division = await createDivision(fixture, bearer, "Ngành Dashboard");
    const classA = await createClassroom(fixture, bearer, year, division, "DA1", "Lớp Dashboard A");
    const classB = await createClassroom(fixture, bearer, year, division, "DB1", "Lớp Dashboard B");
    const personA = await createCatechist(fixture, bearer, "GLV Dashboard A");
    const personB = await createCatechist(fixture, bearer, "GLV Dashboard B");
    await assignCatechist(fixture, bearer, year, classA, personA);
    await assignCatechist(fixture, bearer, year, classB, personB);

    const completedLesson = soonLessonWindow(3, 3);
    const pastSchedule = await fixture.apiRequest("POST", scheduleApi, {
      bearer,
      body: {
        name: "Buổi đã học cho Dashboard",
        startDate: completedLesson.date,
        endDate: completedLesson.date,
        weekdays: [weekday(completedLesson.date)],
        startTime: completedLesson.startTime,
        endTime: completedLesson.endTime,
        roster: { academicYearId: year, mode: "all-assigned", ids: [] },
      },
    });
    expect(pastSchedule.status).toBe(201);
    await waitUntilUtcMs(completedLesson.completeAtUtcMs);
    const checkInA = await fixture.apiRequest("POST", attendanceApi, {
      bearer,
      body: {
        catechistId: personA,
        scheduleId: pastSchedule.json.id,
        lessonDate: completedLesson.date,
        checkedInAt: completedLesson.checkedInAt,
      },
    });
    expect(checkInA.status).toBe(201);

    const upcomingDate = localDate(2);
    const marker = "Buổi sắp tới cho Dashboard";
    const upcomingSchedule = await fixture.apiRequest("POST", scheduleApi, {
      bearer,
      body: {
        name: marker,
        startDate: upcomingDate,
        endDate: upcomingDate,
        weekdays: [weekday(upcomingDate)],
        startTime: "08:00:00",
        endTime: "10:00:00",
        roster: { academicYearId: year, mode: "all-assigned", ids: [] },
      },
    });
    expect(upcomingSchedule.status).toBe(201);

    const reader = await fixture.createScopedUser(
      "dashboard-reader",
      "FixtureDashboardReader!2026",
      [...coreGrants, ...catalogGrants, ["DASHBOARD", "VIEW"], ["REPORT", "VIEW"]],
    );
    const viewerRole = await findRole(fixture, bearer, "role-dashboard-reader-");

    const createLayout = async (name: string, widgets: object[]) => {
      const result = await fixture.apiRequest("POST", `${dashboardApi}/layouts`, {
        bearer,
        body: { name, enabled: true, roleIds: [viewerRole], widgets },
      });
      expect(result.status).toBe(201);
      return result.json.id as string;
    };
    const firstLayout = await createLayout("Tổng hợp điểm danh kiểm thử", [
      { kind: "statistics", size: "half", options: { classroomId: classA } },
      { kind: "statistics", size: "half", options: { classroomId: classB } },
      { kind: "late-and-absent", size: "full" },
    ]);
    const secondLayout = await createLayout("Lịch điểm danh kiểm thử", [
      { kind: "timeline", size: "half" },
      { kind: "calendar", size: "half" },
    ]);
    const prior = await fixture.apiRequest("GET", `${dashboardApi}/arrangement`, { bearer });
    expect(prior.status).toBe(200);
    const saved = await fixture.apiRequest("PUT", `${dashboardApi}/arrangement`, {
      bearer,
      body: {
        expectedVersion: prior.json.version,
        orderedLayoutIds: [firstLayout, secondLayout],
        defaultLayoutId: firstLayout,
      },
    });
    expect(saved.status).toBe(200);

    await page.context().clearCookies();
    await signIn(page, fixture.origin, reader, "/");
    const selector = page.getByRole("combobox", { name: /dashboard/i });
    await expect(selector).toContainText("Tổng hợp điểm danh kiểm thử");
    await expect(page.getByText(/GLV Dashboard B/i).first()).toBeVisible();

    const drilldownLink = page
      .locator(`a[href^="${reportRoute}?"]`)
      .filter({ hasText: /chi tiết|báo cáo|xem/i })
      .first();
    await expect(drilldownLink).toBeVisible();
    await drilldownLink.click();
    await expect(page).toHaveURL(new RegExp(`${reportRoute}\\?`));

    await page.goto(`${fixture.origin}/`);
    await selector.click();
    await page.getByRole("option", { name: "Lịch điểm danh kiểm thử" }).click();
    await expect(page.getByText(marker, { exact: false }).first()).toBeVisible();

    await page.reload();
    await expect(selector).toContainText("Lịch điểm danh kiểm thử");
    await expect(page.getByText(marker, { exact: false }).first()).toBeVisible();

    // Hold the widget read for the first layout (containing concrete pre-revocation marker "GLV Dashboard B")
    // in flight while second-layout data ("Buổi sắp tới cho Dashboard") is already shown (AC-11, TC-11).
    await expect(page.getByText(/GLV Dashboard B/i)).toHaveCount(0);
    const firstLayoutWidgetsPath = `${dashboardApi}/layouts/${firstLayout}/widgets`;
    const secondLayoutWidgetsPath = `${dashboardApi}/layouts/${secondLayout}/widgets`;
    const heldWidgets = await armHeldUpstreamResponse(page, firstLayoutWidgetsPath, "GET");
    try {
      const heldWidgetsSettlement = trackHeldRequestSettlement(
        page,
        (req) =>
          req.method() === "GET" &&
          new URL(req.url()).pathname === firstLayoutWidgetsPath,
      );

      await selector.click();
      await page.getByRole("option", { name: "Tổng hợp điểm danh kiểm thử" }).click();
      const heldWidgetsMeta = await heldWidgets.waitHeld(`GET ${firstLayoutWidgetsPath}`);
      expect(heldWidgetsMeta.status).toBe(200);
      expect(JSON.stringify(JSON.parse(heldWidgetsMeta.bodyText))).toContain("GLV Dashboard B");

      // While the first-layout widget response is held (loading), stale prior-layout data must not linger.
      await expect(page.getByText(marker, { exact: false })).toHaveCount(0);
      await expect(page.getByText(/GLV Dashboard B/i)).toHaveCount(0);

      // Revoke CATECHIST_ATTENDANCE:VIEW in the same session while DASHBOARD:VIEW and layout eligibility remain.
      const revoked = await fixture.apiRequest(
        "DELETE",
        `/api/access/roles/${viewerRole}/permissions/CATECHIST_ATTENDANCE/VIEW`,
        { bearer },
      );
      expect(revoked.status).toBe(204);

      // Trigger same-session discovery on Overview without reloading the page while the held request is still in flight.
      const postRevocationWidgets = page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === secondLayoutWidgetsPath &&
          res.request().method() === "GET",
      );
      const accessRefreshed = page.waitForResponse(
        (res) =>
          new URL(res.url()).pathname === "/api/access/me" &&
          res.request().method() === "GET" &&
          res.status() === 200,
      );
      await selector.click();
      await page.getByRole("option", { name: "Lịch điểm danh kiểm thử" }).click();
      const postRevocationResponse = await postRevocationWidgets;
      expect([200, 403]).toContain(postRevocationResponse.status());
      const postRevocationBody = JSON.stringify(await postRevocationResponse.json());
      expect(postRevocationBody).not.toContain("GLV Dashboard B");
      expect(postRevocationBody).not.toContain(marker);
      if (postRevocationResponse.status() === 403) {
        expect((await accessRefreshed).status()).toBe(200);
      }

      await expect(selector).toContainText("Lịch điểm danh kiểm thử");
      await expect(page.getByText(/không có quyền|từ chối truy cập/i).first()).toBeVisible();
      await expect(page.getByText(marker, { exact: false })).toHaveCount(0);
      await expect(page.getByText(/GLV Dashboard B/i)).toHaveCount(0);

      // Continuously observe synthetic marker paint across held-response release and the original-layout revisit.
      const widgetMarkerObserver = await startMarkerPaintObserver(page, [
        "GLV Dashboard B",
        marker,
      ]);
      try {
        // Release the held pre-revocation 200 OK response and await deterministic settlement (delivered or aborted).
        await heldWidgets.release();
        await heldWidgetsSettlement.waitSettled(`GET ${firstLayoutWidgetsPath}`);
        await waitAnimationFrames(page, 2);
        await expect(selector).toContainText("Lịch điểm danh kiểm thử");
        await expect(page.getByText(marker, { exact: false })).toHaveCount(0);
        await expect(page.getByText(/GLV Dashboard B/i)).toHaveCount(0);

        // Revisit the original first Dashboard layout in the same session to verify the held layout query key
        // did not retain sensitive widget data (even transiently) while layout eligibility remains intact.
        const revisitWidgetChecks: Promise<void>[] = [];
        const onRevisitWidgetResponse = (res: Response) => {
          if (
            new URL(res.url()).pathname === firstLayoutWidgetsPath &&
            res.request().method() === "GET"
          ) {
            revisitWidgetChecks.push(
              (async () => {
                expect([200, 403]).toContain(res.status());
                const body = JSON.stringify(await res.json());
                expect(body).not.toContain("GLV Dashboard B");
                expect(body).not.toContain(marker);
              })(),
            );
          }
        };
        page.on("response", onRevisitWidgetResponse);
        try {
          await selector.click();
          await expect(
            page.getByRole("option", { name: "Tổng hợp điểm danh kiểm thử" }),
          ).toBeVisible();
          await page.getByRole("option", { name: "Tổng hợp điểm danh kiểm thử" }).click();

          await expect(page.getByText(/GLV Dashboard B/i)).toHaveCount(0);
          await expect(page.getByText(marker, { exact: false })).toHaveCount(0);

          await expect(selector).toContainText("Tổng hợp điểm danh kiểm thử");
          await expect(page.getByText(/không có quyền|từ chối truy cập/i).first()).toBeVisible();
          await waitAnimationFrames(page, 2);
          await Promise.all(revisitWidgetChecks);
          await expect(page).toHaveURL(
            new RegExp(`${fixture.origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/(?:\\?|$)`),
          );
          await expect(page.getByText(/GLV Dashboard B/i)).toHaveCount(0);
          await expect(page.getByText(marker, { exact: false })).toHaveCount(0);
        } finally {
          page.off("response", onRevisitWidgetResponse);
        }

        const observedWidgetHits = await widgetMarkerObserver.stop();
        expect(observedWidgetHits).toEqual([]);
      } catch (error) {
        await widgetMarkerObserver.stop().catch(() => undefined);
        throw error;
      }
    } finally {
      await heldWidgets.dispose();
    }
  } finally {
    await closeFixtureWithContext(page, fixture);
  }
});

for (const failEligibility of [false, true]) {
  test(`Overview ${failEligibility ? "offers retry when eligibility fails" : "keeps ordered layouts when widget year is missing"}`, async ({ page }) => {
    const fixture = await startCutoverHttpsFixture();
    try {
      const bearer = await fixture.getAdminBearer();
      const adminRole = await findRole(fixture, bearer, "Administrator");
      await grant(fixture, bearer, adminRole, [["DASHBOARD", "VIEW"]]);
      const reader = await fixture.createScopedUser(
        "overview-no-year",
        "FixtureOverviewNoYear!2026",
        [...coreGrants, ["DASHBOARD", "VIEW"]],
      );
      const viewerRole = await findRole(fixture, bearer, "role-overview-no-year-");
      const makeLayout = async (name: string, role: string) => {
        const result = await fixture.apiRequest("POST", `${dashboardApi}/layouts`, {
          bearer,
          body: { name, enabled: true, roleIds: [role], widgets: [{ kind: "statistics", size: "half" }] },
        });
        expect(result.status).toBe(201);
        return result.json.id as string;
      };
      const firstName = "Dashboard thứ nhất";
      const secondName = "Dashboard mặc định";
      const first = await makeLayout(firstName, viewerRole);
      const second = await makeLayout(secondName, viewerRole);
      const restricted = await makeLayout("Dashboard riêng tư kiểm thử", adminRole);
      const arrangement = await fixture.apiRequest("GET", `${dashboardApi}/arrangement`, { bearer });
      expect((await fixture.apiRequest("PUT", `${dashboardApi}/arrangement`, {
        bearer,
        body: { expectedVersion: arrangement.json.version, orderedLayoutIds: [first, restricted, second], defaultLayoutId: second },
      })).status).toBe(200);

      if (failEligibility) {
        await page.route((url) => url.pathname === `${dashboardApi}/eligible`, async (route) => {
          await route.fulfill({
            status: 503,
            contentType: "application/problem+json",
            json: { status: 503, code: "storage_busy", traceId: "overview-eligibility-fixture" },
          });
        }, { times: 1 });
      }

      await signIn(page, fixture.origin, reader, "/");
      const selector = page.getByRole("combobox", { name: /dashboard/i });
      if (failEligibility) {
        const retry = page.getByRole("button", { name: /thử lại/i });
        await expect(retry).toBeVisible();
        await expect(selector).toHaveCount(0);
        await expect(page.getByText("overview-eligibility-fixture")).toHaveCount(0);
        await retry.click();
      }
      await expect(selector).toContainText(secondName);
      await selector.click();
      await expect(page.getByRole("option")).toHaveText([firstName, secondName]);
      await expect(page.getByText("Dashboard riêng tư kiểm thử")).toHaveCount(0);
      await page.getByRole("option", { name: firstName }).click();
      await expect(selector).toContainText(firstName);
      if (!failEligibility) {
        await expect(page.getByText(/chưa có năm học hiện tại/i)).toBeVisible();
        await expect(page.getByText("Không thể tải dữ liệu tiện ích Dashboard.")).toHaveCount(0);
      }
      await page.reload();
      await expect(selector).toContainText(firstName);
    } finally {
      await closeFixtureWithContext(page, fixture);
    }
  });
}

