# Stage 5 Checklist — Identity and role permissions, round 2

**Status** `PASS`

**Checkout** `D:/LongLe/Code/EYMManagement` at `6a6369124625cf52ec6993b0f51e0885b71cba69`

**Profile and reviewer** `spec-driven-workflow-mixed` · independent `qa-test-engineer` · Codex GPT-6.2 Sol Medium · [Identity permissions — QA Checklist recheck](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:bf61e651c79500714a0cb7bc10f4ee1081b61327b35efd92f401a722c0721de9). The coordinator made the Stage 4 revisions in [Check ASP.NET Core Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/a96f8698-2546-49df-85a7-520651b4eeb5). The handoff identifies `identity_spec` and `identity_plan` as the original author contexts and `identity_plan_review` as the separate Plan approver. This fresh QA context received the revised handoff and had no role in authoring or revising the inputs.

## Verified inputs

| Input | SHA-256 |
| --- | --- |
| docs/features/identity-role-permissions/spec.business.en.md | 79E3C98CDAA6429C25350F105C09869B4F88183A7DF413BA20D7E8241F09652E |
| docs/features/identity-role-permissions/spec.technical.en.md | 869E1763BC586AD4FFC03A7791C7D75A9D3F286E3EDD2D7DC47D070F1DA24027 |
| docs/features/identity-role-permissions/plan.en.md | 9394EB8AD7BA7F618DBC1584492DE00B7E59AE17358C1304D9601FC3E807D2F6 |
| docs/features/identity-role-permissions/approval-business.json | 04558A14309EE79993745FAD4044F43A3AC9D6245A8039A471F3B49F30AD6D7C |
| docs/features/identity-role-permissions/approval-plan.json | C9A8211A0DADF99C8E0D5CC54BCCA46BFED3860F0C2632205E26E324D6B37BD9 |
| docs/features/identity-role-permissions/analysis.md | 158AF629D9520D5FBA2646BDDEBDFE520D9058F93EB8BEE1B3D94BEA17572470 |
| docs/features/identity-role-permissions/tasks.md | A11859B152C6F711F9A66814B5C9E7447EF8737C78F01CCC0582370170F37909 |
| docs/features/identity-role-permissions/before-state.manifest.json | B3A0A4ECED46BF50A0DEF100510F825C026F11C90E795E8935152782B839B637 |
| AGENTS.md | A16C4A3CD2C7EF5313ABA97D09175C06D9C6904B269096D1CCE6941A7AD419BB |
| workflow/WORKFLOW.en.md | 0206F4ACD47A83F52E25499A97AD52560970F5005F2E354C33CFA0DABC63C45A |
| workflow/PROFILES.md | A888F963C2A9297C461D6A52420C141AFE98AD97DC7D1F481D0730E5F36E09D3 |
| workflow/SKILLS.md | 72EAAE2805797E78C5A08EA9A097CC4AEA846FF61EA07C81621E465A0621A19A |
| workflow.project.json | 464A290E128B0B08658CBA394B80EB11FE45D7C26B82B1B206F6706FD4E37B99 |
| .codex/agents/qa-test-engineer.toml | 57150E89985B35629EBAAD87907CCD02614D61BF5BA22D2DA917230B9A05D88B |
| docs/context/technical/README.md | AC9D55FD7C892129BEDD5B2748B3A89BEB7EC76B5766BFEB8D58FC46A496ED9D |
| docs/features/identity-role-permissions/handoff-checklist.md | A4C0D4968BAF39BD07C8D79C20708025AD7B4EE722F9A0B02FB98FACFE2D08A9 |
| MAP.md | 3DC198472E8C12B875F408D8D0515FCF4C2B246BDDAA8CA8A6EB9D4665473909 |
| workflow/templates/handoff-checklist.md | C867CBCF9D2771536FCA65CCDA1907BA128809C66DE03F730E4E945637B4FACB |
| workflow/scripts/Verify-Workflow.ps1 | 2271B70A9DA64A9139211B761E7927CFAAFDF5656A109342AD0EA634AA74D718 |
| docs/context/business/README.md | EC02AFA91F3D863599271CD9E6F32328C298C3ABB481BE50BC8438A7AF32F48C |
| .agents/skills/spec-driven-workflow-mixed/SKILL.md | 495FA1045B1F2F8CBC9E3707B5AE9CB66208838B064966BAAF4E2FD190612F91 |
| .agents/skills/spec-driven-workflow/SKILL.md | 3BA5ABE3AFA311F46228D32E4C70A17F348D35A8704CA242C9CD8D50615D05E9 |
| .agents/skills/using-superpowers/SKILL.md | 85AF870BCC6665786E71F4EAB09C10315550CD5FE4A843F77FC68101FE08F034 |
| .agents/skills/verification-before-completion/SKILL.md | EA52D15AABAF72BC6B558EFE2C126F161B53961090DDCD712000273BFE8C7B6C |
| .agents/skills/csharp-api-template/SKILL.md | 2A05C8D97FE707A81AC03682262FC0B79D266296CC16B1031A5D2FD37834EEC0 |
| .agents/skills/csharp-api-template/PLAN.md | BA07697479C4C2F1BC238FF17932E7F122227A6E6F035D49CBBB1E2BCD282E5C |
| .agents/skills/csharp-api-template/references/api.md | A36323719AE2028AB909DFFF7AEFC5C41C1B6846E4EFCBC9AC79B3AC0EF246E0 |
| .agents/skills/csharp-api-template/references/infrastructure.md | 61FD8C849456AB2A1B81F639FC0B0689494F9CC2505DA3771EFCED1E1A65DAB4 |
| C:/Users/Admin/.codex/skills/run-tests/SKILL.md | 7B9698BB5C1F172CA35695DC3B614957C2CB8BADF7B230A4B8118D173650FE2B |
| C:/Users/Admin/.codex/skills/graphify/SKILL.md | 522A9CCB66E0A920B8C65C478734A43A2E568FCE054E43D0D9C7E57E9805DABF |
| graphify-out/graph.json | 0AC9B847E586F5DA8890C20D3658FD247D22C924BACD6EA11BD19971B2D3658B |
| global.json | 03F3CF557E31930EDED970CB9DB2562C493970255CA800D8C9AA4630F7027BDD |
| tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj | CC09C836109825D2A241D2EEE98AB8DE19F7A382CE7B17F89252911865A86AEA |
| docs/features/identity-role-permissions/checklist-report-round-1.md | BDD3E0F2AAE14683069917F89332AF28B428D5DA37E3E3B440B3B7BFFAFDA90C |

