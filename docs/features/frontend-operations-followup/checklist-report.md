Status: PASS

# Checklist report — Frontend operations follow-up, round 3

Hard · Stage 5 · Codex · Independent QA Test Engineer

- Gate context [Frontend operations checklist recheck](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:3e6b5d565c0ba68dd288741bfec6eafd47fb2802f24c8a77e1e2cb2c6d344762). The T3 client lists this as a top-level project chat. Its first message came from the [coordinator and author context](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/0c7f3cb6-70ed-40a5-af9a-16e1cc83de6c) and supplied the current handoff path and digest. This is distinct from the [round 2 gate context](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:398fa993d088ae0ea2644926ed32c3b8cd279b9d08842fe01ef93fcb35f933c2). The interrupted runs resumed in this same chat with that handoff.
- Checkout `D:/LongLe/Code/EYMManagement` at `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. The authorized path block and baseline manifest contain the same 160 paths. All 136 original file hashes match and all 24 planned additions are absent.
- `CheckApprovals frontend-operations-followup` exited 0 under PowerShell 7. The English business and plan approval fingerprints match. All 25 method and path pairs in the technical inventory exist in the frozen OpenAPI snapshot. A focused Graphify query did not identify the role picker callers. Direct source inspection confirmed the 100-result cap in Roles and Assign Role, the Dashboard count dependency, and the enrollment and access endpoint mappings.
- Proposed Test command `pnpm --dir src/EYMManagement.Web test:acceptance`. The package scripts and runner configs include the Vitest unit, component and offline contract suites and the default Playwright suite. The pinned Node 22.22.2 and pnpm 10.32.1 were verified using the local Node binary and Corepack shim. The isolated backend credential-session check is separate evidence. Test execution and lock approval belong to Stage 6. This verdict covers test intent.

## Criterion review

AC rows refer to [the English business spec](spec.business.en.md). TC rows refer to [the English technical spec](spec.technical.en.md). P and T refer to [the plan](plan.en.md) and [Tasks](tasks.md).

| Criterion | Plan / task | Observable behavior to verify | Result |
|---|---|---|---|
| AC-01 | P1/P3/P7, T1/T3/T7 | Later pages show server results. A late search reply leaves the new results intact and an authorized off-page selection stays usable. | Covered |
| AC-02 | P3, T3 | Default year, permitted alternate year and classroom entry show a verified year's assignments. Invalid context gives guidance and withholds rows. | Covered |
| AC-03 | P5/P7, T5/T7 | Both role surfaces can act on a role beyond 100. The second QR candidate produces the chosen lesson's confirmed check-in and workbook choices retain existing browser coverage. | Covered |
| AC-04 | P2, T2 | Detail and edit reflect the selected live record. A failed detail read disables saving. | Covered |
| AC-05 | P2, T2 | An off-page current year appears. No current year and failure have distinct states. Authorized details and Dashboard show the exact total and rows omit counts. | Covered |
| AC-06 | P2, T2 | One or multiple selected records use their respective endpoints. Success updates the list and dependency conflicts preserve affected rows. | Covered |
| AC-07 | P4, T4 | Classroom and child detail page their own authorized active enrollments. Partial label access retains permitted rows. | Covered |
| AC-08 | P4, T4 | An eligible enrollment appears in both authorized views. A repeat leaves one active row and a different classroom requires explicit transfer. | Covered |
| AC-09 | P4, T4 | Transfer replaces the source in both active views, a stale source refreshes the views, and withdrawal removes the selected row from active results. | Covered |
| AC-10 | P5, T5 | The Vietnam month and filters return the intended register rows, including QR entries. Opening a row shows the exact check-in. | Covered |
| AC-11 | P5, T5 | A backfill appears in the lesson month at the submitted second. Two distinct seconds open independently and a duplicate or invalid time preserves existing rows. | Covered |
| AC-12 | P5, T5 | Correction preserves check-in identity and changes its time. Deletion affects only the selected record. Stale writes surface failure. | Covered |
| AC-13 | P6, T6 | An eligible later occurrence remains editable after the series starts. Its fixed date and sibling hours are preserved and its QR data reflects the update. | Covered |
| AC-14 | P6, T6 | Attendance, overlap, cancellation and cutoff cases preserve saved hours. A recurrence change warns about replacement and a permitted series edit preserves the override. | Covered |
| AC-15 | P7, T7 | Mismatch blocks dispatch. A confirmed HTTPS reset clears both fields without credential exposure. Isolated backend verification proves target-session invalidation and new sign-in. | Covered |
| AC-16 | P7, T7 | Confirmed account, custom role and membership changes affect the selected target. Refreshed access retains grants inherited from another role. | Covered |
| AC-17 | P7, T7 | Self-actions warn and end or refresh the initiating session. Protected-role and last-Administrator conflicts preserve access. | Covered |
| AC-18 | P4/P5/P7, T4/T5/T7 | Denied labels retain authorized rows with safe fallback text. Scope changes clear stale data and an unconfirmed write blocks replay until reconciliation. | Covered |
| TC-01 | P1/P3/P7, T1/T3/T7 | Page and Load more requests use supported filters. Later results, exact-ID label hydration, and authorized selection retention remain visible. | Covered |
| TC-02 | P3, T3 | Only a verified year can load assignments. Direct URLs and classroom-derived scope exercise both permitted and denied entry. | Covered |
| TC-03 | P2, T2 | Fresh detail replaces stale values. Counts use the scoped total. A year change prevents dispatch from the old classroom editor. | Covered |
| TC-04 | P2, T2 | Singleton and bulk requests target the captured selection. Scope changes prevent dispatch and conflicted rows remain visible. | Covered |
| TC-05 | P4, T4 | Both parent entries load scoped pages. Exact enrollment IDs produce the expected replacement or withdrawal, with refresh after stale transfer. | Covered |
| TC-06 | P5, T5 | Fixed-clock cases verify the six-digit month, local seconds and exact check-in identities. Correction sends time only and invalid writes preserve prior state. | Covered |
| TC-07 | P6, T6 | A dated time-only update preserves siblings and handles midnight clamping, existing seconds and both QR cutoffs. An allowed series edit retains its override. | Covered |
| TC-08 | P7, T7 | Stable targets and safe conflict handling preserve access. The real browser reset form tests secure dispatch, clearing, exposure, redirect refusal and replay. | Covered |
| TC-09 | P7, T7 | The initiating session ends or refreshes. An older access read cannot restore a revoked grant and a replacement login remains usable. | Covered |
| TC-10 | P1–P5/P7, T1–T5/T7 | Permission editor grants, denied label reads and stale results have visible outcomes. A committed transfer with a lost response reconciles before another write is available. | Covered |

## Prior findings and disposition

| Finding | Evidence in the current candidate | Result |
|---|---|---|
| Q-01 | T5 exercises the second QR candidate through confirmed check-in. Existing classroom and child browser suites retain the workbook regressions. | Resolved |
| Q-02 | T5 creates two separately openable records within one minute and checks that an exact duplicate leaves both unchanged. | Resolved |
| Q-03 | T6 tests a clock between proposed and stored QR openings and checks persisted hours. A separate permitted series edit reopens the dated detail and proves override preservation. | Resolved |
| Q-04 | T7 routes the actual reset form and Fetch transport through a synthetic HTTPS fixture and observes clearing, exposure, redirect refusal and replay. The isolated backend check covers session invalidation. | Resolved |
| Q-05 | T4 applies the transfer before dropping the response, observes unconfirmed feedback and retry suppression while revalidation is held, then verifies the reconciled views. | Resolved |
| Q-06 | The current candidate launched in a fresh top-level chat. The first message identifies this unchanged handoff and its SHA-256. | Resolved |

All 28 criteria have proposed outcome evidence. There are no blocking findings. Stage 6 may proceed for this candidate.

## Verified inputs


| Input | SHA-256 |
|---|---|
| `docs/features/frontend-operations-followup/checklist-handoff.md` | `EE19C43F82745D74D88AF17644004A8EA2709D8E8EA6CA4C99ADF5C570F75278` |
| `docs/features/frontend-operations-followup/checklist-report-round-2.md` | `DD0ECB8C30024DC7C677096B070F6C0790F807CF941C1986BFCD3F1795DD4C52` |
| `docs/features/frontend-operations-followup/spec.business.en.md` | `C151317D94AE3AE7988D93B9FBF6FD0152F082F24C9A3D876813AE3B8750C987` |
| `docs/features/frontend-operations-followup/spec.technical.en.md` | `4DB7C07BF055F43D893F5739F154F4B9B38778D378E3142895F7D7A8D86A396F` |
| `docs/features/frontend-operations-followup/plan.en.md` | `AB33E99355C23B540C03508E50016296E1AD64692410A232D42922DEFFBD3753` |
| `docs/features/frontend-operations-followup/approval-business.json` | `03FE316D81A8C480AF5D645AB71BBAE1B3090010F4368D73B9971C4BF9CC22C4` |
| `docs/features/frontend-operations-followup/approval-plan.json` | `E7B7C66A92F790CBC97C40002775263C07B14C475B02B436872FE758A4793FCB` |
| `docs/features/frontend-operations-followup/analysis.md` | `0889E5BCDCDBD23C813AB4918A07C879635E5D8250544D9E69EA4BFEEBFC851A` |
| `docs/features/frontend-operations-followup/tasks.md` | `F165F24D2433763157B25D14E40F57F5660C8422699D0D80839DB590BF319DAC` |
| `docs/features/frontend-operations-followup/baseline-paths.json` | `360EAEF724C246C00882FFB66FDDC371C08261934BE6907E5FA682E9A0E2328B` |
| `docs/features/frontend-operations-followup/workflow.json` | `47CFB4B6B9624B68FFF9E58635A9D1CDD9D24FFDA18D2363F9767FCF3BA152AD` |
| `workflow/modes/HARD.en.md` | `1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `docs/context/technical/frontend.en.md` | `690339EE7DCE9D3E7AF1334EC60BFF8E479DF3BB293E9EC4F81001C9EABEAA16` |
| `src/EYMManagement.Web/AGENTS.md` | `F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A` |
| `design-system/eymmanagement/MASTER.md` | `6640FC43E0E522160D51AA09371D01607FC3D0B9692210D0F9C321EB84D01BAD` |
| `.agents/skills/frontend-api/SKILL.md` | `BE644BE1E14F210FC91A1876AFBC88525A444ECB9A591DD17E7EFF4E9E856530` |
| `src/EYMManagement.Web/openapi/v1.json` | `E58F40637910B6D0466A4FFB7C05FAACEFADFE67E7A2BBAE76BA011159ACD927` |
| `src/EYMManagement.Web/src/services/generated/child-enrollments/child-enrollments.ts` | `411659B923F4165C93041C54F92C14012A59D358F9B689E90BBEA83FF5F484CB` |
| `src/EYMManagement.Web/src/services/generated/academic-years/academic-years.ts` | `CBC17CF03025C31E44B55868F8AA0C03B553C5A98E850C4B9F33EE9561CA4FE7` |
| `src/EYMManagement.Web/src/services/generated/access/access.ts` | `3CFD583B091DCD8E8780550E3C95A68909478592B6634A98C6760F2E3DD64FC9` |
| `src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts` | `B28BCEC20754DDDDCD65BC558BB297B3EE999F41F588B3184B34F412CE5ED1FF` |
| `AGENTS.md` | `0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269` |
| `MAP.md` | `9FF1197BAFFC860194EB17C93F6CC850AD0BA431FA5F11219621CC2FCC06FEDA` |
| `workflow/WORKFLOW.en.md` | `47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E` |
| `workflow/PROFILES.md` | `2354F13811F9BCAA2ECA1F522FB7CDB6C19629C0D9B207E3DF932A796297198C` |
| `workflow/SKILLS.md` | `C14F59C3DFD644E64B3762D691AB56F7177498BF3E7AC1F2A1AEF2F89A0F40FF` |
| `docs/context/technical/README.md` | `699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7` |
| `.agents/skills/spec-driven-workflow/SKILL.md` | `189589818DB78AAB75E013F6B643338099477DE5CD34EEEA0FAE418BC71C1040` |
| `.codex/agents/qa-test-engineer.toml` | `BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689` |
| `.artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md` | `7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4` |
| `src/EYMManagement.Web/package.json` | `0A68AA8959BC81B6ED812C38E83EEA18436F3451F8529E9547F81B069CEFBF32` |
| `src/EYMManagement.Web/playwright.config.ts` | `9D58FA0B1261BDF082D09A259EFA93C3E30FA8E24D347A2A6322E60ABA771889` |
| `src/EYMManagement.Web/vitest.config.ts` | `FC79B103DC744A4696F5DB93E51D32248E0E0F4A2F11A64312B1091D62524887` |
| `src/EYMManagement.Web/src/features/access/RolesWorkspace.tsx` | `73209C449426AD9154209A5C7FAD853BA3327F1C02522A30519BCEB8735FB201` |
| `src/EYMManagement.Web/src/features/access/AssignRoleDialog.tsx` | `E412E8B407699C811C541399D758EE710BE19736CAD4CAD4ED0AF6CF37BBBE25` |
| `src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx` | `B4FE0AEF729C0E468EA8ABF57B03D7DF26069054902A0045E993218FA7D5160D` |
| `src/EYMManagement.Api/Catalog/ChildEnrollments/ChildEnrollmentEndpoints.cs` | `BFE5585AB94DA2F7F653F24A0B4614ED330D23954C8125635A19F3B8FF8B9145` |
| `src/EYMManagement.Api/Access/AccessEndpoints.cs` | `4F9573948664BFF82E14DF34BD377B0E04D00DF7D511B5BD1F4B92645E41A1EF` |
