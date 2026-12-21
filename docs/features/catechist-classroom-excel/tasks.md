# Tasks — Catechist and Classroom Excel Import and Export

[Approved business specification](spec.business.en.md) · [Approved technical specification](spec.technical.en.md) · [Approved plan](plan.en.md) · [Impact analysis](analysis.md)

Hard Tasks, Codex profile. Plan author context `/root/plan_author` reused for technical sequencing. `CheckApprovals` passed for English Plan digest `D81AC52E0F7E90E2E802E5249FDDF64B6D9ED5585B18CB30FB8E8ADE57015043`. Baseline revision is `d17d2bea2b97c97ebeb03c07d05c10e688de2995`, and `git diff --quiet HEAD -- src tests` exited 0. Analysis SHA-256 is `D659B0CD51B2F3E57B4888C7DE762FF0DCACDD8E6B2F26A7A60FFCC472281C13`. No application tests ran. Feature-specific command support is an independently verified workflow change recorded in [routing.md](routing.md), outside the application scope below.

## Sequence and observable exits

Every unit uses the current approved baseline and stops at its focused verification point. The author writes the approved tests during Hard Test and records expected failures before application changes. After QA approves the exact new feature lock and applicable predecessor protection is resolved, the same eligible Senior Dev context implements one slice and verifies its red-to-green cases before building on it. The complete feature-only command is the authoritative Test and Implement run. A narrower unit run, if used, is supplemental and uses the same new-feature test namespace.

In the table, `Api`, `Application`, and `Infrastructure` refer to the corresponding `src/EYMManagement.*` project. Named test classes are located under `tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel` unless described as existing predecessor files.

