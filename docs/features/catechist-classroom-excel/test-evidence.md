# Test evidence — Catechist and Classroom Excel

Hard Stage 6 candidate by `/root/test_author` in the isolated `codex/catechist-classroom-excel` worktree at `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-worktree`. The production baseline is Git `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. The approval candidate is pending independent QA. No production code or lock records were edited.

## Executed

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

Result was expected red, exit 1. The API test project compiled for .NET 10 and VSTest selected 42 cases. Failed 42, passed 0, skipped 0. The run used real isolated LocalDB databases through `CatalogApiFactory`. The six predecessor test files were compiled as part of the project and were outside the execution filter. No unfiltered API test command ran.

Expected baseline failure categories were missing new workbook routes (`404 route_not_found`, including a denial test observing 404 before route-level authorization), missing new grant pairs (25 workbook-capable vocabulary definitions overall versus 29 expected, or `404` on a new grant), and missing additive Catalog receipts migration (Child Excel remains the latest). HTTP tests that fail at the first absent route did not reach their subsequent workbook, SQL, commit, concurrency or content assertions. No green evidence exists for any new behavior.

## Candidate coverage and review response

| Cases | Intended protection |
| --- | --- |
| Permission and migration | AC-02 and AC-13–14, TC-02 and TC-07. Fresh startup vocabulary and bootstrap defaults, direction/screen separation, revoke, fresh/upgrade history, Child receipt preservation, exact new receipt schema and index. |
| Published templates and workbook transport | AC-01, AC-03–04 and AC-12, TC-01 and TC-03. Both blanks per screen, distinct heading layouts, matching populated layout, template revision and default mode, media/worksheet errors, repeated report option, unpublished template, admitted/delimited oversize transport over Kestrel, mixed Child/new admission and recovery, and a recognized mode rejected by a restricted deployment. |
| Catechist import | AC-04–09 and AC-12, TC-03–05. Mode effects, duplicate and unknown IDs, identical names, generated IDs, preview no writes, optional clear, preserved fields, reporting provenance and date rules. |
| Classroom import | AC-05–08, AC-10–11 and AC-14, TC-04–05. Exact code slot and year, leading zeroes, duplicates and missing references, valid sibling blocked, immutable code and preserved assignments. |
| Confirmation and provider concurrency | AC-13–14, TC-06–07. Actor/screen/bytes/mode bindings, exact code slot staleness including same-year long Unicode prefix collisions, case normalization and distinct year, 2,000-row bounded statement with long Unicode boundary values and committed interleaving, expiry wait, rechecked actual grant revoke, commit rollback and shared-key retry, same-ID template revision replacement, startup and first-confirm pruning with bounded progress, preserved Child receipt, and replay of a retained genuine create receipt without changes. |
| Export | AC-01 and AC-15, TC-08. Both formats for both screens, name-only default, mapped date/IDs, pre-1900 text and Excel date cell, full year selection, literal leading zeroes, filter errors, oversized cell capacity, staged output quota and response-lease failure cleanup. |

The revision responds to the independent QA return. The restricted-mode and replacement-revision cases supply synthetic published XML through a host-local, internal `CatalogImportDeploymentBundle` description in the authorized workbook implementation. The predecessor has no such seam. This binding uses the production startup validation and workbook contracts for the published test-host bundle and does not narrow either shipped template. A workbook-caption lookup populates fixture cells only. No production heading wording is treated as a business requirement. Workspace quota and final lease failure use the existing private workspace observation and result seam. The committed interleaving begins a real relational lookup, commits a separate catalog edit while its reader is held, counts lookup commands mentioning any relevant table, and proves the write became stale at confirmation. All downstream assertions are still unproven on the red baseline.

## Candidate paths

| Path | SHA-256 |
| --- | --- |
| tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs | E9F74459FD8F27D0F51FCF0EF5CF2BC06C117734E838C33C94FFB72BE8A355EA |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/CatechistImportTests.cs | 0E9F0BF37228222628A4E8BFB76496960D47DF64390DD16C9945C37CEF48BD12 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ClassroomImportTests.cs | 5778CC135E797E1F93EE7DF0270EAB95560C1F1FA1F63A0523F0DCABEFD27190 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ExportTests.cs | 754826F1ADD9AB73F9549E34B87E491DFFE7FC2CE6ADD5D06986588917A38E4A |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs | E5F455E802D267D4F7A6C8075F3CFA0DCC3CDEA546995B43385EF75F39C482A9 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/MigrationTests.cs | 384F3219EB6AF3D6D6C1B2778DF3007780828D2807B26888586E7A5CF493E606 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs | 6A2A49CCED5ADCBFE5DB71036832AB4404B135F66D3EE93CAD18677C27A85C1B |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs | E6B05704FB1B2ED9D73F8CA18930EA4778C208C16F4C4B352B19ED34D97C3C2F |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/WorkbookFixture.cs | E64AFF6A193D086A3E646CEBA88A993AE8F139AAABF4B4541572AB10EB7D08D3 |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelMigrationTests.cs | 75B84BE217E22F3118E03044A9E6FAF12C4E8F50CAB53B05DE15C576F365AF81 |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs | 74B584D295841B095FCD38D5AE4A93482B0A83B836117B9575C0CA82CA0642CC |
| tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs | C466FB2924B34D48F76A44ACCA7978DB9400C37158E2C5E0C4077EDA8E6A3FF7 |
| tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs | 9CD985C404811E346E7003172CB7B2EFB46F86B1BAC88253E4486FD7CD6E2D19 |
| tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs | 894414DE893F7BB650CE19F4BFDE013B8267EB9F375B4F10A946409C7B3B13C8 |

The exact runner output is available locally under the isolated checkout at .artifacts/catechist-classroom-excel-test-red.log (SHA-256 2F1D1BCF1D61C9E09E059B5DDB6AF79E4851812DAB38596E59A41B5B0724AC0B).
