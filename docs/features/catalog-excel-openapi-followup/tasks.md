# Tasks — Catalog Excel OpenAPI follow-up

[Approved plan](plan.en.md) · [Impact analysis](analysis.md) · [Expanded before-state manifest](before-state-capacity-scope.manifest.json)

Hard Tasks in the isolated Codex checkout. The revised capacity-scope Plan digest is `E3FFAF308BDB0F4A1069C1EF8F4C74D169A19A7F67B89C7435FF82A16FF4F66E`; obtain independent approval before the refreshed Checklist. The four-path expanded baseline at HEAD d17d2bea2b97c97ebeb03c07d05c10e688de2995 has SHA-256 `0085357628103A2FDFFDB8CA18DA9C7418354204567480B2732F51DF2E5B12FE`. The prior three-path original and reviewed artifacts remain preserved.

| Order | Depends on | Authorized work | Criteria and evidence |
| --- | --- | --- | --- |
| T1. Freeze and review | Approved business and Plan, Analyze and exact baseline | Send original and follow-up references, planned test names and exact runner commands to an independent fresh Hard Checklist chat. Request protected-file authorization for isolated candidate preparation from applicable owners. | AC-01–04. Passing Checklist and actual context identity before protected edits. No broad execution or shared writes. |
| T2. Verify what failed and author corrections | T1 | Record the existing Children fact's path-set failure against the before-state if reproduced. In the first test file narrow only the workbook path predicate to Children. In the second test file add the fact specified in Plan. Keep existing test names and assertions beyond that narrow predicate. | AC-01–03. Exact six paths, methods, statuses/media for Children, plus the exact new groups and Classroom-only year metadata. This unit keeps the capacity fixture separate. |
| T3. Bind exact runner commands | T1 | Add three exact `testCommandsByFeature` entries in `workflow.project.json`. Preserve existing default, original feature entry, test paths and exclusions. Capture the exact isolated candidate. | AC-03–04. Test command values match the approved Plan. The two predecessor overrides remain candidates until owner approval, with no publication or shared promotion. |
| T3a. Decouple the capacity test from elapsed time | Independently approved revised Plan, fresh Checklist PASS and applicable owner preparation authorization | In only the row-capacity theory in `ChildExportHttpTests.cs`, reuse the existing `UploadClock` via one derived-host service registration. Observe an armed workbook timer and ensure it was disposed before any recovery request. Do not trigger expiry. | AC-03. Execute both exact capacity cases. Keep valid attachment and physical last-row count, 422 `export_capacity_exceeded`, no rejected attachment, cleanup and successful recovery. Preserve the test that explicitly expires the deadline. |
| T4. Run and record focused evidence | T2, T3, T3a | Run the follow-up lock command, original-feature command and exact two predecessor candidates independently against the frozen follow-up state. Record discovered/executed counts, exits, criterion coverage, fingerprints and safe failure details. | AC-01–04. Follow-up run executes two facts. Predecessor and original runners preserve their scopes. Preserve the 422 expectation and capture problem code and elapsed time if the intermittent 503 recurs. |
| T5. Reconcile independent QA and review | T4 | Coordinator obtains and records the follow-up Test Lock, both owning predecessor successor decisions with archived previous records, and applicable original feature QA disposition. Verify locks and exact focused results. Prepare a new independent Converge for the follow-up only. | AC-04. Independent approvals cite matching command and state. Original reviewed snapshot remains preserved. Promotion depends on applicable verified owner decisions and closed follow-up review. |

The shared acceptance root means the test edits affect membership or fingerprints kept by multiple owners even when their run filters are separate. On this baseline the original feature lock passed, and the two predecessor locks reported existing scope/content mismatch in the isolate. An isolated candidate may proceed only under the approved preparation and fresh Checklist gates. No shared adoption of the new test/configuration artifacts is authorized before the applicable owners approve and the coordinator verifies the resulting candidate.

## Exact commands

The existing Child-only fact can be run before edits for red evidence, under the approved predecessor execution scope:

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media'
```

Run the candidate commands separately. The original feature's configured command is retained as mandatory verification.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'
```

The fresh Checklist handoff must pin both the expanded original baseline and the current comparison target. The original three-path snapshots and prior gate evidence stay archived. The expanded round-one copy reflects the actual reviewed state. The expanded round-two copy reflects the latest prepared state before the fixture edit. Keep those identities distinct. Obtain current successor decisions from the separate original-feature, JWT, and Excel QA owners, and lock the follow-up with its eligible independent QA. Run the same four authoritative commands. The following additional method filter verifies the two capacity cases before repeating the exact Excel predecessor command:

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.Names_export_respects_the_last_Excel_row_and_recovers_after_capacity_rejection'
```

## Authorized paths

```json workflow-scope
[
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs",
  "workflow.project.json",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs"
]
```
