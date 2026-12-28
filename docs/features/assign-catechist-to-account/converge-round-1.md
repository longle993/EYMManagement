Status: FAIL

# Hard Stage 8 review, round 1

The authorized candidate has one API contract finding. Formal Converge also has two evidence blockers. This is an independent delegated assessment for the coordinator.

## Context and scope

- Codex profile, Hard Stage 8, reviewer role, GPT-6.2 Sol Medium. Applied the installed `thermo-nuclear-review` skill to the migration and API diff. Used direct source inspection because this checkout had no available current Graphify graph.
- Coordinator and recovery-test author: [Specify Catechist Account Assignment](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/4f71beda-d24b-458a-a9d2-c4246c01d7e3). Implementation author reference in the handoff: `64d5ae03-8b37-4567-868e-82b943b944da`.
- Checklist: [Checklist recheck · Assign catechist to account](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:50138119ae50702d818a1117b6cf4f8bd8c09587c1595d081c12ea55d951ccf1). Test lock recovery: [Approve corrected migration test lock](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A5dadf8ae-7605-4f73-96f8-4e8849912d9e%3Adelegate-task%3AB547eaa7-1afe-4af3-b586-49e2211ca042).
- Actual review context: [Hard Converge round 1](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A5dadf8ae-7605-4f73-96f8-4e8849912d9e%3Adelegate-task%3Afb10e2f7-b048-42af-9772-f617fa2f35cf). T3 records its relationship to the coordinator as `subagent`. The fresh project-chat gate remains open.
- Checkout `codex/assign-catechist-to-account`, base `a6de67cedb2175291df9cd06d2c9d40e0928b12f`. Frozen handoff SHA-256 `0D20C11B994B46E1411A2FCCA79C4CE16A6538FE25126ED1A07CFD700B6C316F` and all 12 listed input hashes matched.
- The 22 authorized paths match Tasks, the before manifest, and the recovered test snapshot. Verified the protected original files byte for byte against `scope-before.json`, then compared 15 existing paths against Git base content allowing BOM and line-ending normalization and verified the seven additions were absent at base. The authorized change set is 15 modifications and seven additions. Scoped Git whitespace checking and checks on the seven additions passed.
- The protected implementation after-state and the recovered QA runner manifest differ on exactly one path. The QA-approved collation adjustment is the only substantive line change in that file and preserves the metadata filter, ordering and asserted values. The recovery evidence and runner manifest agree on all 22 paths, and all 22 current files match the recovered SHA-256 values. The older implementation run failed two migration cases and its after manifest records the earlier test version.

Workflow-Snapshot-SHA256: 87768A1826FB0CB4E661397ED6AA02B465A1D182B3A85DDE3BC2FA7778884541

## Verification

- PowerShell 7.7.1 ran `workflow/scripts/Verify-Workflow.ps1 CheckApprovals assign-catechist-to-account` successfully. Business reviewed digest `E6297FB4D4C8C0F492A86A45FDC45E7FB02E64809738E88749BB40C8D73D0C03`; Plan reviewed digest `6AACC4C7405AECCB9758725C4C3439AEC159BC8F47A23A52845D44A08837433D`. The frozen Checklist records its passing recheck on the current English inputs.
- `CheckTestLock` exited 0 for the feature and all six compatibility locks. Independent QA approved replacement digest `FF4058F39812C61DB978707C4B69EDBD038DC91A7D343E54C4B523E3FF44D88D`. The old lock is archived under reviewed digest `2AB9F27D01A0EF696D4CAB0A13128A6206DE720DF38A61EBA944DA5D265E26A1`. The legacy test assertions were reviewed as compatibility changes. Their owning suites were outside the focused run.
- Verified the raw local QA runner output SHA-256 `BE82AFBBBFB4556156D8C7C4F61B1C3E4675841248CCAAB2E758C721174AA01A`, the recorded exit code 0, and the VSTest summary of 20 passed, zero failed and zero skipped. The local runner manifest SHA-256 is `0D8898B0EC2BB2C805F94C9C186D88338F858E4FD9D980603EAA8A250BE6A736`. The raw output has no workflow snapshot marker. The digest printed above was computed by the reviewer with `PreviewSnapshot`. It is a reviewer assertion based on the verified manifest and QA evidence. No test command was rerun.
- PASSED security inspection for the selected diff. Administrator policy gates the link routes and list. The mutations recheck current membership under the shared gate. The list exposes only the approved ID, existing fields and role results to administrators. The request logger uses static route templates, and the problem handler and production log routing suppress raw SQL diagnostics. No Security RED FLAG identified in the selected diff.
- The feature state remains at Implement. `CheckClosure assign-catechist-to-account` exited 1 with `Closure requires phase converge.` `CheckClosure` requires Converge and a passing report with snapshot-bound execution evidence. The closure block records the reviewed candidate with its actual failure and blockers.

