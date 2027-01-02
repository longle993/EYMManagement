import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = fileURLToPath(new URL("../src/EYMManagement.Web/", import.meta.url));
const windows = process.platform === "win32";
const project = "tests/EYMManagement.Api.AttendanceReporting.Tests/EYMManagement.Api.AttendanceReporting.Tests.csproj";
const installedPnpm = spawnSync("pnpm", ["--version"], { cwd: web, shell: windows, stdio: "ignore" });
const pnpm = installedPnpm.status === 0 ? ["pnpm"] : ["corepack", "pnpm"];

function run(label, command, args, cwd, shell = false) {
  console.log(`\n${label}`);
  const result = spawnSync(command, args, { cwd, shell, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  const status = result.status ?? 1;
  console.log(`${label} exited ${status}`);
  return status;
}

function runWeb(script, ...args) {
  const [command, ...prefix] = pnpm;
  return run(`Web ${script}`, command, [...prefix, script, ...args], web, windows);
}

const api = run("Attendance Reporting API acceptance", "dotnet",
  ["test", project, "--artifacts-path", ".artifacts"], root);
const typecheck = runWeb("typecheck");
const lint = runWeb("lint");
const build = runWeb("build");
const browser = build === 0
  ? runWeb("exec", "playwright", "test", "--config", "tests-attendance-reporting/playwright.config.ts")
  : 1;
if (build !== 0) console.error("Attendance Reporting browser suite requires a successful production build.");
const regression = run("QR and adjacent regression", process.execPath, ["scripts/verify-catechist-qr-attendance.mjs"], root);
const drift = runWeb("api:check");
process.exitCode = [api, typecheck, lint, build, browser, regression, drift].find((status) => status !== 0) ?? 0;
