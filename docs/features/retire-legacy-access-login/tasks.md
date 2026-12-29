# Tasks for retiring legacy Access login

| ID | Depends on | Work and verification |
|---|---|---|
| T1 | Approved Plan and passing Checklist | Freeze the authorized baseline. Assert former route returns 404, runtime OpenAPI omits old login, a preserved standalone row is rejected, disabled renewal issues no credential, and renewable paths keep their behavior. Record red evidence from actual old behavior, including the specific failing assertion. |
| T2 | T1 | Migrate shared test authorization, ordinary direct callers, real Kestrel workbook authorization, OpenAPI tests, and historical seeds. Retain distinct assertions for each protected behavior. Obtain independent QA review for the new tests and overlapping active locks. |
| T3 | T2 and verified QA lock | Remove obsolete production login and store flow and update the runbook. Run the exact locked command and the supplementary suites in the plan. Verify all access and persistence criteria. |
| T4 | T3 | Migrate the CI contract job, remove the legacy operation through a live export, regenerate typed client files, and run the live and deterministic generation checks, API smoke test, current frontend transport suites and TypeScript check. Verify the attendance contract refresh separately and send the exact tested candidate to independent Converge. |

## Authorized implementation and test paths

```json workflow-scope
[
  "workflow.project.json",
  ".github/workflows/frontend-foundation.yml",
  ".agents/skills/csharp-api-template/references/eymmanagement.md",
  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
  "src/EYMManagement.Api/Security/AccessAuthorization.cs",
  "src/EYMManagement.Api/Security/SessionTokenIssuer.cs",
  "src/EYMManagement.Api/README.md",
  "src/EYMManagement.Application/Access/AccessContracts.cs",
  "src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookFixture.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/WorkbookFixture.cs",
  "tests/EYMManagement.Api.SessionLifecycle.Tests/SessionLifecycleFixture.cs",
  "tests/EYMManagement.Api.SessionLifecycle.Tests/SessionLifecycleHttpTests.cs",
  "tests/EYMManagement.Api.SessionLifecycle.Tests/SessionLifecycleMigrationTests.cs",
  "tests/EYMManagement.Api.SessionReplacement.Tests/SessionReplacementHttpTests.cs",
  "tests/EYMManagement.Api.Cutover.Tests/CutoverFixture.cs",
  "tests/EYMManagement.Api.Cutover.Tests/CutoverSessionTests.cs",
  "src/EYMManagement.Web/openapi/v1.json",
  "src/EYMManagement.Web/src/services/generated/access/access.ts",
  "src/EYMManagement.Web/src/services/generated/models/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/postApiAccessLogin200.ts",
  "src/EYMManagement.Web/tests-cutover/access-session.test.ts",
  "src/EYMManagement.Web/src/services/generated/catechist-attendance/catechist-attendance.ts",
  "src/EYMManagement.Web/src/services/generated/index.ts",
  "src/EYMManagement.Web/src/services/generated/models/catechistAttendanceCreateBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/catechistAttendanceDto.ts",
  "src/EYMManagement.Web/src/services/generated/models/catechistAttendanceUpdateBody.ts",
  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogCatechistAttendanceByMonthParams.ts",
  "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfCatechistAttendanceDto.ts"
]
```

Keep historical migrations, persistence model, fixture dependencies and all other frontend paths outside this change. The coordinator captures each listed path in the pre-test manifest. Changes to this scope require an updated analysis and plan decision before editing the newly included paths.

An isolated Development export and canonical Orval generation confirmed that baseline drift is limited to the attendance operations and their generated files. The manifest includes these paths and records absence for new files.
