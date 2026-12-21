# Implementation plan — Catechist and Classroom Excel Import and Export

[Approved business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Business approval](approval-business.json)

Hard Plan under the Codex profile. Business approval digest `7B08FC8DA99C38394DC508A1463915DFA6EAE0BBD4567F3BF723CD4230FE0137` passed `CheckBusiness`. The application source baseline is `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. The independent Tech Lead reviews the exact English pair. Analyze and Tasks establish impact and the authorized file list after Plan approval. The test command blocker under [Test scope and gate dependency](#test-scope-and-gate-dependency) must be resolved before Checklist can pass or tests can change.

## Entry points and existing boundaries

The new endpoints mirror `/api/catalog/children` under `/api/catalog/catechists` and `/api/catalog/classrooms`. A caller selects a template, downloads a blank XLSX, and sends its filled workbook to preview with `report=detailed`. The client then sends the same bytes to confirm with the returned effective mode and `X-Import-Preview`. A Classroom export caller can request `.../export/templates/directory/workbook?academicYearId=<id>` or omit the filter. Authorization uses the route's exact grant. Raw streams and headers live in API. Workbook interpretation, persistence, and Data Protection stay behind typed Application ports.

Graphify query `graphify query 'ChildImportStore ChildExportReader' --depth 1 --budget 650` returned the relevant store and reader nodes. Direct source verified the links below. The code in the indexed area is unchanged since `111b630`; later commits cover workflow, context, or the API runbook.

| Existing boundary | Source verified | Constraint for this plan |
| --- | --- | --- |
| Endpoint authorization, request staging and result ownership | `Api/Catalog/CatalogEndpoints.cs`, `Api/Catalog/Children/{Import,Export}/*Endpoints.cs`, `Api/Program.cs`, `Api/Security/CatalogPermissionHandler.cs` | Keep Child request semantics, OpenAPI and ownership probes. New routes get static metadata and early authorization. Extend no-store handling to both groups including denied results. |
| XML, XLSX, streaming SQL export | `Infrastructure/Catalog/Children/Workbook/*`, `Children/Import/ChildImportWorkbookReader.cs`, `ChildImportPackagePreflight.cs`, `ChildImportBlankWriter.cs`, `Children/Export/ChildExportReader.cs` and `ChildExportWorkbookWriter.cs` | Share the existing admission/staging and extract field-neutral codec internals with parity at their existing Children call sites. Use fixed mappings and ordered projections. |
| Permission vocabulary and current grants | `Application/Access/CatalogPermissionKeys.cs`, `Infrastructure/Access/{AccessBootstrap,AccessPolicyReader,AccessRoleStore}.cs` | Add four pairs only. `AccessRoleStore` and other participating access changes use the catalog writer gate. The recheck and receipt/mutations share one transaction. |
| Write consistency and persistence | `Infrastructure/Persistence/{CatalogDbContext,CatalogModel,SqlServerUnitOfWork,CatalogRepository,CatalogKeyEncoding}.cs`, initial SQL Server migration and `Children/Import/ChildImportStore.cs` | `READ_COMMITTED_SNAPSHOT` is enforced at startup. The unit of work takes one database writer gate. The Classroom trigger compares binary normalized codes and holds locks. Existing year/division foreign keys and persistence audit remain active. Keep existing constraints, triggers, `OUTPUT` behavior and Child receipts. |
| Business values and ordinary reads | `Application/Catalog/Classrooms/{CreateClassroom,UpdateClassroom,ListClassrooms}.cs`, `Application/Catalog/Catechists/{CreateCatechist,UpdateCatechist,ListCatechists}.cs`, `Application/Catalog/PersonValidationRules.cs`, `Domain/Catalog/{Classrooms,Catechists}/` | Preserve DTOs, existing CRUD startup/migration behavior, list filtering and ordering. Match by ID, retain domain updates and Vietnam business date, compare class codes with current normalization. |

## Design synthesis

The Architect skill compared two read-only sketches in fresh contexts. Approach A kept orchestration per screen and reused XLSX mechanics. Approach B shared the identical import protocol and used two typed planners and persistence adapters. The blind judge ranked B 93/100 and A 90/100 across compatibility/deployment, transaction correctness, grant/data isolation, module boundaries and verification. Choose B with Children kept on its current protocol, receipts, token purposes and field contract. A contributed the initial format/transport regression slice, deterministic streaming projection, and explicit expiry-while-waiting and cross-host retry coverage.

A format-only shared layer would repeat authorization rechecks, preview binding, transaction ordering and receipt handling in the two new screens. A shared coordinator hides these invariants behind preview and confirm calls. Its adapters retain business-specific decisions so the common protocol never models a Classroom code slot or Catechist birth date. A coherent preview read in one SQL statement under RCSI avoids taking the writer gate for read-only work. A multi-statement RCSI read could combine facts from separate database snapshots. Use disjoint typed sets in one statement, with parameterized exact code-slot matching in the existing binary key representation. SQL acceptance must prove that the actual provider emits one query for preview facts, that independent sets do not multiply, and that a busy writer does not turn preview into a catalog write or lock wait for the gate.

### Type and module sketch

```csharp
// Application entry point, bound to one screen when the endpoint is mapped.
interface ICatalogWorkbookImport<TScreen>
{
    Task<PreviewReport> PreviewAsync(PreviewSelection selection, StagedWorkbook input, CancellationToken ct);
    Task<ImportOutcome> ConfirmAsync(ConfirmSelection selection, StagedWorkbook input, CancellationToken ct);
}

// Internal screen planning boundary, using closed field types and validated workbook coordinates.
interface IWorkbookImportPlanner<TField, TSnapshot, TCreate, TPatch>
{
    ImportPlan<TCreate, TPatch> Plan(KeyedWorkbook<TField> workbook, TSnapshot snapshot, ImportMode mode);
}
```

`StagedWorkbook` holds a borrowed read-only stream and its digest. Selection records hold the parsed options and template ID. The shared coordinator uses a fixed screen identity and grant and owns preview issuance and confirm retry/stale ordering. The two typed planners share key classification and XLSX cell primitives and produce typed creates/patches, errors and relevant dependency facts. Use separate bounded SQL snapshot and scoped staging ports to keep EF tracking, locking and providers out of Application. The receipt port provides find, stage and bounded cleanup for the two new screens. The workbook writer consumes a typed layout and selected literal/date cells. Export queries stay screen-specific and stream SQL projections. Carry actual typed fields through adapters; do not use runtime property paths, a universal field collection, dynamic query fragments, or a new transport framework.

## Ordered implementation units

| Order | Unit and proposed boundary | Criteria | Verification intent |
| --- | --- | --- | --- |
| 1 | Add the feature permission pairs and wire route metadata and startup validation. Extend no-store scope. `Application/Access/`, `Api/Catalog/`, `Api/Program.cs`. | AC-01–04, TC-01–03 | Fresh and seeded definitions include 29 valid pairs, including six workbook pairs. Default grants stay 23. Exercise each new route's exact grant, denial response, and use grant/revoke. |
| 2 | Extract field-neutral preflight, safe selected-sheet decoding, exact date conversion, blank layout and export writers, using the same `WorkbookWorkspace`. Preserve call contracts and the Children import/export compatibility facades. Publish validated XML bundles and fixed schema/mappings in `Infrastructure/Catalog/{Catechists,Classrooms}/{Import,Export}/Templates` and register resources/services. | AC-01, AC-03–04, AC-12, AC-15, TC-01, TC-03, TC-08 | Inspect independent XLSX output and input round trips. Assert legacy shared behavior at the touched boundary with focused parity evidence, fixed resource limits, worksheet/date behavior, and owner cleanup. |
| 3 | Add the shared import coordinator and the Catechist planner, plus bounded preview lookup, tracked persistence and an additive receipt migration. Wire one end-to-end Catechist import through the API before adding Classroom. | AC-04–09, AC-12–14, TC-03–07 | Verify generated IDs, exact IDs and date handling, preserve/clear, proof fingerprint inputs, rollback and receipt-first replay, including grant loss while awaiting the write gate. |
| 4 | Add the Classroom planner and SQL adapter for target rows, references and exact normalized slots. Extend preload/approval evidence with a deterministic interleaving, locking, relevant facts and batch bounds. | AC-05–08, AC-10–14, TC-04–07 | Verify `CatalogText.Key` plus binary encoding in SQL, independent and conflicting years, missing refs, immutability/assignments, non-combinatorial 2,000-row preview and concurrent relevant/unrelated writes. |
| 5 | Add the two ordered streaming exports with projection narrowed to mappings. Expose `academicYearId` only on Classroom workbook. Update the English API runbook with template examples, ID-capable layouts, operational requirements and rollout. | AC-01–02, AC-15, TC-01–02, TC-08 | Independently inspect workbook XML and rows, unknown and malformed year handling including repeated parameters, privacy of default names and selected projection, and safe failure before success headers. |

`Api/`, `Application/`, `Domain/` and `Infrastructure/` above are the corresponding `src/EYMManagement.*` project paths. Schema work is one additive receipt migration plus matching designer/model snapshot. No Domain changes are assumed. Stage 3 should confirm potential call sites and Stage 4 should freeze the authorized paths before Checklist. Coordinate any departure from these boundaries through the gate owners.

## Test scope and gate dependency

The user directed execution of only tests for the newly added feature. The target feature run uses the existing LocalDB acceptance project and a namespace dedicated to the new cases. The intended command, subject to the QA-approved exact selection, is:

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

Put new feature test classes under `Acceptance/CatechistClassroomExcel` and assert a nonzero discovered/executed test count in evidence. Keep tests isolated to fixture databases, synthetic workbooks and temporary storage. Reuse existing fixture infrastructure. Put the new-route contract, touched-mechanics parity, real permission changes and fresh/seeded vocabulary checks in these focused cases. Adapt legacy assertions made obsolete by the new grant vocabulary narrowly, under their applicable QA replacement approval. `ChildExcelPermissionTests` currently expects 25 total pairs, two Excel pairs and rejection of Catechist Excel grants, and `AccessMigrationTests` expects 25 total pairs. The new definitions change those expectations to 29 total pairs, six Excel pairs and Catechist/Classroom grant availability. Keep 23 default grants and retain denial, startup reconciliation, migration and Children compatibility assertions. Do not run a broad suite or use its existing evidence as proof of a new test run.

Record red/green evidence and its actual filtered command, exit results, pass/fail counts, source fingerprint and criterion coverage. Include exact malformed option/ID cases, full and empty workbook output, actual SQL rollback and cross-host concurrent retry, expiry after gate wait, new class-code conflict and unrelated changes. Use the existing isolated `CatalogApiFactory` LocalDB prerequisites. The toolchain is present at the baseline (`dotnet --version` reported 10.0.405 and `SqlLocalDB info MSSQLLocalDB` reported 17.0.4025.3). Plan inspected tool and lock integrity only and executed no feature or regression tests.

**Blocking prerequisite.** `Verify-Workflow.ps1` reads `testCommand` and `testPaths` only from root `workflow.project.json`. `PreviewTests`, `LockTests` and `CheckTestLock` use that input, while `CheckClosure` compares the evidence command to the configured literal. The current command runs the whole acceptance project without a filter, and the verifier has no per-feature override. A local filter would not match the lock or closure. Changing the global command would also invalidate historical locks. Do not change the global configuration, swap it temporarily, run the broad command or claim the filtered mode has passed a gate. The coordinator must resolve this conflict before Checklist can pass. A separately authorized and independently reviewed workflow-maintenance change can add a scoped exact command for this feature while preserving current global behavior and historical lock validation. Scope changes require their owners' approvals and are outside this application plan.

Baseline `CheckTestLock` passed for `jwt-identity` and `excel-import-export`. Both cover the recursive acceptance root. `academic-years-classrooms`, `children-and-catechists` and `identity-role-permissions` already report a test scope/content mismatch at the source baseline. Record applicability and consult the owning QA contexts before touching any impacted tests, including shared-root additions. Preserve old records and require genuine successor approvals under the applicable gates. A feature-specific command alone does not release existing protection of the acceptance root.

## Deployment and rollback

Keep the current coordinated cutover convention. Back up the database, drain old API instances and start one upgraded host against the current schema. Apply the new additive receipt migration and reconcile definitions before starting other new hosts. Verify existing catalog and Children routes plus template lists for the new screens through approved smoke coverage, then explicitly assign the new grants with the existing Access API. Use one compatible protocol and bundle, shared deployment Data Protection keys, synchronized clocks and independent workbook roots per instance. Existing Children tokens use their unchanged path and policy. When restoring a database, follow the established preview-proof expiry/key isolation procedure.

On binary rollback, stop serving the new routes and leave the additive receipt table, existing data and reconciled vocabulary in place. Prior binaries do not recognize the four new pairs for grant changes. Return to the upgraded binary to manage these pairs, and wait for outstanding new previews to expire before a replacement that changes their interpretation. Schema drop and data rollback are separate operator decisions.
