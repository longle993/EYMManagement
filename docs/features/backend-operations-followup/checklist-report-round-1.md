Status: FAIL

# Hard Stage 5 Checklist — Backend operations follow-up

Independent QA context: [Checklist — Backend operations follow-up](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:ccf4bf1fb8881b718434a8f4c05c7ea414fff9417a8d11a8c3a58e45de042f81)  
Coordinator and plan artifact author: [Find Unimplemented Backend Functions](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/1913a21f-c916-47f7-96b9-1c6aa0234c58)  
Role: qa-test-engineer. Profile: Codex. Model: GPT-6.2 Sol, medium reasoning. The T3 thread inventory identifies this Checklist as the active, separate top-level project chat.

## Blocker and return stage

**TC-01 and AC-02. Return to Stage 2 (Plan), then update Stage 4 (Tasks).** TC-01 requires rejecting insecure reset requests before processing the credential body. The existing session login maps a typed body via the `[AsParameters] LoginRequest` route, then checks `IsHttps` inside the handler. Copying that binding pattern can deserialize credentials before rejecting HTTP. The approved Plan says to extend request binding and verify that an insecure reset leaves credentials and sessions intact. That result is compatible with the body already having been parsed. See `AccessSessionEndpoints.cs` lines 61, 267–272 and 573–576, `AccessRequests.cs` lines 7–10, and `plan.en.md` line 9.

Specify where the HTTPS decision runs before body binding and how the reset route will still publish its JSON body in OpenAPI. Record the transport rejection status and response contract. Add a locked HTTP case that exercises an authenticated insecure request with a body read probe or a deliberately failing body and compares it with HTTPS binding. Verify the existing password and session still work, the response omits the submitted value, and the reset success response is empty with `Cache-Control: no-store`. Capture application logs with a synthetic password to verify the credential omission rule. Refresh the affected approvals and frozen handoff before another Checklist.

## Scope, feasibility and blast radius