| Unit | Depends on | Work and owned boundaries | Criteria | Local exit evidence |
| --- | --- | --- | --- | --- |
| T1. Make workbook permission definitions available | Passing Checklist, applicable QA authorization to touch protected paths, and approved Test baseline before production work | Add four definitions in `Application/Access/CatalogPermissionKeys.cs` outside bootstrap grants. Extend `AccessMigrationTests.cs` and `Children/Import/ChildExcelPermissionTests.cs` for the verified vocabulary deltas. Use `PermissionTests` and `WorkbookFixture` for new-feature startup and matrix evidence. Keep route-specific assertions in the units where individual routes land. | AC-02 / TC-02 | Fresh and seeded startup expose all six Excel pairs and 29 total pairs, retain 23 bootstrap grants and prior account/grant state, and reject pairs for unsupported functions. Prove the four new pairs can be granted/revoked. |
| T2. Publish catalogs and serve blank workbooks | T1 | Add fixed template mappings, schema validation and embedded bundles. Share selected worksheet parsing, visible blank layout, and typed-date handling through workbook components. Keep the old Children reader interface and descriptor, the reflected `ChildImportPackagePreflight` entry point, existing workbook probes, and existing `WorkbookWorkspace` singleton. Adapt Children reader/blank/date call sites as needed. Wire import list and blank operations under both screen routes via `Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs` and existing endpoint registration. Extend startup bundle validation and no-store path policy. | AC-01–04, AC-12 / TC-01–03 | `TemplateTransportTests` observes the two import lists, independent XLSX blank inspection and exact access checks. Both new screen templates have separate directions and meaningful layouts. Existing Child blank behavior acts as a control inside the new shared-mechanics scenario, with no standalone Child-suite run. |
| T3. Add new-screen receipt persistence | T2 | Add one additive EF migration `20261220000000_AddCatalogExcelImportReceipts`, designer, snapshot, receipt mapping and `CatalogImportReceiptStore`. Enable bounded new receipt cleanup from the existing startup seam. Update only the analyzed old latest-history assertions in `AccessMigrationTests.cs`, `ChildrenAndCatechistsPersistenceTests.cs`, `PersistenceTests.cs`, `SqlServerConfigurationTests.cs`, and `Children/Import/ChildExcelMigrationTests.cs`. `MigrationTests` owns the explicit new migration identifier for latest-history comparisons and tests fresh and upgraded paths. | AC-13–14 / TC-06–07 | Create/upgrade an isolated LocalDB fixture through the real host. Verify exact migration order, receipt expiry/index/unique key, preservation of prior schema, actors/grants and synthetic rows. Inspect historical Child receipt schema in the new additive migration case. |
| T4. Preview and confirm Catechist uploads | T2, T3 | Add typed screen-bound import coordinator and contracts, worksheet key classification, Catechist planner and SQL adapter, and screen-purpose Data Protection protector. Wire review and confirm for Catechists with current-grant recheck, receipt-before-stale ordering, one atomic save and safe rollback. Share raw request staging with the existing API path without changing its lease result-probe contract. | AC-02–09, AC-12–14 / TC-02–07 | `CatechistImportTests`, `PermissionTests`, `TemplateTransportTests`, and the Catechist cases in `ImportConcurrencyTests` cover workbook modes, skip/overwrite/clear, dates and IDs, transport limits, proof bindings, cross-host replay, expiry while waiting, grant revocation and rollback. SQL and HTTP state prove preview has no writes and confirms save once. |
| T5. Preview and confirm Classroom uploads | T4 | Add Classroom policy and adapter to the same coordinator. Use the existing binary key conversion for normalized code slots, one fixed bounded read-committed snapshot statement for preview facts, gate-serialized confirm rechecks and locks, immutable year/code, and existing reference guards. | AC-02–08, AC-10–14 / TC-02–07 | `ClassroomImportTests`, `PermissionTests`, `TemplateTransportTests`, and Classroom `ImportConcurrencyTests` verify key matching, reference and slot changes, skip semantics, unrelated edits and assignments, maximum mixed rows without cross products, a real one-statement preview and deterministic interleaving. |
| T6. Stream two complete exports | T2, T5 for cross-screen and cross-direction end-to-end checks | Add approved export catalogs, screen-specific filtered SQL readers, shared XLSX serialization/staging and the four export routes under `Api/Catalog/Workbook/CatalogWorkbookExportEndpoints.cs`. Extend the existing result helper path while keeping Children routing and ownership stable. Document shipped templates, exact grants, rollout and rollback in the English API runbook. | AC-01–02, AC-15 / TC-01–02, TC-08 | `ExportTests` and `PermissionTests` verify both layouts and deterministic order per screen, field-limited projection (including absent DOB by default), full and headings-only results, year-filter invalid/empty/repeated/unknown cases, grant isolation, literal data, quota failure and cleanup. |
| T7. Verify the authorized candidate for handoff | T1–T6 | Run the saved focused command and lock integrity checks. Compare the final application candidate against the Tasks before-state and prepare the independent Converge handoff. | AC-01–15 / TC-01–08 | Record exact command, nonzero discovered/executed focused tests, exit code, criterion coverage and tested state. Verify all relevant approvals/successor locks and the actual candidate paths. |

T2's initial workbook components are verified through list and blank responses, then T4/T5 exercise preview on both published layouts. New export XML can be embedded in T2 and receives feature HTTP coverage with its readers and routes in T6. Test-driven separation keeps the test candidate executable against the baseline through public HTTP and test-package generation without requiring new unimplemented production types to compile.

## Test execution and protection

Run only the following configured feature scope for the new lock and closure. Place each new test class in namespace `EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel` so its fully qualified name matches the configured filter. Preserve the existing acceptance project's tests and resources. Generate synthetic workbooks in code and use the existing isolated fixture database, real grant API, SQL interceptors and stage probes.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

The six predecessor files are in scope for narrow expectation updates described in the analysis. They continue to compile within the existing acceptance project, and their existing classes are outside the requested execution filter. New focused cases independently cover changed vocabulary and current migration behavior. A predecessor gate owner can require different evidence for a successor lock. If it cannot be produced under the user's execution scope, keep the affected edit and dependent gate blocked. Do not broaden the run.

