Status: FAIL

# Hard Converge round 1 | Catechist and Classroom Excel

The exact isolated implementation fails TC-03. The frozen focused run passed all 43 cases. Two source findings remain open at Stage 7. Round 1 has no prior Converge findings.

## Independence and reviewed state

- Codex Hard reviewer, client-issued chat `01a29271-74c3-7f40-a16d-c6288d4e23ba`. Checklist `01a29210-205d-7ef1-a1e9-d014f50d92a5`. Coordinator and export-reader author `01a291f7-4bd0-7d42-8867-a2481cd9f257`. Other author contexts `/root/test_author`, `/root/application_impl`, and `/root/persistence_impl`. Independent Test QA `/root/predecessor_qa`.
- Applied the `thermo-nuclear-review` skill to the protected snapshot diff and traced changed call sites through the API, application and SQL provider. No current Graphify graph was available in the isolated checkout. Used direct source inspection.
- Checkout `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-worktree`, baseline HEAD `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. The Tasks scope, manifests and tested snapshot identify the same 61 paths. Verified all 20 baseline file hashes, all 41 baseline absences, and all 61 after-state hashes in both the protected copy and the live isolated checkout. The 12 additional tracked source/test status entries have an empty diff when ignoring CR at EOL.
- Frozen handoff SHA-256 `AE8711C392B7123E778BFD3319B86988454AF221F78295A4BA2CF441901C995D`. Verified all 22 declared input fingerprints.
- Snapshot review target. Before copy `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-review-snapshots/baseline`, [manifest](before-state.manifest.json) SHA-256 `C43562D3DD13E2C673393B486B30BF0633360C47DFDCC6E3A703EE5E528E77DB`. After copy `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-review-snapshots/round-1`, [manifest](after-state-round-1.manifest.json) SHA-256 `A9CF119B9289F4D34BE52D248C4F9A6B1DFE48D4EA41C78784E031725A6441D2`.

## Findings

### Correctness

- **CCE-R1-01 · Medium · Open · Stage 7 · TC-03, AC-03.** The Catechist and Classroom blank workbook routes generate a new in-memory XLSX and return it directly from [CatalogWorkbookImportEndpoints.cs:24](../../../src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs#L24). Both skip the shared workspace operation. The preview and confirm routes enter that operation through the shared transport, and the export route enters it before producing the workbook. The technical spec requires the two-operation limit across screens and directions. The blank route can still generate a workbook with both slots occupied, and the shared linked lifetime and ownership do not govern its work. The current focused admission test covers uploads only. Bring blank workbook generation under the shared workbook admission contract, or obtain an explicit contract decision if blanks are intended to be exempt.
- **CCE-R1-02 · Medium · Open · Stage 7 · TC-03, AC-03, AC-12.** [WorkbookSheetReader.cs:194](../../../src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetReader.cs#L194) can throw an arithmetic overflow while validating malformed worksheet coordinates before reaching the range check. Package preflight does not validate coordinate syntax. The reader does not map that exception to its invalid-package result, so the two new preview routes return a sanitized HTTP 500 instead of the required HTTP 422 report. This is an inherited parsing behavior now used by both new screens. Reject invalid coordinates within the existing bounds and preserve the invalid-workbook report contract.

The findings are based on static review. The reviewed error path returns fixed messages and a trace ID. No exposure red flag was identified in that path.

## Criterion evidence

The named test classes are in `tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/` and were included in the locked execution.

| Criterion | Candidate evidence | Result |
| --- | --- | --- |
| AC-01 | `TemplateTransportTests` round-trips both import publications per screen. `ExportTests` decodes both export publications. Startup uses fixed XML bundles and exposes no publishing routes. | Verified |
| AC-02 | `PermissionTests` checks all routes for exact grants, denied requests, and bootstrap behavior. `ImportConcurrencyTests` verifies the in-transaction recheck after revocation. | Verified |
| AC-03 | `TemplateTransportTests` verifies both blank layouts, populated round trips, and selected invalid-package and transport cases. | Open CCE-R1-01, CCE-R1-02 |
| AC-04 | `TemplateTransportTests` checks default and restricted publication modes. Import tests exercise both permitted modes. | Verified |
| AC-05 | `CatechistImportTests` and `ClassroomImportTests` verify generated IDs and populated writes. `WorkbookImportKeys` drops wholly blank rows. | Verified |
| AC-06 | `CatechistImportTests` checks invalid, duplicate and unknown IDs. Both planners use the shared key classifier with no fallback. | Verified |
| AC-07 | `CatechistImportTests` verifies an invalid non-key value in a skipped match, preserving that record while creating the valid sibling. The Classroom planner uses the same early skip. | Verified |
| AC-08 | `CatechistImportTests` exercises sparse updates and saint-name clearing. `ClassroomImportTests` exercises permitted updates and preserved immutable fields. | Verified |
| AC-09 | `CatechistImportTests` checks required names and missing, invalid or future dates. The planner uses the existing business date and no person-details lookup. | Verified |
| AC-10 | `ClassroomImportTests` checks required references, worksheet and persisted collisions, cross-year reuse and generated IDs. | Verified |
| AC-11 | `ClassroomImportTests` verifies mutable changes, invalid immutable assertions and assignment preservation. The planner validates explicit division changes before staging. | Verified |
| AC-12 | `CatechistImportTests` verifies summary parity, real cell locations and preview without writes. `TemplateTransportTests` covers invalid-workbook reports for selected cases. | Open CCE-R1-02 |
| AC-13 | `ImportConcurrencyTests` checks proof binding, expiry, normalized slots and concurrent relevant changes. `TemplateTransportTests` checks revision binding. Required target and explicit reference existence are also checked in source. | Verified |
| AC-14 | `ImportConcurrencyTests` checks two-host replay, rollback at commit and bounded expiry cleanup. `MigrationTests` verifies the additive receipt schema and existing records. The receipt and entity rows share one commit. | Verified |
| AC-15 | `ExportTests` checks both template sets, field projections, ordered full and filtered rows, empty output, literal codes, output capacity and lease-failure cleanup. | Verified |
| TC-01 | Bundle parser and resource wiring isolate the four publications and validate fields, layout, defaults and allowed modes. The template and export tests cover the shipped publications. | Verified |
| TC-02 | Per-direction endpoint metadata and the confirm grant recheck agree with the HTTP and revocation cases in the focused run. | Verified |
| TC-03 | Shared staged uploads, package preflight, report shaping, cache headers and lease ownership have source and focused evidence. Blank admission and malformed-coordinate reporting still fail the contract. | Open CCE-R1-01, CCE-R1-02 |
| TC-04 | Shared key classification precedes non-key interpretation. Both planners stage typed changes and preserve absent values. The import tests exercise both modes. | Verified |
| TC-05 | `ClassroomImportTests` and `ImportConcurrencyTests` cover normalization, references and immutable keys. `CatechistImportTests` covers person inputs. | Verified |
| TC-06 | Proof comparison, writer-gate expiry and replan digest match the focused mismatch, relevant-change and unrelated-change cases. | Verified |
| TC-07 | Receipt lookup follows the grant recheck and precedes mutable-state revalidation. The cross-host, rollback, expiry and migration cases support the transaction contract. | Verified |
| TC-08 | Export field selection, SQL ordering and filtering, and staged ownership agree with the workbook and output-failure assertions in `ExportTests`. | Verified |

## Approval, lock and execution evidence

- `CheckApprovals` passed. Business reviewed digest `7B08FC8DA99C38394DC508A1463915DFA6EAE0BBD4567F3BF723CD4230FE0137`. Independent Plan reviewed digest `D81AC52E0F7E90E2E802E5249FDDF64B6D9ED5585B18CB30FB8E8ADE57015043`.
- `CheckTestLock` passed. The active independent QA replacement digest is `4CB94E3A0D3EEC4D94ABD886752D5BE5A5D9A032F744D5CC1D202474ADA3C2F0`, recorded in [test-lock.json](test-lock.json), SHA-256 `DBBFFE39F4032A46EEE32390F0AD82C347123DFB746C5535ACCECC21A6054B2C`. Verified the QA decision and the matching exact command.
- Independent `PreviewSnapshot` against the [frozen test snapshot draft](closure-test-snapshot.md) returned the same digest as the authoritative run. The draft file SHA-256 is `4B347E16AA417C4E5B61A7723246EA91F74ED41BEC9575E5088716DE685E7032`. Its path and hash pairs match the protected after manifest.
- The [authoritative runner output](implementation-test-output.log), SHA-256 `9E8E2974080EBDA2F846EC108DDA117E0FBD8B9059DA570B0794299D8E7850B1`, records the exact command, snapshot, .NET 10 test execution, 43 passed, zero failed, zero skipped and exit 0. This review verified the captured run without repeating it.

~~~powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
~~~

Workflow-Snapshot-SHA256: 0A771596A6F447BE557ADF441B75575F7D576C8ABFC29A052B2DED5EAEBC5FE5

Hard closure is ineligible with these open findings. This verdict is for the isolated candidate. Shared promotion remains blocked by the separate predecessor gates. The captured execution covers the feature namespace only.

