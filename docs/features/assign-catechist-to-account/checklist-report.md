Status: PASS

# Hard Stage 5 Checklist recheck

Feature `assign-catechist-to-account`, Codex profile, independent `qa-test-engineer`, GPT-6.2 Sol Medium. Reviewed branch `codex/assign-catechist-to-account` at `a6de67cedb2175291df9cd06d2c9d40e0928b12f`.

Checklist chat [Checklist recheck · Assign catechist to account](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:50138119ae50702d818a1117b6cf4f8bd8c09587c1595d081c12ea55d951ccf1). T3 shows a separate project chat on its first run with the frozen handoff. The handoff identifies `4f71beda-d24b-458a-a9d2-c4246c01d7e3` as the coordinator and Analysis/Tasks author.

## Verified inputs and scope

The handoff and all 15 frozen input SHA-256 hashes matched. PowerShell 7.7.1 ran `workflow/scripts/Verify-Workflow.ps1 CheckApprovals assign-catechist-to-account` and returned exit code 0 with `CheckApprovals passed for assign-catechist-to-account.` The approval records bind the English business spec, technical spec and Plan as applicable.

| Verified path | SHA-256 |
| --- | --- |
| docs/features/assign-catechist-to-account/handoff-checklist.md | A56783001FC36A2A1BADD2FBC9C5761C154C77ABAB07D5AEB0A1ED191A2C577C |
| docs/features/assign-catechist-to-account/spec.business.en.md | F20E15B1762B3AD5A4CC6A67A69A5614DB4E96874BAE42F720397BC8CCD260E7 |
| docs/features/assign-catechist-to-account/spec.technical.en.md | 977CC576E38F105426CB1C20EE30DCD37F864DA502D7EA6EE139BD19A0C26105 |
| docs/features/assign-catechist-to-account/plan.en.md | A5BE70C6DC56C6B5D348390A18B8218C91165341A2939F910BD425C25DFC348A |
| docs/features/assign-catechist-to-account/approval-business.json | 9FD86588F339A05E2ADD8EA1CDEA1D2F5645AE1D431AC11537153F810CA1F304 |
| docs/features/assign-catechist-to-account/approval-plan.json | 35611526D63DC6FF7BEE5D7A2032DA386003F036A733D14C54DE9C27E3691C71 |
| docs/features/assign-catechist-to-account/analysis.md | 1C4286B6292E810584FF14451998F4C5CA08C2AC484D6AE1F3C27C86CB7161D2 |
| docs/features/assign-catechist-to-account/tasks.md | D107ECB45A12A913491DDF0254B7D449BD3E882213D72B0B19D10F060CA92567 |
| docs/features/assign-catechist-to-account/scope-before.json | 1EFE2B929C0E417DADB0BC6A1CB8382DE23668103B516672A7800EE55633EC5B |
| workflow.project.json | C3E3D3906CE5C96265D1E060F204A20FBF599ACAC4B31A150C82789510ED10DC |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| .codex/agents/qa-test-engineer.toml | E53F62B7706E9A94BF2AA8FD44649FFF207FA208D75AEA4D0D8C1BFEE9F9F467 |
| docs/context/technical/README.md | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| C:/Users/Admin/.codex/plugins/cache/pstack-codex/pstack/0.3.3/skills/blast-radius/SKILL.md | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| C:/Users/Admin/.codex/plugins/cache/pstack-codex/pstack/0.3.3/skills/principle-sequence-verifiable-units/SKILL.md | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |
| docs/features/assign-catechist-to-account/checklist-report-round-1.md | 8C366EAA4A258DC02C490BACADFE704E08CCD69573F3DB745989A6FB8BCE8E50 |

The Tasks scope matches all 22 before-manifest entries. Fourteen existing file hashes and seven planned absences match. The remaining file, `workflow.project.json`, differs from HEAD only by the approved feature command and lock-path entries. The command selects the two proposed classes under `EYMManagement.Api.Tests.AccountCatechistLinks` with the filter `FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.`. The Plan requires a nonempty selection and the same command throughout feature verification. There is no current Graphify graph in this checkout. I used the prior report's source coverage and checked the SQL Server save and Catalog delete entry points for the recheck.

The proposed protected assertion edits still route to their existing QA owners. The account-list allowlist goes to `web-login-and-access`, the shared migration allowlist to `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export` and `jwt-identity`, and the migration adjacency assertion to `lesson-scheduling`. The focused page and migration cases supply evidence within the requested feature-only execution scope. The Plan records the historical lock mismatches for the owners to assess.

## Recheck results