Before protected acceptance additions or edits, resolve scope and required successor approvals with the owning QA/Test contexts for `jwt-identity` and `excel-import-export`. Both currently pass and include recursive test-root membership. Confirm applicability of `academic-years-classrooms`, `children-and-catechists`, and `identity-role-permissions`, whose current locks already report mismatched scope/content. Preserve history and record owner, exact candidate, reason and evidence for each applicable successor. A passing Checklist for this feature, its command override and its own test lock confer no predecessor approval. A frozen candidate requiring any owner authorization is handled using that owner-approved coordination; keep current protected files and records intact pending the applicable gate decision.

Before Checklist, the coordinator captures original SHA-256 for each existing path and explicit absence for each addition, establishes a restorable baseline, and includes this Tasks digest and actual context references in the independent handoff. Workflow maintenance, feature coordination files, and unrelated edits are excluded from the application diff. Any required path outside the list returns to Tasks with a fresh baseline and affected approvals before editing it.

## Authorized application paths

The migration ID is fixed for this feature's migration, designer, updated model snapshot and tests. Child receipts, Data Protection purposes, package preflight type, legacy migration files, ordinary Catalog handlers and the root workflow configuration are outside this application path list. The scope includes read-only references in prose only to establish dependencies.

```json workflow-scope
[
  "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Children/Import/ImportEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookExportEndpoints.cs",
  "src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs",
  "src/EYMManagement.Api/Program.cs",
  "src/EYMManagement.Api/README.md",
  "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
  "src/EYMManagement.Application/Catalog/Catechists/Import/CatechistWorkbookImportPlanner.cs",
  "src/EYMManagement.Application/Catalog/Children/Import/ChildImportPlanner.cs",
  "src/EYMManagement.Application/Catalog/Classrooms/Import/ClassroomWorkbookImportPlanner.cs",
  "src/EYMManagement.Application/Catalog/Workbook/Export/WorkbookExportContracts.cs",
  "src/EYMManagement.Application/Catalog/Workbook/Import/CatalogWorkbookImport.cs",
  "src/EYMManagement.Application/Catalog/Workbook/Import/WorkbookCellDates.cs",
  "src/EYMManagement.Application/Catalog/Workbook/Import/WorkbookImportContracts.cs",
  "src/EYMManagement.Application/Catalog/Workbook/Import/WorkbookImportKeys.cs",
  "src/EYMManagement.Application/Catalog/Workbook/WorkbookTemplates.cs",
  "src/EYMManagement.Application/DependencyInjection.cs",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Export/CatechistWorkbookExportReader.cs",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Export/Templates/export-template-v1.xsd",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Export/Templates/names.xml",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Export/Templates/roster.xml",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Import/CatechistWorkbookImportStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Import/Templates/basic.xml",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Import/Templates/import-template-v1.xsd",
  "src/EYMManagement.Infrastructure/Catalog/Catechists/Import/Templates/roster.xml",
  "src/EYMManagement.Infrastructure/Catalog/Children/Export/ChildExportWorkbookWriter.cs",
  "src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportBlankWriter.cs",
  "src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportWorkbookReader.cs",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/ClassroomWorkbookExportReader.cs",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/Templates/directory.xml",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/Templates/export-template-v1.xsd",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/Templates/roster.xml",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/ClassroomWorkbookImportStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/Templates/basic.xml",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/Templates/import-template-v1.xsd",
  "src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/Templates/roster.xml",
  "src/EYMManagement.Infrastructure/Catalog/Workbook/Import/CatalogImportPreviewProtector.cs",
  "src/EYMManagement.Infrastructure/Catalog/Workbook/Import/CatalogImportReceiptStore.cs",
  "src/EYMManagement.Infrastructure/Catalog/Workbook/PublishedWorkbookTemplates.cs",
  "src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetReader.cs",
  "src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetWriter.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj",
  "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261220000000_AddCatalogExcelImportReceipts.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261220000000_AddCatalogExcelImportReceipts.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/CatechistImportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ClassroomImportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ExportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/MigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/WorkbookFixture.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelMigrationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs"
]
```
