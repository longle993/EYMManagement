Status: PASS

# Hard Stage 5 Checklist recheck — Backend operations follow-up

Independent QA context: [Checklist recheck — Backend operations follow-up](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:6cd297adde54e40282d0f97a97a788c16a512272e5add1a6d22372e04a15c79b)  
Coordinator and revised plan artifact author: [Find Unimplemented Backend Functions](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/1913a21f-c916-47f7-96b9-1c6aa0234c58)  
Role: qa-test-engineer. Profile: Codex. Model: GPT-6.2 Sol, medium reasoning. T3 identifies the current chat as a separate top-level project chat on its first run, distinct from the coordinator and the archived Checklist context.

## Disposition and verification

- The Stage 2 and Stage 4 return for TC-01 and AC-02 is resolved. The approved technical spec and plan place the HTTPS metadata check after authorization and before endpoint binding, preserve typed HTTPS JSON and its OpenAPI schema, and define the safe 403 response. Task 2 links that behavior to the HTTP comparison, cache policy, credential omission, and credential/session read-back. No Checklist blockers remain.
- Verified the handoff SHA-256 and all 32 declared inputs, including the archived first report. Ran `workflow/scripts/Verify-Workflow.ps1 -Action CheckApprovals -FeatureId backend-operations-followup` with PowerShell 7.5.4. It exited 0. `CheckMode` exited 0 and returned Hard / Checklist. The approved plan record identifies revision digest `26B5D63A02213F44792BF8D91B9BE71DA1C9E7D194F4BFB9C6F5417FF0421363`.
- Checkout `main` is at `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. All 60 authorized paths match the Tasks list and their original hashes or explicit absences. The revised guard fits the existing authorized API and test paths. The pre-existing generated-client edits and TypeScript build output are outside those paths.
- Compared the revised English artifacts with the archived finding and current source. The scoped Graphify result helped locate the shared problem writer. Direct source inspection supplied the current pipeline and fixture evidence. The archived scope, blast-radius and verification conclusions carry forward for the unchanged criteria. The revised artifacts leave their criterion contracts and test intent intact. AC-01's transport-adjacent authorization coverage still applies.

## Transport and behavior evidence

- `src/EYMManagement.Api/Access/AccessEndpoints.cs:31` applies the Administrator policy on the route group. `src/EYMManagement.Api/Program.cs:137–161` already places authentication and authorization before endpoint execution and has a pre-endpoint middleware slot. An endpoint metadata check there can reject insecure requests before the typed delegate. The session login's typed binding precedes its handler-level secure-transport check in `AccessSessionEndpoints.cs:73,267,573`, which is the ordering the revised plan corrects for reset.
- The existing Access cache hook in `Program.cs:107–119` adds `Cache-Control: no-store`. The status-code middleware in `Program.cs:138` and `CatalogProblemHandler.cs:50–64,147–148` provide the standard `application/problem+json` 403 with code `forbidden`. `Program.cs:43` enables binding exceptions and `CatalogProblemHandler.cs:34` maps a malformed typed JSON request to a safe binding error.
- The existing client factory can issue a bearer credential over HTTPS and send an authorized request to either scheme with redirects disabled. See `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs:374–386`. `ChildExcelTransportTests.cs:868,1414–1422` demonstrates captured framework logs and an observable server-side body probe. `CatechistAttendance/AttendanceContractTests.cs:272–279` demonstrates capturing the API's Serilog sink. `Program.cs:130–134` emits a route-template/status event that can confirm the request was captured before checking for the synthetic password.
- The planned malformed-body pair detects the original ordering defect by requiring HTTP 403 and HTTPS 400 for the same payload. At Stage 6, a read probe with an HTTPS positive control can also catch an early read that discards the body and still returns 403. Check the response body and captured request diagnostics for the synthetic secret, pair rejection with existing credential/session read-back, and check successful reset and session invalidation through the public endpoints. Use an HTTPS JSON control with valid credentials for the success case and verify the generated schema separately.
- Stage 5 reviewed test intent and feasibility. The runner and feature tests are planned Stage 6 work. Review their exact command, scope, executable assertions and expected baseline outcomes before any QA lock decision. Carry forward the archived requirement to verify that the runner exercises the named migration and vocabulary assertions.

## Criterion coverage

AC-02 and TC-01 are rechecked. The other rows carry forward the verified first-round coverage. Task numbers refer to `tasks.md`.

| Criterion | Tasks | Planned observation and Checklist finding |
| --- | --- | --- |
| AC-01 | 1–4 | Denied anonymous, stale-session and missing-grant requests for the new methods. Compare responses across known and unknown targets and read back unchanged state. Confirm the exact enrollment action and schedule update grant. |
| AC-02 | 1–2 | Rechecked. After rejected HTTP, verify that the existing password and session still work. After an empty HTTPS 204, sign in with the replacement, reject the old password, and reject pre-reset bearer sessions and renewals. Check responses and captured logs for the absence of the synthetic password. |
| AC-03 | 1–2 | Exercise retired account sign-in and existing sessions. Read a protected operation with only the retired grant and with an independent active grant. Verify normalized names remain reserved and the account's historical catechist link and audit rows remain. |
| AC-04 | 1–2 | Remove, repeat and reassign membership, then check effective access. Exercise both account retirement and membership removal when a final active Administrator would be lost. Check built-in role protection, competing removals and a queued assignment or grant after the actor loses authority. |
| AC-05 | 1, 3 | Read the same data as all-years and current-only actors. Check scope before count and paging and compare out-of-scope mutation responses with unknown targets. Read back intact state. Verify the live check under a queued year or grant change. |
| AC-06 | 1, 3 | Repeat same-class enrollment, reject a different class in an occupied year, allow a separate year, transfer atomically, and reject the stale placement ID even after a transfer away and back. Verify the live row and archive after a failed transfer. |
| AC-07 | 1, 3 | Verify both single and bulk child and classroom deletion paths. A mixed bulk request leaves every member intact when blocked. Repeating withdrawal preserves the original archive and a subsequent placement. Check successful deletion when the remaining dependencies permit it. |
| AC-08 | 1, 4 | Edit a future occurrence after its first sibling has started. Assert the same key, literal new hours, unchanged siblings, and updated schedule detail and QR availability. |
| AC-09 | 1, 4 | Reject cancelled, started, QR-opened, manually attended, QR-attended and overlapping targets. Assert unchanged occurrences and attendance. Exercise the current and proposed bounds independently, equality at cutoff, and a valid adjacent window. |
| AC-10 | 1, 3–4 | Observe one surviving placement under competing writes and verify safe parent deletion ordering. Exercise attendance-first and schedule-first commit orders and a competing schedule write. Assert actual committed placement, times and attendance keys. |
| TC-01 | 1–2, 5 | Rechecked. An authorized HTTP request with deliberately malformed JSON gets a safe 403 with code `forbidden` and no-store. Matching HTTPS reaches typed binding and fails with 400. A server-side read probe can also verify zero HTTP application body reads with positive reads on HTTPS. Verify the typed OpenAPI body, validation, missing and inactive targets, credential omission, and empty no-store HTTPS 204. |
| TC-02 | 1–2, 5 | Verify known idempotent and unknown target responses, the two protected 409 codes, reactivation through membership PUT, inactive-target assignment and grant/revoke rejection, and corresponding route metadata. |
| TC-03 | 1, 3, 5 | Verify child, classroom and academic-year filters, deterministic paging, totals calculated after scope, active-only response IDs, empty out-of-scope results, scope header and no-store. |
| TC-04 | 1, 3, 5 | Assert placement bodies and IDs for enroll and transfer, 204 and exact ID semantics for withdrawal, and literal validation, scope and conflict outcomes. Verify cross-year and same-class transfer handling and replacement rollback. |
| TC-05 | 1, 3, 5 | Confirm `resource_in_use` for live-enrollment references and bulk atomicity. Confirm archived history survives permitted deletion. Verify the new schema from empty and legacy databases. |
| TC-06 | 1, 4–5 | Cover date and time binding, absent schedule and occurrence, safe conflict responses, and the full updated detail response. Compare the live OpenAPI and generated client with the approved route contract. |
| TC-07 | 1, 4–5 | Verify the precise local cutoff immediately before save and before commit with the fixed clock, half-open overlap, and stable key. Check the maximum-date horizon and late closing in the public QR paths. Cover structural replacement and metadata-only edits, including a case in which the nominal template overlaps but the actual saved window does not. |

## Verified SHA-256 fingerprints

| Input | SHA-256 |
| --- | --- |
| docs/features/backend-operations-followup/handoff-checklist.md | AADE147A585034718E98226D94BDC750FEBE230FE9FA3F0F0AA7ABBE74035EC5 |
| docs/features/backend-operations-followup/spec.business.en.md | 51F05DE36C19D288A14E3E3C01DF95E946EBDDC07C1CCE0372BC274AD12D65B1 |
| docs/features/backend-operations-followup/spec.technical.en.md | C2CC375824477AFD24AF84B61DBB52F482C05B09AA58C243E258C7C867AA5ED2 |
| docs/features/backend-operations-followup/plan.en.md | BAA479C34437135161C3DBAB79337BF62E10692011CA427123AB66541EB7B99A |
| docs/features/backend-operations-followup/approval-business.json | 755A4CBAB01011D673E39B01C559BFAF1CFE942174687E5A01387EDD2840C5C0 |
| docs/features/backend-operations-followup/approval-plan.json | CFAD59AB7DC1B7A5481C09B00411BDC6628F729899D8B94D61F479B1828CD073 |
| docs/features/backend-operations-followup/analysis.md | 339380F8402AE39B19361C56FEA78F5D35654951E473281C0B57061CB1ADDDBB |
| docs/features/backend-operations-followup/tasks.md | 09E4E589AC5072E604F7407D638F19C6506D58576C12F78552B8F66E6B1C6924 |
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
| docs/features/backend-operations-followup/checklist-report-round-1.md | 864A98D7EC807D732252D1273F77B45CAEB996BD6557D46DD04F1F67DDCD716F |
