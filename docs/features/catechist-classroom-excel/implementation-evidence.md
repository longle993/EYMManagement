# Implementation evidence — Catechist and Classroom Excel

Status: PASS for the isolated Stage 7 implementation and focused test execution. Independent Hard Converge and shared promotion remain pending.

## Context and scope

The Codex Hard candidate is in the isolated catechist-classroom-excel worktree on branch codex/catechist-classroom-excel, with Git HEAD d17d2bea2b97c97ebeb03c07d05c10e688de2995. The coordinator is /root. The reused Test and Implementation author is /root/test_author. /root/application_impl supplied the import coordinator and planners. /root/persistence_impl supplied the SQL adapters, migration and receipt services. The coordinator supplied the export projections and API runbook. Independent Plan approval came from /root/plan_approver. The separate Checklist project chat was 01a29210-205d-7ef1-a1e9-d014f50d92a5. Independent exact Test approval and isolated-work authorization came from /root/predecessor_qa.

The file set equals all 61 authorized Tasks paths. It contains 47 production paths and 14 Test Lock paths, including two narrowly corrected test files that returned to Stage 6. The before-state has 20 existing files and 41 documented absences. All current hashes match the protected after-state and the snapshot draft. The application diff contains no path outside that authorized list. The separate test-command workflow maintenance is outside the application diff. The database change is a single additive SQL Server receipt migration. No Terraform or deployment resources changed.

## Gate and execution evidence

- Business approval candidate 7B08FC8DA99C38394DC508A1463915DFA6EAE0BBD4567F3BF723CD4230FE0137 and independent Plan candidate D81AC52E0F7E90E2E802E5249FDDF64B6D9ED5585B18CB30FB8E8ADE57015043 passed CheckApprovals.
- The original feature lock was replaced under the independent Stage 6 decision. The active replacement digest is 4CB94E3A0D3EEC4D94ABD886752D5BE5A5D9A032F744D5CC1D202474ADA3C2F0. CheckTestLock passed before the authoritative run and again while preparing this evidence. The original red evidence and prior approval remain preserved.
- The coordinator ran the exact locked command below against the isolated worktree. The output includes the snapshot marker captured before the run. Exit code 0, 43 passed, 0 failed, 0 skipped, 24 seconds. The API test project compiled and executed on .NET 10. The full API and predecessor test suites did not run.
- After execution, the 61-path snapshot was rebuilt through PreviewSnapshot and matched the recorded digest. Git diff whitespace checking passed for the authorized source and test changes with the Windows CR-at-EOL setting.

~~~powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
~~~

Workflow-Snapshot-SHA256: 0A771596A6F447BE557ADF441B75575F7D576C8ABFC29A052B2DED5EAEBC5FE5

## Criterion evidence

| Criteria | Verified through the focused run |
| --- | --- |
| AC-01, AC-03–04 and TC-01, TC-03 | TemplateTransportTests exercises both published import layouts per screen, the XLSX headings and typed content, template-revision evidence, mode allowlists including a restricted host-local publication, script-free rejected inputs, bounded declared and chunked uploads and shared admission release. ExportTests independently reads each screen's published export layouts. |
| AC-02 and TC-02 | PermissionTests checks exact screen and direction grants, bootstrap vocabulary and defaults, unauthorized and forbidden outcomes, and explicit revoke. ImportConcurrencyTests verifies a revocation between outer HTTP authorization and database confirmation. |
| AC-05–09, AC-12 and TC-03–05 | CatechistImportTests checks generated IDs, skipped and preserved rows, known-key overwrite, optional clear, missing and invalid person data, duplicate or unknown keys, no preview writes, and summary parity with detailed error locations. |
| AC-05–08, AC-10–12 and TC-04–06 | ClassroomImportTests checks year/code equality, missing references, collision rejection, generated IDs, overwrite restrictions and assignment preservation. ImportConcurrencyTests exercises long Unicode binary keys, the exact normalized slot, a 2,000-row bounded read and a committed change interleaving. |
| AC-13–14 and TC-06–07 | ImportConcurrencyTests and MigrationTests verify matching and mismatched preview inputs, actor and screen separation, current template revision and mode, expiry at the writer gate, dependency rechecks, rollback, receipt-first replay across hosts, bounded pruning with grace, unaffected Child receipts and additive schema upgrade. |
| AC-15 and TC-08 | ExportTests checks complete mapped layouts, stable order, workbook decoding, Catechist names-only defaults and explicit birth date format, Classroom year filtering and empty sheets, numeric-looking literal class codes, output capacity and quota failures, and stage and admission cleanup following response lease failure. |

Safety boundaries are kept in production rather than test fixtures. The feature uses the existing shared workbook workspace and plain XLSX validation. Route permissions bind to specific screen and direction. The confirm path rechecks grants and writes catalog changes with a single receipt in one SQL transaction. Tokens use the established Data Protection integration with distinct purposes. Export only projects published fields. The evidence contains synthetic test data and static error/route descriptions.

## Promotion gate

Isolated feature verification does not replace predecessor gates. Shared promotion still requires applicable successor owner decisions for jwt-identity, excel-import-export, academic-years-classrooms, children-and-catechists and identity-role-permissions. The five shared predecessor lock files were outside the application diff. The user authorized focused execution only, so this evidence does not claim those historical suites are green. An independent Converge review must verify this candidate before feature closure.

## Evidence fingerprints

| Artifact | SHA-256 |
| --- | --- |
| docs/features/catechist-classroom-excel/before-state.manifest.json | C43562D3DD13E2C673393B486B30BF0633360C47DFDCC6E3A703EE5E528E77DB |
| docs/features/catechist-classroom-excel/after-state-round-1.manifest.json | A9CF119B9289F4D34BE52D248C4F9A6B1DFE48D4EA41C78784E031725A6441D2 |
| docs/features/catechist-classroom-excel/closure-test-snapshot.md | 4B347E16AA417C4E5B61A7723246EA91F74ED41BEC9575E5088716DE685E7032 |
| docs/features/catechist-classroom-excel/implementation-test-output.log | 9E8E2974080EBDA2F846EC108DDA117E0FBD8B9059DA570B0794299D8E7850B1 |
| docs/features/catechist-classroom-excel/test-lock.json | DBBFFE39F4032A46EEE32390F0AD82C347123DFB746C5535ACCECC21A6054B2C |
| docs/features/catechist-classroom-excel/test-evidence-replacement.md | DA64FA81603F05C42D759C0E1FD0E437F960BCDAD635DAD44336DCB86A2CFD61 |
| docs/features/catechist-classroom-excel/test-qa-review-replacement.md | 4D64E1866724642FFBC6018EB37E94B9E0157859E4820D2A480E0F59EF576DB3 |
