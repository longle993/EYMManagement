import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const suites = [
  {
    project: "EYMManagement.Api.Tests",
    tests: [
      "Acceptance.BackendOperations",
      "Acceptance.PersistenceTests",
      "Acceptance.AccessMigrationTests",
      "AttendancePersistenceTests",
      "CatechistClassroomExcel.PermissionTests",
      "ChildExcelPermissionTests",
    ],
  },
  {
    project: "EYMManagement.Api.LessonScheduling.Tests",
    tests: ["LessonSchedulePersistenceTests"],
  },
];

let failed = false;
for (const { project, tests } of suites) {
  const result = spawnSync(
    "dotnet",
    [
      "test",
      `tests/${project}/${project}.csproj`,
      "--artifacts-path",
      ".artifacts",
      "--filter",
      tests.map((name) => `FullyQualifiedName~${name}`).join("|"),
    ],
    { cwd: root, stdio: "inherit" },
  );
  if (result.error) console.error(result.error.message);
  failed ||= result.status !== 0;
}

process.exitCode = failed ? 1 : 0;
