Status: PASS

# Hard Checklist for retiring legacy Access login

- Stage 5, Hard mode, Codex profile. Checkout: `D:/LongLe/Code/EYMManagement`.
- Independent QA chat: Codex `01a2bf91-9c62-7173-b6c5-32c471b4b9c7`, T3 `mcp:launch:ea7c73ae2e730e3ae47f590258a2ed8ec4f00221f0944d086a0ece7df7a8494d`. Effective runtime: GPT-6.2 Sol, low effort.
- Plan author: sending coordinator, T3 thread `6c87fa47-2716-43af-a2df-caf5ae99c9d9`. Recorded independent Plan approver: `/root/tech_lead_legacy_resume`. This QA context had no role in authoring the frozen inputs.

## Input integrity

All 16 frozen fingerprints matched the checkout. The 35 unique authorized paths matched the 35 manifest entries by name. All 29 recorded file hashes and all six recorded absences matched. The six absent paths are the new attendance client and model files. Existing OpenAPI and generated index files shared by the two changes are in scope.

`CheckApprovals` exited 0 on PowerShell 7.5.4 and validated both approval records against the English inputs. The PowerShell 7.4.13 attempt failed with `Invalid business approval digest` against the same bytes. The check was repeated with 7.5.4 using the repository verifier as written. Approval provenance is recorded in the artifacts and remains for the coordinator to confirm in the originating contexts.

## Criterion review

| Criterion | Source | Plan and tasks | Behavior to verify | Result |
|---|---|---|---|---|
| AC-01 | Business spec | T1, T3 | Correct credentials posted to the retired route return 404 with no credential or cookie. | Covered |
| AC-02 | Business spec | T1, T4 | Live contract and regenerated client expose renewable operations and omit standalone login. | Covered |
| AC-03 | Business spec | T1–T3 | A still-valid historical standalone bearer receives 401. The same account signs in again and can use the protected endpoint. | Covered |
| AC-04 | Business spec | T1–T4 | Eligible renewable bearers authorize protected requests. Preserve permissions, refresh, replacement and logout outcomes. | Covered |
| AC-05 | Business spec | T1, T3 | With both settings unset, sign-in issues no credential. The runbook states the HTTPS origin and epoch prerequisites. | Covered |
| AC-06 | Business spec | T1–T3 | Rejecting historical credentials preserves both session record types, the schema and migration history. | Covered |
| TC-01 | Technical spec | T1, T3 | Observe 404 and no session row or cookie with configured and disabled renewal. | Covered |
| TC-02 | Technical spec | T1, T4 | Inspect actual Development OpenAPI for the retired path and retained current methods, then verify live snapshot and Orval drift independently. | Covered |
| TC-03 | Technical spec | T1–T3 | Compare the historical signed bearer with an authorized renewable bearer at the same API. Preserve negative account, family validity and JWT cases and verify the historical row survives. | Covered |
| TC-04 | Technical spec | T1–T4 | Preserve prepared and fixed-cookie behavior, targeted renewable logout, unrelated session survival, and no credential publication on failed writes. Check familyless logout ineligibility and row preservation. | Covered |
| TC-05 | Technical spec | T1–T3 | With both settings missing, startup succeeds and current sign-in returns 403 without a cookie or token. Preserve startup rejection of invalid or partial settings. | Covered |
| TC-06 | Technical spec | T1–T3 | Exercise historical migration fixtures and compare protected schema and migration paths with the baseline. | Covered |

The proposed checks observe user-visible status, credentials, protected access, persisted effects and the published contract. Runtime path absence is paired with retained operations to catch an unavailable or empty document. The valid renewable control prevents the JWT rejection tests from passing through a common broken fixture. The disabled-configuration regression and the historical migration ledger serve distinct failure modes. Record the retired route, historical bearer and live OpenAPI red failures in Stage 6 and distinguish them from existing behavior that already passes.

## Scope and feasibility

