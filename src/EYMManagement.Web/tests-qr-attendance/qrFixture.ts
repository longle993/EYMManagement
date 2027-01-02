import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Browser, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { startCutoverHttpsFixture } from "../tests-cutover/https-fixture.mjs";

function certificateTool() {
  if (spawnSync("openssl", ["version"], { stdio: "ignore" }).status === 0)
    return "openssl";
  if (process.platform === "win32") {
    const gitFolder = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
    const bundled = resolve(gitFolder, "../../../usr/bin/openssl.exe");
    if (existsSync(bundled)) return bundled;
  }
  throw new Error("OpenSSL is required to provision a disposable QR fixture certificate.");
}

export async function startQrFixture() {
  const temporary = mkdtempSync(join(tmpdir(), "eym-qr-keys-"));
  const names = {
    CatechistQr__KeyPath: join(temporary, "qr-ring"),
    CatechistQr__KeyCertificatePath: join(temporary, "test.pfx"),
    CatechistQr__KeyCertificatePassword: randomBytes(24).toString("hex"),
    CatechistQr__AllowInitializeKeyRing: "true",
  };
  const old = Object.fromEntries(Object.keys(names).map((key) => [key, process.env[key]]));
  const closeKeys = () => rmSync(temporary, { recursive: true, force: true });
  try {
    const openssl = certificateTool();
    const key = join(temporary, "test.key");
    const pem = join(temporary, "test.pem");
    mkdirSync(names.CatechistQr__KeyPath);
    execFileSync(openssl, [
      "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
      "-subj", "/CN=EYM QR browser fixture", "-keyout", key, "-out", pem,
    ], { stdio: "ignore" });
    Object.assign(process.env, names);
    execFileSync(openssl, [
      "pkcs12", "-export", "-inkey", key, "-in", pem, "-out", names.CatechistQr__KeyCertificatePath,
      "-passout", "env:CatechistQr__KeyCertificatePassword",
    ], { stdio: "ignore" });
    const fixture = await startCutoverHttpsFixture();
    return {
      ...fixture,
      async close() {
        try {
          await fixture.close();
        } finally {
          closeKeys();
        }
      },
    };
  } catch (error) {
    closeKeys();
    throw error;
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

export async function signIn(
  page: Page,
  origin: string,
  credentials: { username: string; password: string },
  path: string,
) {
  await page.goto(`${origin}/login?returnTo=${encodeURIComponent(path)}`);
  await page.getByLabel("Tên đăng nhập").fill(credentials.username);
  await page.getByLabel("Mật khẩu").fill(credentials.password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

type CameraFixture = {
  tracks: MediaStreamTrack[];
  image: string | null;
  starts: number;
  soundStarts: number;
  deny: boolean;
  pending: boolean;
};

export async function installCamera(page: Page) {
  await page.addInitScript(() => {
    const state: CameraFixture = { tracks: [], image: null, starts: 0, soundStarts: 0, deny: false, pending: false };
    Object.defineProperty(window, "__qrCamera", { value: state });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when?: number) {
      state.soundStarts++;
      return start.call(this, when);
    };
    const playBuffer = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration?: number) {
      state.soundStarts++;
      return duration === undefined
        ? playBuffer.call(this, when, offset)
        : playBuffer.call(this, when, offset, duration);
    };
    const playMedia = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this instanceof HTMLAudioElement) state.soundStarts++;
      return playMedia.call(this);
    };
    navigator.mediaDevices.getUserMedia = async () => {
      state.starts++;
      if (state.deny) throw new DOMException("Denied by the camera fixture", "NotAllowedError");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Missing test canvas.");
      const stream = canvas.captureStream(15);
      state.tracks.push(...stream.getTracks());
      let source: string | null = null;
      let image: HTMLImageElement | null = null;
      function frame() {
        if (!stream.active || !ctx) return;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 480, 480);
        if (source !== state.image) {
          source = state.image;
          image = source ? new Image() : null;
          if (image && source) image.src = source;
        }
        if (image?.complete && image.naturalWidth) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(image, 24, 24, 432, 432);
        }
        requestAnimationFrame(frame);
      }
      frame();
      while (state.pending) await new Promise((release) => setTimeout(release, 15));
      return stream;
    };
  });
}

export async function showCode(page: Page, png: Buffer | null) {
  await page.evaluate(async (image) => {
    const camera = (window as Window & { __qrCamera: CameraFixture }).__qrCamera;
    camera.image = image;
    if (image === null) {
      for (let frame = 0; frame < 12; frame++)
        await new Promise<void>((nextFrame) => requestAnimationFrame(() => nextFrame()));
    }
  }, png ? `data:image/png;base64,${png.toString("base64")}` : null);
}

export function changeCamera(page: Page, options: { deny?: boolean; pending?: boolean }) {
  return page.evaluate((value) => {
    const camera = (window as Window & { __qrCamera: CameraFixture }).__qrCamera;
    Object.assign(camera, value);
  }, options);
}

export function readCamera(page: Page) {
  return page.evaluate(() => {
    const { starts, soundStarts, tracks } = (window as Window & { __qrCamera: CameraFixture }).__qrCamera;
    return { starts, soundStarts, states: tracks.map((track) => track.readyState) };
  });
}

export async function verifyPdfQr(
  browser: Browser,
  origin: string,
  pdf: Buffer,
  png: Buffer,
  expectedNameFields: readonly string[],
) {
  const viewport = { width: 1100, height: 900 };
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, ignoreHTTPSErrors: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  try {
    const pdfPage = await context.newPage();
    const decoder = await context.newPage();
    await decoder.addScriptTag({ path: createRequire(import.meta.url).resolve("jsqr") });

    async function decode(image: Buffer) {
      return decoder.evaluate(async (base64) => {
        const picture = new Image();
        picture.src = `data:image/png;base64,${base64}`;
        await picture.decode();
        const canvas = document.createElement("canvas");
        canvas.width = picture.width;
        canvas.height = picture.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(picture, 0, 0);
        const pixels = ctx.getImageData(0, 0, picture.width, picture.height);
        const reader = (window as unknown as { jsQR: typeof import("jsqr").default }).jsQR;
        return reader(pixels.data, pixels.width, pixels.height)?.data ?? null;
      }, image.toString("base64"));
    }

    const single = await decode(png);
    expect(single !== null).toBe(true);
    await pdfPage.route("**/qr-test-print.pdf", (route) =>
      route.fulfill({ status: 200, contentType: "application/pdf", body: pdf }));
    await pdfPage.goto(`${origin}/qr-test-print.pdf#toolbar=0`);
    await expect.poll(async () => (await decode(await pdfPage.screenshot())) === single).toBe(true);
    await pdfPage.bringToFront();
    await expect.poll(async () => {
      await pdfPage.mouse.click(viewport.width / 2, 140);
      await pdfPage.keyboard.press("ControlOrMeta+a");
      await pdfPage.keyboard.press("ControlOrMeta+c");
      const text = await pdfPage.evaluate(() => navigator.clipboard.readText());
      const normalized = text.normalize("NFC").replace(/\s+/g, " ");
      return expectedNameFields.every((field) => normalized.includes(field.normalize("NFC")));
    }).toBe(true);
  } finally {
    await context.close();
  }
}
