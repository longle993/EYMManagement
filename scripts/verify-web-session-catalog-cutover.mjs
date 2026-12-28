import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const webDir = path.join(repoRoot, "src", "EYMManagement.Web");
const apiProj = path.join(repoRoot, "src", "EYMManagement.Api", "EYMManagement.Api.csproj");
const artifactsDir = path.join(repoRoot, ".artifacts");
const builtApiDll = path.join(artifactsDir, "bin", "EYMManagement.Api", "debug", "EYMManagement.Api.dll");
const isWin = process.platform === "win32";

// Ensure child processes resolve Node/Corepack from the exact Node binary running this script.
const nodeDir = path.dirname(process.execPath);
const baseEnv = { ...process.env };
const pathKey = Object.keys(baseEnv).find((k) => k.toLowerCase() === "path") ?? "PATH";
baseEnv[pathKey] = `${nodeDir}${path.delimiter}${baseEnv[pathKey] ?? ""}`;

function runStep(label, command, args, cwd = repoRoot, extraEnv = {}) {
  console.log(`\n=== [cutover] ${label} ===`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: isWin,
    env: { ...baseEnv, ...extraEnv },
  });
  const code = result.status ?? 1;
  console.log(`=== [cutover] ${label} exited with code ${code} ===`);
  return code;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
  });
}

async function waitForHttpOpenApi(baseUrl) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const ok = await new Promise((resolve) => {
      const req = http.get(`${baseUrl}/openapi/v1.json`, { timeout: 2000 }, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      req.on("error", () => resolve(false));
      req.on("timeout", () => {
        req.destroy();
        resolve(false);
      });
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Development OpenAPI at ${baseUrl}/openapi/v1.json`);
}

function dropFixtureDatabase(dbName) {
  if (!/^EYMCatalogTest_[0-9a-f]{32}$/i.test(dbName)) return;
  spawnSync(
    "sqlcmd",
    [
      "-S",
      "(localdb)\\MSSQLLocalDB",
      "-d",
      "master",
      "-Q",
      `IF DB_ID(N'${dbName}') IS NOT NULL BEGIN ALTER DATABASE [${dbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${dbName}]; END`,
    ],
    { stdio: "ignore", env: baseEnv },
  );
}

function buildApiCandidate() {
  const code = runStep("Build exact reviewed API candidate", "dotnet", [
    "build",
    apiProj,
    "--artifacts-path",
    artifactsDir,
  ]);
  if (code !== 0) return code;
  if (!fs.existsSync(builtApiDll)) {
    console.error(`Expected freshly built API binary at ${builtApiDll}`);
    return 1;
  }
  return 0;
}

async function runOpenApiCheckLane() {
  const buildCode = buildApiCandidate();
  if (buildCode !== 0) return buildCode;

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const dbName = `EYMCatalogTest_${crypto.randomUUID().replaceAll("-", "")}`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "eym-cutover-openapi-"));
  const apiLogs = [];

  const apiProc = spawn("dotnet", [builtApiDll], {
    cwd: tempDir,
    env: {
      ...baseEnv,
      ASPNETCORE_ENVIRONMENT: "Development",
      ASPNETCORE_URLS: baseUrl,
      ConnectionStrings__Catalog: `Server=(localdb)\\MSSQLLocalDB;Database=${dbName};Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Pooling=False;Connection Timeout=30`,
      AccessBootstrap__Username: "openapi-admin",
      AccessBootstrap__Password: "OpenApiFixturePassword!2026",
      AccessJwt__Issuer: "https://access.eymmanagement.test/openapi",
      AccessJwt__Audience: "https://api.eymmanagement.test/openapi",
      AccessJwt__SigningKey: crypto.randomBytes(32).toString("base64"),
      AccessRenewal__PublicOrigin: "https://127.0.0.1",
      AccessRenewal__Epoch: "7f83f2f0-4a12-4c9a-9c71-2a3d79d29c11",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  apiProc.stdout.on("data", (d) => apiLogs.push(String(d)));
  apiProc.stderr.on("data", (d) => apiLogs.push(String(d)));

  try {
    await waitForHttpOpenApi(baseUrl);
    return runStep(
      "OpenAPI snapshot and Orval generated client check (live Development API)",
      "corepack",
      ["pnpm", "api:check"],
      webDir,
      { EYM_API_BASE_URL: baseUrl },
    );
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    if (apiLogs.length > 0) console.error(apiLogs.join(""));
    return 1;
  } finally {
    if (!apiProc.killed) {
      apiProc.kill();
      await new Promise((r) => apiProc.once("exit", r));
    }
    dropFixtureDatabase(dbName);
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

async function main() {
  const requestedLane = process.argv
    .find((arg) => arg.startsWith("--lane="))
    ?.slice("--lane=".length);

  const validLanes = new Set(["api", "openapi", "web-unit", "web-e2e"]);
  if (requestedLane && !validLanes.has(requestedLane)) {
    console.error(`Unknown --lane=${requestedLane}. Expected one of: api, openapi, web-unit, web-e2e.`);
    process.exitCode = 1;
    return;
  }

  const results = [];

  if (!requestedLane || requestedLane === "api") {
    results.push({
      lane: "api",
      code: runStep("API cutover suite (xUnit + LocalDB)", "dotnet", [
        "test",
        "tests/EYMManagement.Api.Cutover.Tests/EYMManagement.Api.Cutover.Tests.csproj",
        "--artifacts-path",
        ".artifacts",
        "--logger",
        "console;verbosity=normal",
      ]),
    });
  }

  if (!requestedLane || requestedLane === "openapi") {
    results.push({
      lane: "openapi",
      code: await runOpenApiCheckLane(),
    });
  }

  if (!requestedLane || requestedLane === "web-unit") {
    results.push({
      lane: "web-unit",
      code: runStep(
        "Web cutover unit/component suite (Vitest)",
        "corepack",
        ["pnpm", "exec", "vitest", "run", "--config", "tests-cutover/vitest.config.ts"],
        webDir,
      ),
    });
  }

  if (!requestedLane || requestedLane === "web-e2e") {
    // Always build the exact reviewed API and Web candidates for this lane (TQ-01).
    const apiBuildCode = buildApiCandidate();
    const webBuildCode =
      apiBuildCode === 0
        ? runStep(
            "Build exact reviewed Web bundle for HTTPS ingress lane",
            "corepack",
            ["pnpm", "build"],
            webDir,
          )
        : apiBuildCode;

    if (webBuildCode !== 0) {
      results.push({ lane: "web-e2e", code: webBuildCode });
    } else {
      results.push({
        lane: "web-e2e",
        code: runStep(
          "Web cutover HTTPS browser suite (Playwright)",
          "corepack",
          ["pnpm", "exec", "playwright", "test", "--config", "tests-cutover/playwright.config.ts"],
          webDir,
          {
            EYM_CUTOVER_API_DLL: builtApiDll,
            EYM_CUTOVER_API_DLL_PREBUILT: "1",
          },
        ),
      });
    }
  }

  console.log("\n=== [cutover] Summary ===");
  for (const entry of results) {
    console.log(`  ${entry.lane}: exit ${entry.code}`);
  }

  process.exitCode = results.every((r) => r.code === 0) ? 0 : 1;
}

await main();