The shared fixture and direct caller changes account for the current route and the store interface consumers, including the replacement test decorator and the lookup failure fake. The companion HTTPS TestServer can issue a bearer for the separate HTTP workbook listener when they share the disposable database and JWT and epoch settings. The HTTPS login parity fixture keeps the relevant Kestrel transport assertions. The approved boundary excludes migrations, persistence-model changes and data cleanup.

The CI workflow currently starts an HTTP Development API and acquires its smoke-test token from the legacy route. T4 covers the actual callers. Its HTTPS listener, canonical Origin and process-scoped CA plan supports the curl readiness check and the Node sign-in, snapshot and smoke requests. Snapshot regeneration includes the separately identified attendance drift. Stage 6 and implementation still need their executable evidence.

All nine tracked overlapping locks passed `CheckTestLock` before edits on PowerShell 7.5.4. They cover `assign-catechist-to-account`, `catalog-excel-openapi-followup`, `catechist-attendance`, `catechist-classroom-excel`, `current-academic-year`, `excel-import-export`, `jwt-identity`, `lesson-scheduling` and `web-login-and-access`. T2 preserves their configured commands and scopes and routes any changed candidate to QA. The new lifecycle lock and any affected replacements need separate QA approval in Stage 6.

## Blocking issues and return stage

None. Stage 6 may begin on the reviewed inputs.

## Verified fingerprints

| Input | SHA-256 |
|---|---|
| `docs/features/retire-legacy-access-login/spec.business.en.md` | `02AA828CE6EBA4366A11DE23935BE9095365F11D40E280DCFBC4D93C9183CDAE` |
| `docs/features/retire-legacy-access-login/spec.technical.en.md` | `6C9F1592A6E05A29A95DCE40A15623F0E5D13E058D0F9800CEC7D456BD98327A` |
| `docs/features/retire-legacy-access-login/plan.en.md` | `BC5620B9CEB426F8FF85D0BDFD1407FFDAD9A22B64BE567A3C6414129408C0C2` |
| `docs/features/retire-legacy-access-login/approval-business.json` | `56664772F7B5681824CB1882010CEFC318B2B932B1888CF71D6BF69E158973CF` |
| `docs/features/retire-legacy-access-login/approval-plan.json` | `67E39162BE811A4FA0E5B7E1502AA988B184F1D8B95FCB2DBE94C6E703A48147` |
| `docs/features/retire-legacy-access-login/analysis.md` | `C04573C1642293EEDD4495F5F0A317555E4F46FDCA80A56DCB1F0E181E0ABA3C` |
| `docs/features/retire-legacy-access-login/tasks.md` | `D4FDFD0FE973169C84165C6D68AFFD2DF26BC6446051867FF22AEECB49C433C9` |
| `docs/features/retire-legacy-access-login/review-before.json` | `9D5C5EE8C3E52ED45FFB7D9587842EC0C7C84A39039BB73E0459423CA6BEFC22` |
| `AGENTS.md` | `0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269` |
| `workflow/modes/HARD.en.md` | `1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319` |
| `workflow/PROFILES.md` | `2354F13811F9BCAA2ECA1F522FB7CDB6C19629C0D9B207E3DF932A796297198C` |
| `workflow/SKILLS.md` | `C14F59C3DFD644E64B3762D691AB56F7177498BF3E7AC1F2A1AEF2F89A0F40FF` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `docs/context/technical/README.md` | `699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7` |
| `.agents/skills/frontend-api/SKILL.md` | `BE644BE1E14F210FC91A1876AFBC88525A444ECB9A591DD17E7EFF4E9E856530` |
| `src/EYMManagement.Web/AGENTS.md` | `F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A` |



| Additional input | SHA-256 |
|---|---|
| `docs/features/retire-legacy-access-login/handoff-checklist.md` | `1D875811085380CFC3BB46BB988E10E45186F699A4E67032FA1303B958AD8A7D` |
| `workflow/scripts/Verify-Workflow.ps1` | `640614B3B1753D32638F91C54993B78670C183ECED91D80C88546A3CFE373F79` |
| `.artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md` | `7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4` |

Pstack revision: `270c71fa27e0f5128a073424e3e6fe3042606555`.