## Criteria

Test references use `AccountCatechistLinkTests.cs` and `AccountCatechistLinkPersistenceTests.cs` under the authorized test directory.

| ID | Result | Reviewed evidence |
| --- | --- | --- |
| AC-01 | PASS | The assignment lifecycle case at line 92 verifies the committed pair, assigning administrator, and UTC time window. The store inserts through the existing audited save. |
| AC-02 | PASS | Assignment lifecycle checks both occupied slots and verifies the original row. The migration enforces the account PK and catechist alternate key. |
| AC-03 | PASS | The authorization case at line 144 denies anonymous and ordinary callers for both writes and the list. Persistence line 235 verifies the post-wait administrator check on both writes. |
| AC-04 | PASS | The access preservation case at line 12 checks existing sessions, grants and roles, including the zero-role account. Writes affect only association and unlink-history rows. |
| AC-05 | PASS | Assignment lifecycle confirms that lockout leaves an active account eligible and an inactive account with available slots gets the dedicated conflict. |
| AC-06 | PASS | Assignment lifecycle executes matching unlink, verifies both records survive, and persists a replacement pair. |
| AC-07 | PASS | Access preservation verifies both link values, exact response fields, paging, totals and role ordering. The account-page query uses a scalar lookup. |
| AC-08 | PASS | Assignment lifecycle replays with a different administrator and after inactivation and checks the original audit row. |
| AC-09 | PASS | Persistence line 180 covers competing pairs in both directions, same-pair retry and assign versus Catalog delete. |
| AC-10 | PASS | Persistence line 122 checks linked delete, the existing classroom assignment blocker and successful deletion after both restrictions clear. |
| AC-11 | PASS | Assignment lifecycle verifies conflict against the inactive account's link, expected unlink and reassignment. |
| AC-12 | PASS | Assignment lifecycle verifies a repeat unlink and a delayed unlink against a different current pair. |
| AC-13 | PASS | Persistence line 122 verifies atomic rollback on failed audit insertion, the precise actor, time and IDs, no retry duplication and history surviving reassignment and deletion. |
| AC-14 | PASS | Access preservation assigns, lists and unlinks after the administrator loses `CATECHIST:VIEW`. Catalog read is denied. |
| AC-15 | PASS | The authorization and missing-resource case proves absent normal UUIDs yield 404 and preserve the pair and history. See CV-01 for the technically valid nil-UUID boundary. |
| TC-01 | PASS | Administrator group wiring, SQL-side current Administrator predicate, the HTTP authorization case and post-wait checks support the policy boundary. |
| TC-02 | FAIL | Eligibility, replay, occupancy and SQL contention checks pass in the recorded run. The approved route parser and status precedence differ for a nil UUID on PUT. See CV-01. |
| TC-03 | FAIL | Matching, mismatch, idempotency and atomic unlink are covered. A syntactically valid nil expected ID is rejected before the approved unlink classification. See CV-01. |
| TC-04 | PASS | The account-list query adds an indexed scalar projection and retains batched role lookup. Access preservation and live OpenAPI checks cover the JSON and schema. |
| TC-05 | PASS | The store and Catalog delete share the same SQL writer gate. The migration and tracked-save cases cover the restrictive FKs, named 2627/547 translations, unrelated 547, timeout handling and retained audit. |
| TC-06 | PASS | Both startup modes verify empty new tables and migration history. Upgrade verifies original IDs are linkable and the EF model has no pending changes. SQL migration inspection confirms two additive table creates and the migration history entry. |

## Findings

