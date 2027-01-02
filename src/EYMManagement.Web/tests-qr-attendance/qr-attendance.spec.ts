import { expect, test } from "@playwright/test";
import { changeCamera, installCamera, readCamera, showCode, signIn, startQrFixture, verifyPdfQr } from "./qrFixture";

const lessonsPath = "/api/catalog/qr-attendance/lessons";
const codesPath = "/api/catalog/catechist-qr";
const scannerPath = "/qr-attendance";

function vietnamToday() {
  const local = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const date = local.toISOString().slice(0, 10);
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" })
    .format(local).toLowerCase();
  return { date, weekday };
}

test("AC-01, AC-12–AC-13, AC-16–AC-18, AC-23: a live authenticated scanner owns its media, lesson and confirmed feedback", async ({ page, browser }) => {
  const fixture = await startQrFixture();
  try {
    const admin = await fixture.getAdminBearer();
    const me = await fixture.apiRequest("GET", "/api/access/roles", { bearer: admin });
    const adminRole = me.json?.items?.find((role: { name: string }) => role.name === "Administrator");
    expect(adminRole?.id).toBeTruthy();
    for (const [resource, action] of [
      ["CATECHIST_QR", "ISSUE"], ["CATECHIST_QR", "VIEW"], ["CATECHIST_QR", "EXPORT"], ["LESSON_SCHEDULE", "CREATE"],
    ]) {
      const granted = await fixture.apiRequest("PUT", `/api/access/roles/${adminRole.id}/permissions/${resource}/${action}`, { bearer: admin });
      expect(granted.status).toBe(204);
    }

    const scanner = await fixture.createScopedUser("fixture-qr-scanner", "DisposableScannerOnly!2026", [["QR_ATTENDANCE", "SCAN"]]);
    const scannerRoles = await fixture.apiRequest("GET", "/api/access/roles", { bearer: admin });
    const role = scannerRoles.json?.items?.find(
      (candidate: { name: string }) => candidate.name.startsWith("role-fixture-qr-scanner-"),
    );
    expect(role?.id).toBeTruthy();
    const scannerLogin = await fixture.apiRequest("POST", "/api/access/session/login", {
      body: scanner, headers: { Origin: fixture.origin },
    });
    expect(scannerLogin.status).toBe(200);
    const scanBearer = scannerLogin.json.accessToken as string;

    await installCamera(page);
    await signIn(page, fixture.origin, scanner, scannerPath);
    await expect(page).toHaveURL(new RegExp(`${scannerPath}$`));
    const open = page.locator("#workspace").getByRole("button", { name: "Điểm danh", exact: true });
    await open.click();
    expect((await readCamera(page)).starts).toBe(0);

    const { date, weekday } = vietnamToday();
    const schedule = await fixture.apiRequest("POST", "/api/catalog/lesson-schedules", {
      bearer: admin,
      body: {
        name: "Buổi học thử máy quét", startDate: date, endDate: date, weekdays: [weekday],
        startTime: "23:59:59.9999996", endTime: "23:59:59.9999998", earlyAttendanceMinutes: 1440, lateAttendanceMinutes: 0,
      },
    });
    expect(schedule.status).toBe(201);
    const lesson = `${lessonsPath}/${schedule.json.id}/${date}`;
    const scanPath = `${lesson}/scan`;
    const first = await issuePng("Ánh");
    const second = await issuePng("Bình");
    const printable = await fixture.apiRequest("POST", `${codesPath}/export`, {
      bearer: admin,
      body: { catechistIds: [first.id] },
    });
    expect(printable.status).toBe(200);
    expect(printable.json.skipped).toEqual([]);
    await verifyPdfQr(browser, fixture.origin, Buffer.from(printable.json.pdfBase64, "base64"),
      first.png, ["TRẦN MINH ÁNH", "Maria"]);

    await changeCamera(page, { deny: true });
    await open.click();
    await expect.poll(async () => (await readCamera(page)).starts).toBe(1);
    await expect(page.getByText(/camera|máy ảnh/i).last()).toBeVisible();
    await changeCamera(page, { deny: false });
    await page.getByRole("button", { name: /thử lại|mở camera/i }).click();
    await expect.poll(async () => (await readCamera(page)).states).toEqual(["live"]);

    const another = await fixture.apiRequest("POST", "/api/catalog/lesson-schedules", {
      bearer: admin,
      body: {
        name: "Buổi học liền kề", startDate: date, endDate: date, weekdays: [weekday],
        startTime: "23:59:59.9999998", endTime: "23:59:59.9999999", earlyAttendanceMinutes: 1440, lateAttendanceMinutes: 0,
      },
    });
    expect(another.status).toBe(201);
    const otherLesson = `${lessonsPath}/${another.json.id}/${date}`;
    const posted = () => fixture.getRecordedRequests().filter(
      (request: { method: string; pathname: string }) => request.method === "POST" && request.pathname === scanPath,
    );
    const accepted = page.waitForResponse((response) => new URL(response.url()).pathname === scanPath && response.status() === 200);
    await showCode(page, first.png);
    const receipt = await (await accepted).json();
    expect(receipt.displayName).toContain("Ánh");
    await expect(page.getByText(receipt.displayName, { exact: false }).last()).toBeVisible();
    const isolated = await fixture.apiRequest("GET", `${otherLesson}/summary`, { bearer: scanBearer });
    expect(isolated.status).toBe(200);
    expect(isolated.json.total).toBe(0);
    await expect.poll(async () => (await readCamera(page)).soundStarts).toBe(1);
    await expect.poll(() => posted().length).toBe(1);

    await showCode(page, null);
    await expect.poll(async () => {
      const summary = await fixture.apiRequest("GET", `${lesson}/summary`, { bearer: scanBearer });
      return summary.json?.total;
    }).toBe(1);
    fixture.armFault({ kind: "drop_after_upstream", method: "POST", pathPrefix: scanPath, once: true });
    const dropped = page.waitForEvent("requestfailed", (request) => new URL(request.url()).pathname === scanPath);
    await showCode(page, second.png);
    await dropped;
    await expect.poll(async () => {
      const summary = await fixture.apiRequest("GET", `${lesson}/summary`, { bearer: scanBearer });
      return summary.json?.total;
    }).toBe(2);
    expect(posted()).toHaveLength(2);
    expect((await readCamera(page)).soundStarts).toBe(1);

    await showCode(page, null);
    const rejected = page.waitForResponse((response) => new URL(response.url()).pathname === scanPath && response.status() === 409);
    await showCode(page, second.png);
    expect((await (await rejected).json()).code).toBe("qr_already_checked_in");
    expect((await readCamera(page)).soundStarts).toBe(1);
    expect(posted()).toHaveLength(3);

    await showCode(page, null);
    await page.context().setOffline(true);
    try {
      const offlineFailed = page.waitForEvent("requestfailed", (request) => new URL(request.url()).pathname === scanPath);
      await showCode(page, first.png);
      await offlineFailed;
      expect((await readCamera(page)).soundStarts).toBe(1);
      await showCode(page, null);
    } finally {
      await page.context().setOffline(false);
    }
    await page.waitForTimeout(300);
    expect(posted()).toHaveLength(3);
    expect((await readCamera(page)).soundStarts).toBe(1);

    await page.keyboard.press("Escape");
    await expect.poll(async () => (await readCamera(page)).states).toEqual(["ended"]);
    await changeCamera(page, { pending: true });
    await open.click();
    const selection = page.getByRole("dialog").filter({ hasText: "Buổi học liền kề" });
    await expect(selection).toBeVisible();
    expect((await readCamera(page)).starts).toBe(2);
    await selection.getByText("Buổi học thử máy quét", { exact: true }).click();
    const choose = selection.getByRole("button", { name: /mở camera|chọn buổi học|tiếp tục/i });
    if (await choose.isVisible()) await choose.click();
    await expect.poll(async () => (await readCamera(page)).states).toEqual(["ended", "live"]);
    await page.keyboard.press("Escape");
    await changeCamera(page, { pending: false });
    await expect.poll(async () => (await readCamera(page)).states).toEqual(["ended", "ended"]);

    await open.click();
    const newSelection = page.getByRole("dialog").filter({ hasText: "Buổi học liền kề" });
    await newSelection.getByText("Buổi học thử máy quét", { exact: true }).click();
    const newChoose = newSelection.getByRole("button", { name: /mở camera|chọn buổi học|tiếp tục/i });
    if (await newChoose.isVisible()) await newChoose.click();
    await expect.poll(async () => (await readCamera(page)).states).toEqual(["ended", "ended", "live"]);
    const third = await issuePng("Chi");
    let held = false;
    fixture.armFault({
      kind: "hold_before_reply", method: "POST", pathPrefix: scanPath, once: true,
      onHeld: () => { held = true; },
    });
    await showCode(page, third.png);
    await expect.poll(() => held).toBe(true);
    const removed = await fixture.apiRequest("DELETE", `/api/access/roles/${role.id}/permissions/QR_ATTENDANCE/SCAN`, { bearer: admin });
    expect(removed.status).toBe(204);
    const refreshedAccess = page.waitForResponse((response) =>
      new URL(response.url()).pathname === "/api/access/me" && response.status() === 200);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const { permissions } = await (await refreshedAccess).json();
    expect(permissions).not.toContainEqual({ function: "QR_ATTENDANCE", action: "SCAN" });
    await expect.poll(async () => (await readCamera(page)).states).toEqual(["ended", "ended", "ended"]);
    fixture.releaseHeld();
    await expect(page.getByText("Maria Trần Minh Chi", { exact: true })).toHaveCount(0);
    await expect(page.getByText(receipt.displayName, { exact: true })).toHaveCount(0);
    expect((await readCamera(page)).soundStarts).toBe(1);

    const unprivileged = await fixture.createScopedUser("fixture-no-qr", "DisposablePlainOnly!2026", []);
    const other = await browser.newPage({ ignoreHTTPSErrors: true });
    try {
      await signIn(other, fixture.origin, unprivileged, scannerPath);
      await expect(other.locator("#workspace").getByRole("button", { name: "Điểm danh", exact: true })).toHaveCount(0);
      await expect(other.getByText(receipt.displayName, { exact: true })).toHaveCount(0);
    } finally {
      await other.close();
    }

    async function issuePng(givenName: string) {
      const catechist = await fixture.apiRequest("POST", "/api/catalog/catechists", {
        bearer: admin,
        body: { saintName: "Maria", surnameAndMiddleName: "Trần Minh", givenName, dateOfBirth: "1996-08-20" },
      });
      expect(catechist.status).toBe(201);
      const id = catechist.json.id as string;
      const issue = await fixture.apiRequest("POST", `${codesPath}/issue`, { bearer: admin, body: { catechistIds: [id] } });
      expect(issue.status).toBe(200);
      expect(issue.json?.results?.[0]?.outcome).toBe("issued");
      const image = await fixture.apiRequest("GET", `${codesPath}/${id}/image`, { bearer: admin });
      expect(image.status).toBe(200);
      expect(image.headers["content-type"]).toBe("image/png");
      return { id, png: image.buffer as Buffer };
    }
  } finally {
    fixture.clearFault();
    try {
      await page.context().close();
    } finally {
      await fixture.close();
    }
  }
});

