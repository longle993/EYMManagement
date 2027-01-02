# Browser regression Test Lock review

**APPROVE** the `catechist-attendance-report-dashboard` Hard Stage 6 replacement Test Lock with the exact `PreviewTests` digest `294C6C31C68349C296F8CB24128BC44966A2BFDD7CEA520AAAB1008C40770D7C`. This QA decision covers the five browser test input replacements in the separately authorized Standard attendance regression recovery. The reviewed application change is the shared create button's 44-by-44 CSS pixel minimum hit target.

## Review context

Independent QA in Codex session `01a2d130-9cea-78d1-a801-0223df6414d6`, T3 delegated context `thread:delegated-task:command%3Amcp%3Ae74e9da9-f5ea-49dd-b52e-69befdbfd127%3Adelegate-task%3A90e914d2-65cd-4b6f-9151-8eff9a5ac84a`, on 2027-01-01. The runtime was GPT-6.2 Sol with medium reasoning and Standard service tier. QA used the Codex `spec-driven-workflow` profile and English project-local Pstack at `270c71fa27e0f5128a073424e3e6fe3042606555`. The checkout base was `b29b114c851800834640830bceb2ae64b40c2f16` with local feature changes. Candidate authoring and this review occurred in separate contexts.

## Lock and behavior

PowerShell 7.5.4 returned the approved digest with `Verify-Workflow.ps1 PreviewTests` against `browser-lock-image`. `CheckTestLock` passed on the live checkout for workbook-approved baseline `1F38EEE0086E230A59CFBC4C8F08D292F2644E4412E88F39585AD74816720EB9`. An independent enumeration and digest recomputation verified all 161 file entries, all 26 scopes, the approved documents, the exclusions and the command `node scripts/verify-attendance-reporting.mjs`. The candidate carries forward the exact three workbook hashes approved in `workbook-test-qa.en.md`. Terminal related lock records retain their historical status.

All six live originals, archived originals and staged replacements matched the manifest. Exactly five locked input hashes change. The sixth manifest entry is the sole application edit and sits outside the locked inputs.

| Path relative to `src/EYMManagement.Web` | Candidate SHA-256 | Finding |
| --- | --- | --- |
| `tests/e2e/access-permissions.spec.ts` | `B4970CD26F87F80B1428E3C52DCF00E456A77FE196A13E36C3B90B35D85C8E1D` | Scopes classroom navigation to the main menu and preserves the access revocation and session assertions. |
| `tests/e2e/children.spec.ts` | `0440356720A083240C29F73EED9F7ECEE2532E6A603E3D12CC3177CE9D8594F8` | Checks pagination below the table, compact controls on one row, cumulative counts, bottom-aligned desktop controls, viewport fit and selection behavior. |
| `tests/e2e/navigation.spec.ts` | `65363BC9F0061C81B8628F15F82F887CC2DD1343139B35C1CE3EF345568076A9` | Resolves duplicate names in the main menu and retains pointer travel, submenu expansion and routing. The existing keyboard-flow cases measure the 44-by-44 minimum at all four widths. |
| `tests-qr-attendance/qr-attendance.spec.ts` | `0BEC8796FD0EACDF508492A55D7753A2B7B1159E8D5425863318DD9180DBAC4C` | Verifies refreshed access after permission deletion while the scan reply is held. Camera teardown, absence of identifying text and absence of extra sound remain asserted. Recurrence still exercises persisted create, reload, edit and cancel, including the cancelled state after reload. |
| `tests-qr-attendance/qrFixture.ts` | `9207C5D8323772B6E79E277163879FE9E12C49108DF99F13A853F99FA98D5347` | Preserves decoded QR verification and checks both fields in the PDF clipboard text. |
| `src/components/tables/DataTable.tsx` | `214DC6FF1033BAA4446305B411C07BFE132C61971DECDBEBBBBBD1237D1FB5E2` | Adds only `min-h-11 min-w-11` to the shared create button. |

