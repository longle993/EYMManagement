import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const web = fileURLToPath(new URL("../src/EYMManagement.Web/", import.meta.url));
const windows = process.platform === "win32";

function run(name, command, args, cwd = root, shell = false) {
  console.log(`\n${name}`);
  const result = spawnSync(command, args, { cwd, shell, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  const exit = result.status ?? 1;
  console.log(`${name} exited ${exit}`);
  return exit;
}

function testApi(project, filter) {
  const args = ["test", `tests/${project}/${project}.csproj`, "--artifacts-path", ".artifacts"];
  if (filter) args.push("--filter", filter);
  return run(project, "dotnet", args);
}

function runWeb(name, args) {
  return run(name, "pnpm", args, web, windows);
}

const results = [
  testApi("EYMManagement.Api.LessonScheduling.Tests"),
  testApi("EYMManagement.Api.AttendanceReporting.Tests", "FullyQualifiedName~RosterTests|FullyQualifiedName~DashboardTests"),
  testApi("EYMManagement.Api.Tests", "FullyQualifiedName~CurrentAcademicYearTests|FullyQualifiedName~DivisionTests"),
  runWeb("Schedule and academic year component tests", [
    "exec", "vitest", "run",
    "tests/component/attendance-schedules-workspace.test.tsx",
    "tests/component/academic-years-workspace.test.tsx",
  ]),
  runWeb("Schedule browser tests", ["exec", "playwright", "test", "tests/e2e/attendance-schedules.spec.ts"]),
];

const build = runWeb("Web production build", ["build"]);
results.push(build);
if (build === 0) {
  const reportBrowser = [
    "exec", "playwright", "test", "--config", "tests-attendance-reporting/playwright.config.ts", "attendance-reporting.spec.ts",
  ];
  results.push(
    runWeb("Overview browser tests", [...reportBrowser, "--grep", "Overview"]),
    runWeb("Live registration browser test", [...reportBrowser, "--grep", "Registration"]),
  );
}

process.exitCode = results.find((exit) => exit !== 0) ?? 0;