test("AC-08 and AC-22: authenticated registration creates, reloads, edits and cancels a persisted recurrence", async ({ page }) => {
  const fixture = await startQrFixture();
  try {
    const operator = await fixture.createScopedUser("live-registration", "DisposableRegistration!2026", [
      ["LESSON_SCHEDULE", "VIEW"], ["LESSON_SCHEDULE", "CREATE"], ["LESSON_SCHEDULE", "UPDATE"],
      ["LESSON_SCHEDULE", "CANCEL"], ["QR_ATTENDANCE", "SCAN"],
    ]);
    const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const sunday = new Date(now);
    sunday.setUTCDate(now.getUTCDate() + (7 - now.getUTCDay()));
    const following = new Date(sunday);
    following.setUTCDate(sunday.getUTCDate() + 7);
    const year = await fixture.apiRequest("POST", "/api/catalog/academic-years", {
      bearer: await fixture.getAdminBearer(),
      body: {
        name: "Current QR registration year",
        isCurrent: true,
        startDate: now.toISOString().slice(0, 10),
        endDate: following.toISOString().slice(0, 10),
      },
    });
    expect(year.status).toBe(201);

    await signIn(page, fixture.origin, operator, "/attendance-schedules");
    const toolbar = page.getByRole("toolbar", { name: "Thao tác danh sách" });
    await toolbar.getByRole("button", { name: "Thêm mới", exact: true }).click();
    const editor = page.getByRole("dialog");
    const format = (date: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC" }).format(date);
    const schedulePath = "/api/catalog/lesson-schedules";
    const savedName = "Lịch đăng ký lưu qua API";
    await editor.getByRole("textbox", { name: "Tên lịch điểm danh" }).fill(savedName);
    await editor.getByLabel("Từ ngày").fill(format(sunday));
    await editor.getByLabel("Đến ngày").fill(format(following));
    await editor.getByRole("textbox", { name: "Giờ bắt đầu" }).fill("09:00");
    await editor.getByRole("textbox", { name: "Giờ kết thúc" }).fill("10:00");
    const created = page.waitForResponse((r) => new URL(r.url()).pathname === schedulePath && r.request().method() === "POST");
    await editor.getByRole("button", { name: "Lưu", exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const persisted = await response.json();
    expect(persisted.lessons.map((occurrence: { date: string }) => occurrence.date)).toEqual(
      [sunday, following].map((date) => date.toISOString().slice(0, 10)),
    );
    await expect(editor).toBeHidden();

    await page.reload();
    const row = page.getByRole("row").filter({ hasText: savedName });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.click();
    await toolbar.getByRole("button", { name: "Sửa", exact: true }).click();
    await expect(editor.getByRole("textbox", { name: "Tên lịch điểm danh" })).toHaveValue(savedName);
    const editedName = "Lịch đã sửa qua API";
    await editor.getByRole("textbox", { name: "Tên lịch điểm danh" }).fill(editedName);
    const updated = page.waitForResponse((r) =>
      new URL(r.url()).pathname === `${schedulePath}/${persisted.id}` && r.request().method() === "PUT");
    await editor.getByRole("button", { name: "Lưu", exact: true }).click();
    expect((await updated).status()).toBe(200);
    await expect(page.getByRole("row").filter({ hasText: editedName })).toBeVisible();
    const edited = page.getByRole("checkbox", { name: `Chọn ${editedName}` });
    if (!(await edited.isChecked())) await edited.press("Space");
    await toolbar.getByRole("button", { name: "Hủy lịch", exact: true }).click();
    const cancelled = page.waitForResponse((r) => new URL(r.url()).pathname === `${schedulePath}/${persisted.id}/cancel`);
    await page.getByRole("alertdialog").getByRole("button", { name: "Hủy lịch", exact: true }).click();
    expect((await cancelled).status()).toBe(204);
    await page.reload();
    await expect(page.getByRole("row").filter({ hasText: editedName })).toContainText("Đã hủy", { timeout: 15_000 });
  } finally {
    try {
      await page.context().close();
    } finally {
      await fixture.close();
    }
  }
});