- The checkout is `main` at `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. All 60 authorized paths match the Tasks list and the original hashes or explicit absences in the scope baseline. The five pre-existing generated client modifications and the untracked TypeScript build output are outside the feature scope. Staged export and generation can compare the live Development snapshot and generated client before any copy into the working tree.
- PowerShell 7.5.4 `CheckApprovals` passed. `CheckMode` reported Hard / Checklist. Node, .NET and `MSSQLLocalDB` are available. The frozen analysis records eight passing baseline checks and an offline comparison of 111 generated files. The new runner and feature tests are scheduled for Stage 6. The configured lock scope includes both test projects, the linked API factory, the runner, SDK selection and build props. At Stage 6, verify the runner executes the named migration and vocabulary expectations as well as the new cases. Require evidence of the expected baseline failure or already-correct behavior before authorizing a lock.
- Scoped Graphify results located the Access stores, Catalog delete handlers, and schedule writer. The December 25 graph lacks the latest attendance paths. Current source confirms the active-account, membership and role predicates in `AccessPolicyReader`, the Access stores' Catalog writer gate, and account status and stamp checks in `AccessSessionStore`. The Catalog repository supplies scoped pagination and tracked writes. The child and classroom delete handlers already share the Catalog gate.
- Current `SqlLessonScheduleStore` uses the exclusive schedule gate. `SqlCatechistAttendanceStore` uses its shared form for manual and QR writes and attendance deletion. `SqlQrAttendanceReader` reads persisted occurrence hours. `QrAttendanceWindow` and the SQL reader both have the maximum-date horizon issue described in the approved design. The existing recurrence loop supports the maximum date, providing a feasible fixture.
- Use literal HTTP statuses, returned fields and fresh read-back as behavior evidence. For a rejection, pair it with a positive control or read-back of the previously committed state. Use deterministic barriers with isolated databases for contested commits and capture the state after both requests finish.

## Criterion coverage

The task numbers below refer to sequence numbers in `tasks.md`. Coverage describes the planned observations.

| Criterion | Tasks | Planned observation and Checklist finding |
| --- | --- | --- |
| AC-01 | 1–4 | Denied anonymous, stale-session and missing-grant requests for the new methods. Compare responses across known and unknown targets and read back unchanged state. Confirm the exact enrollment action and schedule update grant. |
| AC-02 | 1–2 | Sign in with the replacement password and reject the old password, existing bearer sessions and renewals after success. Check the old password and sessions still work after rejection. The existing verification intent misses the pre-binding and credential-output cases in the blocker. |
| AC-03 | 1–2 | Exercise retired account sign-in and existing sessions. Read a protected operation with only the retired grant and with an independent active grant. Verify normalized names remain reserved and the account's historical catechist link and audit rows remain. |
| AC-04 | 1–2 | Remove, repeat and reassign membership, then check effective access. Exercise both account retirement and membership removal when a final active Administrator would be lost. Check built-in role protection, competing removals and a queued assignment or grant after the actor loses authority. |
| AC-05 | 1, 3 | Read the same data as all-years and current-only actors. Check scope before count and paging and compare out-of-scope mutation responses with unknown targets. Read back intact state. Verify the live check under a queued year or grant change. |
| AC-06 | 1, 3 | Repeat same-class enrollment, reject a different class in an occupied year, allow a separate year, transfer atomically, and reject the stale placement ID even after a transfer away and back. Verify the live row and archive after a failed transfer. |
| AC-07 | 1, 3 | Verify both single and bulk child and classroom deletion paths. A mixed bulk request leaves every member intact when blocked. Repeating withdrawal preserves the original archive and a subsequent placement. Check successful deletion when the remaining dependencies permit it. |
| AC-08 | 1, 4 | Edit a future occurrence after its first sibling has started. Assert the same key, literal new hours, unchanged siblings, and updated schedule detail and QR availability. |
| AC-09 | 1, 4 | Reject cancelled, started, QR-opened, manually attended, QR-attended and overlapping targets. Assert unchanged occurrences and attendance. Exercise the current and proposed bounds independently, equality at cutoff, and a valid adjacent window. |
| AC-10 | 1, 3–4 | Observe one surviving placement under competing writes and verify safe parent deletion ordering. Exercise attendance-first and schedule-first commit orders and a competing schedule write. Assert actual committed placement, times and attendance keys. |
| TC-01 | 1–2, 5 | Check typed HTTPS requests, validation and target outcomes, problem shape, empty 204, cache headers and published JSON schema. Coverage is incomplete at the pre-binding guard and credential-output boundary. See blocker. |
| TC-02 | 1–2, 5 | Verify known idempotent and unknown target responses, the two protected 409 codes, reactivation through membership PUT, inactive-target assignment and grant/revoke rejection, and corresponding route metadata. |
| TC-03 | 1, 3, 5 | Verify child, classroom and academic-year filters, deterministic paging, totals calculated after scope, active-only response IDs, empty out-of-scope results, scope header and no-store. |
| TC-04 | 1, 3, 5 | Assert placement bodies and IDs for enroll and transfer, 204 and exact ID semantics for withdrawal, and literal validation, scope and conflict outcomes. Verify cross-year and same-class transfer handling and replacement rollback. |
| TC-05 | 1, 3, 5 | Confirm `resource_in_use` for live-enrollment references and bulk atomicity. Confirm archived history survives permitted deletion. Verify the new schema from empty and legacy databases. |
| TC-06 | 1, 4–5 | Cover date and time binding, absent schedule and occurrence, safe conflict responses, and the full updated detail response. Compare the live OpenAPI and generated client with the approved route contract. |
| TC-07 | 1, 4–5 | Verify the precise local cutoff immediately before save and before commit with the fixed clock, half-open overlap, and stable key. Check the maximum-date horizon and late closing in the public QR paths. Cover structural replacement and metadata-only edits, including a case in which the nominal template overlaps but the actual saved window does not. |

## Verified SHA-256 fingerprints

| Input | SHA-256 |
| --- | --- |
| docs\features\backend-operations-followup\handoff-checklist.md | 3FAB44FD9E622259D81B62570240FFE9C96721DC1CAA9AFE49B333DFEEE00470 |
| docs/features/backend-operations-followup/spec.business.en.md | 51F05DE36C19D288A14E3E3C01DF95E946EBDDC07C1CCE0372BC274AD12D65B1 |
| docs/features/backend-operations-followup/spec.technical.en.md | A38315082AB06956487FA33F985D4DBBE3399A57722896923AF229EA6BD268C6 |
| docs/features/backend-operations-followup/plan.en.md | CFB28F5128DE33B09C9A3532C8041221AA81A003B97D739DF0803CECF0B61573 |
| docs/features/backend-operations-followup/approval-business.json | 755A4CBAB01011D673E39B01C559BFAF1CFE942174687E5A01387EDD2840C5C0 |
| docs/features/backend-operations-followup/approval-plan.json | 40DD1525C6B5964AE14C75F2FE7B2DAB224BBDEA49B449E6F7DA88F11235E3EE |
| docs/features/backend-operations-followup/analysis.md | 0C82764CC89B0F52C4DD21E35310D81A70EFBFB835218FDDA92237E487EA60DC |
| docs/features/backend-operations-followup/tasks.md | 6AE3F8E06EC665BCFD20EFA48140B42B1A671A9DE080BE45989D0E1182018C10 |
| docs/features/backend-operations-followup/scope-baseline.json | 60A7238A91BF9ED05856F987D28101B0E2D0B94A6DD3DDE4D32D08CF3E343AD5 |
| docs/features/backend-operations-followup/workflow.json | C937F2A6F1803B3FF9300EA78467526B0B63A2BB14EC0B3660625D19E13EC219 |
| workflow.project.json | 0718ED4AA4BE35933CFD4223C0037076480B551568A9A931119A1ABBA874BA58 |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| MAP.md | 9FF1197BAFFC860194EB17C93F6CC850AD0BA431FA5F11219621CC2FCC06FEDA |
| workflow/WORKFLOW.en.md | 47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| workflow/SKILLS.md | C14F59C3DFD644E64B3762D691AB56F7177498BF3E7AC1F2A1AEF2F89A0F40FF |
| workflow/PROFILES.md | 2354F13811F9BCAA2ECA1F522FB7CDB6C19629C0D9B207E3DF932A796297198C |
| workflow/ROUTING.en.md | 43259AC0630085B90E345FCA7E7CF04F21C54D0D3D05FDDFD032D36BF2523FA8 |
| docs/context/business/README.md | EC02AFA91F3D863599271CD9E6F32328C298C3ABB481BE50BC8438A7AF32F48C |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| .codex/agents/qa-test-engineer.toml | BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689 |
| .agents/skills/spec-driven-workflow/SKILL.md | 189589818DB78AAB75E013F6B643338099477DE5CD34EEEA0FAE418BC71C1040 |
| .agents/skills/csharp-api-template/SKILL.md | 6410C76381BC70BF7D06279DD77428A3428FB975A0B0F196441CCAE4F70E5C2A |
| .agents/skills/csharp-api-template/references/eymmanagement.md | D10A0EC9F998DC5B140B9D97DF3B099499C82380E2406F542815047DB8D5C0A9 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| .agents/skills/frontend-api/SKILL.md | BE644BE1E14F210FC91A1876AFBC88525A444ECB9A591DD17E7EFF4E9E856530 |
| src/EYMManagement.Web/openapi/README.md | B048DF55C3EF0BF6B5E419264B1472C7AD427FF7F8616093C87937F4E08E931B |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-foundational-thinking/SKILL.md | 008E640125A66A9985FBDC601127C71CA05C2CE02C7EE1CF1BF6C1E5221B617A |
| .artifacts/pstack-codex/plugins/pstack/skills/architect/SKILL.md | 158A00F72CA9A1A36775550528A04270D8B2ED29B61EC28D0E8271BE8643E0D5 |
| .artifacts/pstack-codex/plugins/pstack/skills/blast-radius/SKILL.md | 8F9EB264D5F92A7A9197B4ABCD531F52A08E32894FEE1B53FA6AB56C3E67C049 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-sequence-verifiable-units/SKILL.md | 25152F09D4EE2D0140D3A1A8A9D58EA2DE70CFD7AC1C799296D13296AE13F743 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
