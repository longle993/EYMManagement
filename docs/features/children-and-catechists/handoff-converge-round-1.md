# Converge handoff — Children and catechists

**Stage 8** · **Round 1** · **Role** `reviewer` · **Profile** `spec-driven-workflow-mixed` · **Output** `docs/features/children-and-catechists/converge-report.md`

Checkout `D:/LongLe/Code/EYMManagement` at Git baseline `f19b34d2f78e91a850139d29157770e8a71e81cd`. Review the exact 45-path tested state. `before-state.manifest.json` identifies every authorized path, original hash, and explicit absence. `after-state.manifest.json` identifies all present resulting hashes. No other paths are in the feature review.

The local protected comparison root is `.artifacts/workflow-evidence/children-and-catechists/converge-round-1/`. `before/` contains the 13 originally present files with original verified bytes. The other 32 paths are absent from that snapshot. `after/` holds all 45 exact tested files, including untracked additions. `feature.patch` is the scoped UTF-8 text comparison of those two snapshots, normalized only for line endings. `baseline-reconstruction.md` identifies the two mixed-line-ending originals and their exact verified recovery. Use both manifests to verify the live checkout and snapshots.

The review binding is `thermo-nuclear-review` because this feature changes public HTTP routes and SQL Server migration. Read its installed English entry point at `C:/Users/Admin/.codex/skills/thermo-nuclear-review/SKILL.md`. Use the named project reviewer role in a fresh GPT-6.2 Sol Medium project chat. Verify AC-01 through AC-15 and TC-01 through TC-08 individually.

Cursor Claude Sonnet 5.5 Medium authored all test and production changes in independent T3 contexts:
- [Author and run the locked-baseline candidate](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A387916f8-da40-4da4-be50-d61dd7165b1d%3Adelegate-task%3A9751f1ec-7b81-4d2b-821c-817d82241dc6)
- [Implement and verify Children and Catechists](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa819e13c-b87c-4c3c-9983-f0dbbf6f0aac%3Adelegate-task%3A8a496cf6-a922-4ebe-a14b-ccebc9279c47)
- [Correct the SQL Server metadata test for QA re-lock](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ac50c7124-c18d-4222-ab8e-dcb20adaaefd%3Adelegate-task%3A844b48d2-03d8-4550-bce1-d7b9266f5ccc)

The separate verification-only Cursor context ran the exact configured `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`, exit 0, 461 passed, 0 failed and 0 skipped. It recorded approvals and lock checks before and after, identical 45 hashes, and actual output in `implementation-evidence.md`. The output and run identity can also be independently checked from the completed verifier thread. [Run the final SQL Server suite under the replacement lock](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A6bf0db40-b042-4973-9ba9-fe9d41674d9d%3Adelegate-task%3A7bc183db-9abe-4703-9fe7-a3621e1f8018)

## Frozen inputs

| Project-relative path | SHA-256 |
| --- | --- |
| `docs/features/children-and-catechists/spec.business.en.md` | `3145410EEB1E2718A62BA491BF2FDB127908C7F7FEFFEC56A566D0B401841C65` |
| `docs/features/children-and-catechists/spec.technical.en.md` | `14169FBF5BCCF6EBA90E891C2E94D5779E22349503BE07F87DE00990868EAD01` |
| `docs/features/children-and-catechists/plan.en.md` | `923BE6DF0BD14EC4C02813D91852F37A7121631DB3AEBC094A9E52D3370CC878` |
| `docs/features/children-and-catechists/analysis.md` | `9DDA21326585B7DF60E961AA3D7C18541E0BC2796386A647857276A63CD2EAB9` |
| `docs/features/children-and-catechists/tasks.md` | `56E561999F68D3E2CA3B77A516FA0923D69A1AE77E8DFB84B1A39C4F531FC857` |
| `docs/features/children-and-catechists/approval-business.json` | `F67B881C9951B4AEF50672308065A25F4B5809CAC91E995044F87B32F78FD0AD` |
| `docs/features/children-and-catechists/approval-plan.json` | `272B31A53B7E0C87D4EC27FC1EA4AFD21F50F253353EC2D5D703169C64AB67AD` |
| `docs/features/children-and-catechists/checklist-report.md` | `55FA6AE0FDA6EE175CBE307AF8C196C5C339D5388FF0CB1AF1A653B81235B944` |
| `docs/features/children-and-catechists/test-lock.json` | `7BF2CCA26E97F4BBD3C5A0AF08E2D6F683C074B8227B09C626105F797A8260A1` |
| `docs/features/children-and-catechists/test-replacement-qa-report.md` | `2AC544E866B83C13283B3D310CA9EF331B3DCBDE8439694C887EBE3E9C99CCA6` |
| `docs/features/children-and-catechists/test-replacement-evidence.md` | `81C54D277DB2E246644CD1B0446C9B34E9CDBB1D38E63A2D9BF365171F041FF7` |
| `docs/features/children-and-catechists/implementation-evidence.md` | `E9A7DF5D67D73EE398968DB11682994FAF36366E426E887FC687C4F2A7E5FBDB` |
| `docs/features/children-and-catechists/before-state.manifest.json` | `5B4AD9DCE981C2A5E2DD1B465F3905E9916617BDC986E34AC12B4B0AAFBB4EF3` |
| `docs/features/children-and-catechists/baseline-reconstruction.md` | `84089B389F5C2F0E9F9A43BDC754656591ADF47C27751CD6087DA525928002D1` |
| `docs/features/children-and-catechists/after-state.manifest.json` | `C94D93FE9B30B71A6F0A167EDCC38585955EBBA6350728BCD993FF2EE78A71B5` |
| `workflow/WORKFLOW.en.md` | `0206F4ACD47A83F52E25499A97AD52560970F5005F2E354C33CFA0DABC63C45A` |
| `workflow/SKILLS.md` | `72EAAE2805797E78C5A08EA9A097CC4AEA846FF61EA07C81621E465A0621A19A` |
| `workflow.project.json` | `464A290E128B0B08658CBA394B80EB11FE45D7C26B82B1B206F6706FD4E37B99` |
| `.codex/agents/reviewer.toml` | `D98E214BFA9F1ACFCB54D875C45A157CD27A784B87C5C601AC180DD20561E753` |
| `.artifacts/workflow-evidence/children-and-catechists/converge-round-1/feature.patch` | `772BFA85066963BE0EAD64A9F473E4509C884B65C41D70D766B5D6657D918040` |

## Independent review

Verify the handoff fingerprints and run `CheckApprovals` and `CheckTestLock` using PowerShell 7 at `$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe`. Independently verify the actual full-command output against the test evidence and tested state. Apply the Converge rules and thermo-nuclear review to the selected diff, reading surrounding English source as needed. Pay particular attention to inherited authorization and body binding, request-log and problem privacy, parent protection and writer races, precise SQL error discrimination, public OpenAPI/HTTP contract and additive migration/rollback behavior. Keep all identifying values out of the report.

Write only the report. Include a PASS or FAIL verdict, verified comparison and state, exact lock and output evidence, criterion-level results, and new findings with stable IDs, scope, severity, source location, and return stage. Treat data leakage in errors or logs as a RED FLAG and block PASS until verified corrected. No fixes, test or Git edits, or delegation.