## Verification evidence

- Current approval check ran under PowerShell 7.6.11 with `-NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckApprovals identity-role-permissions`. It exited 0 with `CheckApprovals passed for identity-role-permissions.`
- All handoff fingerprints and the archived report fingerprint matched. Compared with round 1, Tasks and the handoff have new hashes. The approved specs, Plan, approval records, Analysis, workflow inputs, runner and baseline manifest retained their verified hashes.
- Expanded the U01–U05 paths and test ownership table and matched all 57 paths to the manifest. All 28 existing paths matched the recorded working-tree SHA-256 and HEAD blob. The 29 planned additions remained absent at HEAD and in the checkout. Git status for `src/`, `tests/`, and `global.json` was clean.
- Reused the [round 1 report](checklist-report-round-1.md) for the unchanged source inspection, criterion evidence and the full LocalDB VSTest baseline. The configured scope still includes `global.json`, the test project and `Acceptance/`, covering both suites assigned to the revised checks. Round 1 ran the command below on .NET SDK 10.0.405. Exit code 0, with 471 passed, 0 failed and 0 skipped in 4 m 9 s. Round 2 verified that this evidence still applies to the same source and test state.

  ```powershell
  dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
  ```

## Criterion review

Source entries refer to the criterion IDs in the frozen [business spec](spec.business.en.md) or [technical spec](spec.technical.en.md). Each result evaluates planned evidence. The baseline suite exercises the pre-feature application.