- **CV-01 — Correctness, medium, open.** `src/EYMManagement.Application/Access/AccessUseCases.cs:46` rejects `Guid.Empty` after `AccessRules.RequireId` accepts it at line 119. The approved technical spec at lines 26–35 uses the existing Access GUID parser and classifies absent resources after parsing. PUT with an absent nil target therefore gets 400 instead of the approved 404. DELETE with a valid existing account and nil expected catechist gets 400 instead of the current-link-based 204 or 409. The test at `tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkTests.cs:169` explicitly locks in the additional rejection. Reconcile the public contract at Plan and the test expectation under independent QA before changing the implementation or obtaining approval of the contract change.
- **CV-02 — Workflow integrity, blocking, open.** `workflow/WORKFLOW.en.md:22` and `workflow/modes/HARD.en.md:44` require a separate fresh project chat. The current review ran in a T3 subagent context. The coordinator owns starting the eligible Converge context and preserving this review evidence and finding IDs.
- **CV-03 — Verification evidence, blocking, open.** `workflow/README.md:93` and `workflow/scripts/Verify-Workflow.ps1:461` require the matching snapshot marker in the actual test output record. The successful raw log verifies the 20-case summary but lacks the marker, and the frozen QA recovery document describes the hashes without the marker. The coordinator and QA should recover a contemporaneous marker-bearing execution record if one exists. Any future run for a changed candidate needs the marker bound to the actual output.

There were no prior Converge findings. Checklist C5-01 and C5-02 remain closed against the inspected tests. The earlier collation-related migration failures are resolved in the recorded focused QA recovery.