- **C5-01 closed.** Analysis and Tasks now put the injected SQL change after application validation and before the actual tracked EF INSERT or DELETE. An independent connection creates the competing row or changes a parent while the request is paused. This reaches the provider error translation in `SqlServerUnitOfWork.SaveChangesAsync`. The two named unique constraints exercise the 409 link conflict, both added-link parent FKs exercise the 404 missing-resource response, and the restrictive FK on Catalog delete exercises the 409 resource-in-use response. The unrelated CHECK violation exercises the sanitized server error for a separate 547 outcome. Each variant checks the committed state. The ordinary writer-gate races and direct constraint checks still exercise distinct paths.
- **C5-02 closed.** The populated upgrade captures the original account and catechist IDs, then checks both new tables are empty immediately after startup. It verifies the ordered adjacency of `AddCatalogExcelImportReceipts` and `AddLessonSchedules` and the appended feature migration `20261227000000_AddAccountCatechistLinks`. The HTTP assignment and persisted pair prove that the original IDs remain linkable. The fresh-start and upgrade cases stay in the feature filter.

The new assertions fit one isolated provider theory and the existing upgrade case. Each protects a distinct provider outcome or migration invariant. Runtime verification belongs to the Test stage. No tests were run in this recheck.

## Criterion coverage

Coverage outside TC-05 and TC-06 is carried forward from the verified independent round-one report. Covered means the planned evidence is sufficient for Checklist.

| Criterion | Plan and Tasks | Behavior to verify | Result |
| --- | --- | --- | --- |
| AC-01 | HTTP and state transitions. U1–U3. | Eligible Administrator PUT saves the pair with the actor and UTC assignment time. | Covered |
| AC-02 | State transitions. U1–U3. | Each occupied slot yields conflict, preserving the original pair and the other free slot. | Covered |
| AC-03 | HTTP and permissions. U1, U3. | Anonymous and ordinary callers have neither mutation nor page access. Revocation before gate acquisition prevents the write and audit. | Covered |
| AC-04 | HTTP and permissions. U1, U3. | Role membership, grants and existing-session access are identical across both writes, including a roleless target. | Covered |
| AC-05 | State transitions. U1–U3. | Inactive assignment leaves the slot free. Active temporary sign-in lockout permits assignment. | Covered |
| AC-06 | State transitions. U1–U3. | Matching unlink preserves both records and permits a separate eligible assignment. | Covered |
| AC-07 | HTTP and permissions. U1, U3. | The account page includes a linked UUID and explicit null with the approved fields, paging, ordering and role projection. | Covered |
| AC-08 | State transitions and concurrency. U1–U3. | Exact retry returns 204 with one link and the original creation audit. | Covered |
| AC-09 | Concurrency and failure. U1–U3. | Both shared-slot races commit one pair and return one conflict. The same-pair race tests idempotency separately. | Covered |
| AC-10 | Concurrency and migration verification. U1–U3. | Linked deletion reports in use. After unlink, the existing classroom blocker still applies and deletion succeeds once clear. | Covered |
| AC-11 | State transitions. U1–U3. | Inactivation retains the link, competing assignment conflicts, and matching unlink frees the catechist. | Covered |
| AC-12 | State transitions. U1–U3. | An unlinked account returns success. A delayed unlink against a different current link conflicts and preserves it. | Covered |
| AC-13 | Concurrency and failure. U1–U3. | Verify unlink actor, UTC time and both IDs, with no retry entry. Verify rollback on audit failure and history retention through reassignment and later deletion. | Covered |
| AC-14 | HTTP and permissions. U1, U3. | An Administrator without `CATECHIST:VIEW` can assign, read back and unlink known IDs. Catalog read remains forbidden. | Covered |
| AC-15 | API routes and HTTP. U1, U3. | Unknown assign account, unknown assign catechist and unknown unlink account return resource not found and preserve state. | Covered |
| TC-01 | API routes and permissions. U1, U3. | Check authorization before ID validation, actor eligibility at the gate, separate Catalog permission and stable existing-session access. | Covered |
| TC-02 | API routes, state transitions and concurrency. U1–U3. | Verify ID validation, 204 with no-store, replay before the inactive check, committed slot conflicts and sanitized storage-busy response. | Covered |
| TC-03 | State transitions and failure. U1–U3. | Verify expected-ID behavior, inactive cleanup, no-op retries and atomic rollback when unlink audit insertion fails. | Covered |
| TC-04 | HTTP and permissions. U1, U3. | Read paged JSON with the minimal fields and inspect live OpenAPI for the nullable UUID and both mutation operations. | Covered |
| TC-05 | Link persistence and concurrency. U1–U3. | Verify the shared writer gate, SQL constraints, retained audit, and the distinct named 2627 and 547 outcomes through actual application saves. | Covered. C5-01 closed. |
| TC-06 | Migration and compatibility. U1–U3. | Verify fresh startup and model drift. On upgrade, check both empty tables, ordered migration history and a persisted assignment using the original IDs. | Covered. C5-02 closed. |

## Blocking findings

None.