The submitted and independent ignored QR runner copies contain the exact candidate spec. Both fixture copies have one import path adjustment, from `../tests-cutover/https-fixture.mjs` to `../../tests-cutover/https-fixture.mjs`, which resolves the same tracked HTTPS fixture from their deeper directories. Their adjusted fixture SHA-256 is `0A4E76745D9BF39D9E18EDF44068CE43D05F345F516D7287C82B7556DC7BB48B`.

## Executed evidence

- Submitted focused Web production-preview run passed 8 of 8. Its children geometry case has an earlier file line number than the exact staged file. The independent production-preview run used the four manifest-matching Web files in `web-image` and passed the same 8 cases in 17.1 seconds. QA used the local Playwright and Vite entry points, port 4187 and a separate output directory. The run exited 0.
- Submitted final QR run passed 2 of 2. Independent QA built the API into `independent-browser-qa-api`, supplied that output to the HTTPS fixture via its prebuilt API option, and ran the two candidate cases sequentially against the checkout's existing Web bundle. Both passed in 58.5 seconds and the run exited 0.
- The staged Vite dev focused recheck recorded 6 cold-navigation failures and 2 passes. The broader staged preview recorded 115 passes and 7 failures across access administration, attendance, development showcase and historical year scope. The exact locked integration command in the normal checkout remains pending after application of the approved replacement. This decision closes the scoped Stage 6 candidate review.

| Evidence | SHA-256 |
| --- | --- |
| `docs/features/attendance-regression-recovery/plan.en.md` | `D7B47B4392D1523469D2316B346BA99361BCB09443F9BEFAC6C509FB7BD183D4` |
| `docs/features/attendance-regression-recovery/browser-test-evidence.en.md` | `CB3D19E710E65707C265ED390C0DD004C48553EC2F5C5A184E3B379BE76E4BA7` |
| `docs/features/attendance-regression-recovery/workbook-test-qa.en.md` | `FFA50B3199220447D06F805CE3991F3BAD4B24F9FD8CCE7192DEB863D97179DE` |
| `docs/features/catechist-attendance-report-dashboard/test-lock.json` | `71A6694DB59800C71644D35C57EEE1B5CAE5647AF62D2A8463FD3C0AA2BA1A35` |
| `.artifacts/attendance-regression-recovery/browser-candidate-manifest.json` | `72DB14A957D64C4695908709A191DE62C1065F59044906FA74A0C30772B1D6F6` |
| `.artifacts/attendance-regression-recovery/candidate-manifest.json` | `10BB65658A3875E3B13FD2947533B444E60D6A88FD779793B28065FF0E042BCC` |
| `.artifacts/attendance-regression-recovery/browser-candidate-preview.log` | `60955B04ECD3C93772C321D5D921C63A9E7A66599C3BF8D77E5EC02D6B6B0D46` |
| `.artifacts/attendance-regression-recovery/browser-independent-qa.log` | `9EA200BCB21879020D4BE3A99B59CEE7C59591A02211942CBDC1295ABADBD397` |
| `.artifacts/attendance-regression-recovery/qr-candidate-final.log` | `895E3262FDEE17E3D20EB9F653C12B1BB78C2A6DACF7D2F439396D0591C5E0D4` |
| `.artifacts/attendance-regression-recovery/qr-independent-qa.log` | `7B6365B44E9EBAB4848DB8B2FE9BDB07B32627BEB2DE386883AE0F3CEEA4C1F9` |
| `.artifacts/attendance-regression-recovery/qr-independent-qa-build.log` | `E1E7300F7074932F812AAB38DDC59CA34564165DFCE328479C570867DACA7740` |
| `.artifacts/attendance-regression-recovery/browser-independent-lock-compare.cjs` | `7EEF93EFE384B624C1FDAFF88FCBC3015A08631B0C08230CA025E506A2DA1804` |