```json workflow-closure
{
    "status":  "fail",
    "blockers":  [
                     "CV-01",
                     "CV-02",
                     "CV-03"
                 ],
    "round":  1,
    "checklistChat":  "mcp:launch:50138119ae50702d818a1117b6cf4f8bd8c09587c1595d081c12ea55d951ccf1",
    "convergeChat":  "thread:delegated-task:command%3Amcp%3A5dadf8ae-7605-4f73-96f8-4e8849912d9e%3Adelegate-task%3Afb10e2f7-b048-42af-9772-f617fa2f35cf",
    "coordinatorChat":  "4f71beda-d24b-458a-a9d2-c4246c01d7e3",
    "authorChat":  "4f71beda-d24b-458a-a9d2-c4246c01d7e3",
    "reviewTarget":  {
                         "kind":  "uncommitted",
                         "revision":  "a6de67cedb2175291df9cd06d2c9d40e0928b12f"
                     },
    "snapshot":  [
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "C3E3D3906CE5C96265D1E060F204A20FBF599ACAC4B31A150C82789510ED10DC"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/AccessRequests.cs",
                         "sha256":  "FFC6DCCF27704B423B0AFDB74BB77EABD144FF9DCABD7D552BFE368E4477F9AC"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
                         "sha256":  "EDE3E5153C38433D2C3B0F7C01CB8A69A220207CD8E37B9469CC3C6BFF1E5A4F"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
                         "sha256":  "21E8CCECD487D288DD10F20B51104AE74F71C92C3DC7802030CB6FE9E1316E51"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/AccessContracts.cs",
                         "sha256":  "51823D49035B5E44AD6EB78F2B8D5BBE26DE096C2664851A66C53CF13C84A996"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/AccessUseCases.cs",
                         "sha256":  "E7EDE5E3F36DC764EC60922866B9CFEB5F315EC23E7B3D8DB9D5C9E03C492799"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Contracts/ICatechistAccountLinkReader.cs",
                         "sha256":  "5AA58780AB9A73BAB7AA8DB48EB72B1122DD33C1A1851B9EE69F7FFB0DAFFE3A"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
                         "sha256":  "396520C2920AE4BE20BB8247B64287B2B5D0CC6CFFC08538B6F14B562E95BF33"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccountCatechistLink.cs",
                         "sha256":  "F378D33B1B834E99ABAB5243286A95CB9AB2668AC72A3BBF424936EBE280E635"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccountCatechistLinkStore.cs",
                         "sha256":  "517E48C3622726696E50058E119000B6F7EFF900165D1A531B374EEFD2816866"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccessModel.cs",
                         "sha256":  "C52AB0DC87861EFE4AE656A6975F7D466972FA5B67A8FDDECCE97E9A05CABA6E"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Access/AccessReadStore.cs",
                         "sha256":  "90F6B5E75296F70135589DC7CDF558C1342C8DD49A017E9FC105583CC3419918"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
                         "sha256":  "726E1F84CBE04CC2B4ECECDB067A3201DA16E82875461A4768A1FCA8C380B53B"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
                         "sha256":  "6439FE0CDF0C47E8E746BDFB3D2F3352B6D1AA249CAF881292B124EA99B6556B"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddAccountCatechistLinks.cs",
                         "sha256":  "0B8949D219D53224FC4EDA48576691C5613C6E67D412795CC5CDFE859CBB994D"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddAccountCatechistLinks.Designer.cs",
                         "sha256":  "3888F903220A86CFF0CD7BA24D3B1F77B150A89006038989F7182BC099C2861C"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
                         "sha256":  "C1C12E40ACBFE8EA3D91F292D605558016FD09B44FF909D551F4597F56B5E0C7"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkTests.cs",
                         "sha256":  "7E98A2412067055BDCB712527F6B64FF21171B56F0A32F8A6D08DF37397DD54E"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkPersistenceTests.cs",
                         "sha256":  "D91C6883674D010EADF74EA477D3A0A846B17FF7CDC337060EF3A518CAC3C47B"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs",
                         "sha256":  "7A58A6081816063D5B4E10E2153E3C692255C24BFD4960911B8B10BAA775A226"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
                         "sha256":  "A60CBE91CD5178FDB4E798E46CA03E44415B4D3E19A3436DBEDB661915E86B59"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
                         "sha256":  "4C9D7FA38C7E62CFC935EB00CFB6A1A6262777BA987FBD31FC804D99C2FEBF47"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/assign-catechist-to-account/spec.business.en.md",
                          "sha256":  "F20E15B1762B3AD5A4CC6A67A69A5614DB4E96874BAE42F720397BC8CCD260E7"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/spec.technical.en.md",
                          "sha256":  "977CC576E38F105426CB1C20EE30DCD37F864DA502D7EA6EE139BD19A0C26105"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/plan.en.md",
                          "sha256":  "A5BE70C6DC56C6B5D348390A18B8218C91165341A2939F910BD425C25DFC348A"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/analysis.md",
                          "sha256":  "1C4286B6292E810584FF14451998F4C5CA08C2AC484D6AE1F3C27C86CB7161D2"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/tasks.md",
                          "sha256":  "D107ECB45A12A913491DDF0254B7D449BD3E882213D72B0B19D10F060CA92567"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/approval-business.json",
                          "sha256":  "9FD86588F339A05E2ADD8EA1CDEA1D2F5645AE1D431AC11537153F810CA1F304"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/approval-plan.json",
                          "sha256":  "35611526D63DC6FF7BEE5D7A2032DA386003F036A733D14C54DE9C27E3691C71"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/checklist-report.md",
                          "sha256":  "1F6D7AC9FEFFB556E8FD22DC1994E452292E3FD4080702C8FD386D8625C3A9E7"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/test-lock.json",
                          "sha256":  "49AB76CF7C6858654C7F49EBEAB151E06D9EBC6110F83B4BB60AD3C24F3F9AB1"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/implementation-evidence.md",
                          "sha256":  "DCF4AF1AF033E06B528BA8608B624FA6D4366A66E9551FC7636BB4C36D3EA37C"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/test-evidence-qa-recovery.md",
                          "sha256":  "C2268A5CB67865978195F803320B92FCF16B63B5312E587062709E1947D17A45"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/scope-before.json",
                          "sha256":  "1EFE2B929C0E417DADB0BC6A1CB8382DE23668103B516672A7800EE55633EC5B"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/handoff-converge.md",
                          "sha256":  "0D20C11B994B46E1411A2FCCA79C4CE16A6538FE25126ED1A07CFD700B6C316F"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/handoff-checklist.md",
                          "sha256":  "A56783001FC36A2A1BADD2FBC9C5761C154C77ABAB07D5AEB0A1ED191A2C577C"
                      },
                      {
                          "path":  "docs/features/assign-catechist-to-account/compatibility-test-evidence.md",
                          "sha256":  "72E173D6862ABE52F65912E7F1405324B6E360CACA84966196509D8AEAF865C0"
                      }
                  ],
    "test":  {
                 "command":  "dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter \u0027FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.\u0027",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  ".artifacts/workflow/qa-recovery-run.raw.log",
                                  "sha256":  "BE82AFBBBFB4556156D8C7C4F61B1C3E4675841248CCAAB2E758C721174AA01A"
                              }
             }
}
```
