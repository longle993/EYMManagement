Status: FAIL

# Hard Stage 5 Checklist

Feature `assign-catechist-to-account`, Codex profile, independent `qa-test-engineer`, GPT-6.2 Sol Medium. Reviewed `codex/assign-catechist-to-account` at `a6de67cedb2175291df9cd06d2c9d40e0928b12f`.

Checklist chat [Checklist · Assign catechist to account](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:78d170ccebfb2dbce11cd09e135bf4d3ed33d6584fc297319012cbb78d15770e). T3 confirmed this was the first run of a separate project chat initialized with the frozen handoff. The coordinator and Analysis/Tasks author reference from the handoff is `4f71beda-d24b-458a-a9d2-c4246c01d7e3`.

## Verified inputs and scope

The handoff and all 14 frozen SHA-256 fingerprints matched. PowerShell 7.7.1 ran `workflow/scripts/Verify-Workflow.ps1 CheckApprovals assign-catechist-to-account` with exit code 0. The verifier reported that CheckApprovals passed. The approval records bind the English business spec and English Plan pair.

| Verified input | SHA-256 |
| --- | --- |
| `docs/features/assign-catechist-to-account/handoff-checklist.md` | 150A768349248279B2CA7DEF34CD28412A1374695DC745BC7CDA8D6E37D67291 |
| `docs/features/assign-catechist-to-account/spec.business.en.md` | F20E15B1762B3AD5A4CC6A67A69A5614DB4E96874BAE42F720397BC8CCD260E7 |
| `docs/features/assign-catechist-to-account/spec.technical.en.md` | 977CC576E38F105426CB1C20EE30DCD37F864DA502D7EA6EE139BD19A0C26105 |
| `docs/features/assign-catechist-to-account/plan.en.md` | A5BE70C6DC56C6B5D348390A18B8218C91165341A2939F910BD425C25DFC348A |
| `docs/features/assign-catechist-to-account/approval-business.json` | 9FD86588F339A05E2ADD8EA1CDEA1D2F5645AE1D431AC11537153F810CA1F304 |
| `docs/features/assign-catechist-to-account/approval-plan.json` | 35611526D63DC6FF7BEE5D7A2032DA386003F036A733D14C54DE9C27E3691C71 |
| `docs/features/assign-catechist-to-account/analysis.md` | 6E603E8C3FCAE80EC6F56119415175FDD974A055346C7A631FE66E411D3BAA6A |
| `docs/features/assign-catechist-to-account/tasks.md` | B78EBF72BF612995D6447D3F448991EC97BA819326D90A60FFC71B8F5B76C485 |
| `docs/features/assign-catechist-to-account/scope-before.json` | 1EFE2B929C0E417DADB0BC6A1CB8382DE23668103B516672A7800EE55633EC5B |
| `workflow.project.json` | C3E3D3906CE5C96265D1E060F204A20FBF599ACAC4B31A150C82789510ED10DC |
| `workflow/modes/HARD.en.md` | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| `.codex/agents/qa-test-engineer.toml` | E53F62B7706E9A94BF2AA8FD44649FFF207FA208D75AEA4D0D8C1BFEE9F9F467 |
| `docs/context/technical/README.md` | 20F8D1BF2D1139669F524EA0ACEB8896A2E4FB600253DE00177EA3BE6819602B |
| `C:/Users/Admin/.codex/plugins/cache/pstack-codex/pstack/0.3.3/skills/blast-radius/SKILL.md` | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| `C:/Users/Admin/.codex/plugins/cache/pstack-codex/pstack/0.3.3/skills/principle-sequence-verifiable-units/SKILL.md` | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |

The Tasks scope and before manifest agree on 22 paths. Fourteen files match the recorded working-copy hashes and seven planned additions are absent. The remaining file, `workflow.project.json`, contains the feature command and lock-path additions. The exact original config hash in the manifest matches the HEAD file rendered with the checkout's CRLF line endings. Git showed only this config change and feature workflow records. No current Graphify graph was available. Source inspection confirmed the Administrator policy and current-account query, shared writer gate, audit interceptor, account-list projection, Catalog delete handler and migration history assertions.

The Plan and Tasks select the same feature-only command with `FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.`, two proposed feature test classes and the shared `CatalogApiFactory`. An empty selection is invalid. The lock records confirm the three QA routes. The account-list allowlist belongs to `web-login-and-access`. The Catalog migration allowlist touches `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export` and `jwt-identity`. The scheduling migration adjacency assertion belongs to `lesson-scheduling`. Preserve those owners' approval requirements and route the historical lock mismatches described in the Plan to them. The feature-only command governs execution scope. Checklist used static review and the approval verifier.

## Criterion coverage

AC IDs refer to the English business spec. TC IDs refer to the English technical spec. Covered denotes sufficient planned proof for Checklist.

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
| TC-05 | Link persistence and concurrency. U1–U3. | Shared-gate ordering, SQL constraints and retained history have planned checks. Guarded native error translation needs application-path evidence. | Gap C5-01 |
| TC-06 | Migration and compatibility. U1–U3. | Clean startup, populated upgrade and model drift have planned checks. Verify empty history, linkability of upgraded records and migration ordering in feature-only evidence. | Gap C5-02 |

## Blocking findings

1. **C5-01 — Return to Stage 4 (Tasks).** The technical spec's native error translation section and the Plan's link persistence row require guarded mappings for SQL Server 2627 and 547. The concrete design proposes direct SQL assertions and HTTP races through the shared writer gate. Direct SQL bypasses `SqlServerUnitOfWork`, and pre-write checks can settle the HTTP races before the relevant save failure. Both can pass with a broken mapping. Specify a focused application save-path scenario for the new duplicate-key and FK outcomes, including evidence that unrelated constraints keep their existing handling. Combine variants in the same provider-backed fixture where practical.
2. **C5-02 — Return to Stage 4 (Tasks).** TC-06 requires both new tables to start empty and prior account and catechist IDs to remain linkable. The Plan's populated upgrade verifies that rows resolve with no initial links. The Tasks coverage does not identify an initial unlink-history check or a successful assignment using the migrated IDs. The approved Plan also calls for focused evidence for the contracts whose legacy assertions sit outside the filter. Extend the proposed feature migration case to check both empty tables, assign with the pre-upgrade IDs, and verify the ordered migration history preserves the scheduling adjacency while appending the configured feature migration.

The remaining test intent protects observable authorization, state transitions, failure outcomes or persistence invariants. HTTP contention and direct SQL checks cover different boundaries. Group related status, state and audit assertions within their existing scenarios.
