import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = fileURLToPath(new URL("../src/EYMManagement.Web/", import.meta.url));
const windows = process.platform === "win32";

function run(command, args, cwd, shell = false) {
  const result = spawnSync(command, args, { cwd, shell, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  return result.status ?? 1;
}

function pnpmCommand() {
  const installed = spawnSync("pnpm", ["--version"], {
    cwd: web,
    shell: windows,
    stdio: "ignore",
  });
  return installed.status === 0 ? ["pnpm"] : ["corepack", "pnpm"];
}

function verify() {
  for (const project of [
    "EYMManagement.Api.Tests",
    "EYMManagement.Api.LessonScheduling.Tests",
    "EYMManagement.Api.Pagination.Tests",
    "EYMManagement.Api.CatalogBulkDelete.Tests",
  ]) {
    const exit = run(
      "dotnet",
      ["test", `tests/${project}/${project}.csproj`, "--artifacts-path", ".artifacts"],
      root,
    );
    if (exit !== 0) return exit;
  }

  const [command, ...prefix] = pnpmCommand();
  for (const args of [
    ["test:acceptance"],
    ["build"],
    ["exec", "playwright", "test", "--config", "tests-qr-attendance/playwright.config.ts"],
  ]) {
    const exit = run(command, [...prefix, ...args], web, windows);
    if (exit !== 0) return exit;
  }
  return 0;
}

process.exitCode = verify();