| Source | Plan and task coverage | Behavior to verify | Result |
| --- | --- | --- | --- |
| Business AC-01 | Plan 1–3 · U01/U02/U04 · AccessMigration and IdentityAccess | First startup creates one Administrator membership and all 23 exact grants. The account signs in and completes an administration operation. | PASS |
| Business AC-02 | Plan 2 · U02 · AccessMigration | A restart preserves changed grants, account credentials and memberships. Exercise the original login and compare persisted state after restart. | PASS |
| Business AC-03 | Plan 2–3 · U02/U04 · IdentityAccess | Registration succeeds and a subsequent login gives the new account an authenticated session with no roles or effective catalog grants. | PASS |
| Business AC-04 | Plan 2–3 · U02/U04 · IdentityAccess | Invalid input, role or grant fields, and a case-insensitive duplicate are rejected. Compare the existing accounts, memberships and grants. | PASS |
| Business AC-05 | Plan 3 · U03/U04 · IdentityAccess | Use the bearer returned by the live login to access a protected HTTP route as the expected account. | PASS |
| Business AC-06 | Plan 3 · U03/U04 · IdentityAccess | Unknown username and wrong password yield the same generic rejection and no credential. | PASS |
| Business AC-07 | Plan 3 · U03/U04 · IdentityAccess | Anonymous and ordinary sessions receive the appropriate challenge or denial for all five mutations. Malformed input and valid unknown targets produce no protected disclosure or write. | PASS |
| Business AC-08 | Plan 2–3 · U02/U04 · IdentityAccess | A newly created role can be assigned but confers no grant. A case variant cannot create a second role. | PASS |
| Business AC-09 | Plan 2–3 · U02/U04 · IdentityAccess | Repeat and overlap assignment and grant requests, then verify one persisted membership and grant and the intended effective access. | PASS |
| Business AC-10 | Plan 2–3 · U02/U04 · IdentityAccess | Unknown user, role and well-formed key targets fail with no partial membership or permission changes. | PASS |
| Business AC-11 | Plan 4 · U05 · Authorization | For every catalog method, compare a non-Administrator with the exact grant against a session with only a different valid key. Verify the authorized operation reaches its expected domain outcome. | PASS |
| Business AC-12 | Plan 4 · U05 · Authorization | Missing grant and missing, unknown or duplicate declarations deny access through the mandatory policy. A denied request cannot disclose binding or resource details or mutate the record. | PASS |
| Business AC-13 | Plan 3–4 · U03/U04/U05 · IdentityAccess and Authorization | Anonymous callers and a genuine issuer-signed retired JWT receive a 401 on protected administration and catalog requests. Verify no protected data or writes. | PASS |
| Business AC-14 | Plan 4 · U05 · Authorization | A committed revoke denies the next request using the original session. Restoring the grant restores access with that same session. | PASS |
| Business AC-15 | Plan 4 · U05 · Authorization | Removing one role's matching grant preserves access through the other role. Removing both denies the same session. | PASS |
| Business AC-16 | Plan 3–4 · U04/U05 · IdentityAccess and Authorization | An Administrator whose exact grant was revoked is denied the catalog operation and retains the authority to restore the grant. | PASS |
| Business AC-17 | Plan 1–2 and 4 · U01/U02/U03/U05 · Persistence suites | Verify the authenticated account ID in persisted creation and update fields and unchanged historical creation attribution. | PASS |
| Business AC-18 | Plan 3–4 · U03/U04/U05 · IdentityAccess and HttpContract | Inspect actual response bodies and logs for safe texts and omission of sensitive values. Verify local correlation across the problem response and log sinks. | PASS |
| Technical TC-01 | Plan 1–2 · U01/U02 · AccessMigration | Verify additive upgrade, legacy data, committed restart, concurrent bootstrap and rollback. With no bootstrap marker, a normalized username collision stops startup before listening and preserves the existing account, credential state and memberships without seeding Administrator state. | PASS · CL-01 resolved |
| Technical TC-02 | Plan 2–3 · U02/U03/U04 · IdentityAccess and HttpContract | Verify casing, input, lockout, expiry and account state. A failed session save produces no credential. Successful issuance stores only the committed digest, authorizes through the bearer header, rejects query-only and cookie-only credentials, and returns `no-store` on the login and user registration responses. | PASS · CL-02 resolved |
| Technical TC-03 | Plan 2–4 · U02/U04/U05 · IdentityAccess | Verify the five administration routes with current membership, including after a catalog grant is lost. Assert real SQL state after concurrent, repeat and invalid requests. | PASS |
| Technical TC-04 | Plan 3–4 · U03/U04/U05 · Authorization | Exercise the whole method/route matrix, exact key isolation, fail-closed behavior under the actual policy, early denials and retired issuer rejection. | PASS |
| Technical TC-05 | Plan 2 and 4 · U02/U05 · Authorization | Reuse the bearer across committed grant changes and verify a second host's decision on the shared database. Check overlapping grants and the Administrator case. | PASS |
| Technical TC-06 | Plan 1–4 · U01/U02/U03/U04/U05 · Persistence, IdentityAccess and HttpContract | Assert actor attribution and legacy audit values in SQL. Use real error and request log events to verify safe output and correlation independent of a caller-supplied identifier. | PASS |

## Recheck of round 1 findings

- **CL-01 resolved.** U02 and `AccessMigrationTests.cs` specify an existing ordinary account with the same normalized username and no bootstrap marker. Startup must stop before listening. The before-and-after comparison covers the original account ID, credentials and role memberships and the absence of a new account, built-in role marker, Administrator membership and grants. This exercises the collision branch independently of the post-write rollback and completed-bootstrap restart cases. [Tasks](tasks.md#targeted-verification)
- **CL-02 resolved.** U03 and `IdentityAccessTests.cs` cover a session persistence failure that yields no credential or cookie and leaves no usable committed session. The success case observes the expected digest from a separate SQL connection and exercises live authorization with the returned bearer. Using the same live token isolates the transport rule in the query-only and cookie-only rejection cases. U04 specifies distinct `Cache-Control: no-store` assertions on successful login and registration. Each check protects a separate observable outcome or persisted security property. [Tasks](tasks.md#targeted-verification)

Both Stage 4 findings are closed. Stage 5 passes for the exact inputs above and the feature can proceed to Stage 6 Test.
