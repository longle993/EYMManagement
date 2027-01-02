Status: PASS

# Independent Hard Stage 5 Checklist round 6

- Actual QA context [Independent Checklist recheck — Dashboard generated client scope](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:3029ffdc2846e796e017a5af1c22c1a61a3ae59a2626d734043510f98c1b1415). This is the isolated Dashboard scope recheck, separate from the coordinator who authored the delta and from Converge.
- Reviewed branch `main` at `b29b114c851800834640830bceb2ae64b40c2f16` with local feature work. Codex profile, `gpt-6.2-sol`, medium reasoning, Standard service tier (`default`).
- Applied the English `spec-driven-workflow` wrapper, the project-local Pstack `principle-test-behavior-not-implementation` skill at `270c71fa27e0f5128a073424e3e6fe3042606555`, and the project `frontend-api` and `frontend-review` instructions for this contract review. Superpowers files were opened during setup before the correction. The verdict uses the project workflow and Pstack criteria.
- Blockers found in this recheck are **none**. The coordinator can promote the generated-client scope.

## Candidate and original-state evidence

I canonicalized the frozen Development capture independently, including relative server normalization and validation of 898 internal schema references. The result matched the staged canonical snapshot byte for byte. Against the integrated Report snapshot, all 83 existing path entries and every existing component entry matched, including the Report query and workbook export and the register Leave endpoints. The additions are nine unique bearer-authenticated operations across six Dashboard paths.

I copied the canonical document and the shared HTTP transport into a new temporary workspace and invoked Orval 8.55.0 through the checked-in configuration and operation-ID transformer. Orval exited 0. All 150 output files matched the staged candidate byte for byte. Against the 133-file integrated Report client, the repository's line-ending normalization yielded exactly **17 additions, two modifications and zero deletions**. The two modified indexes added one Dashboard export and 16 model exports. Every other integrated generated file matched.

Tasks and the original manifest list the same 137 unique paths. All 19 changed generated paths and the OpenAPI snapshot are covered. All 17 added generated paths, including the 11 new scope entries marked below, have explicit null originals and were absent from the retained original tree, the current client and the reviewed Git revision. The retained pre-feature index originals and current Report index hashes were verified independently.

| Generated path relative to `src/EYMManagement.Web/src/services/generated/` | Scope | Integrated Report SHA-256 | Candidate SHA-256 |
| --- | --- | --- | --- |
| `dashboards/dashboards.ts` | Previously scoped addition | Absent | `D20A00C1974147791948E2469BBDAAA261A846A93B3E0BBA620A92EA5087FD67` |
| `index.ts` | Existing index | `FF45D0E9C72C386C2520B9E4533C5EAC6CF1CE2D5AFC737B12C4D7179DEB97D8` | `252D7A1E6CD60ED38D2C68A4A1BD5C52D9E05B7B172A04D22E995B10258D88D9` |
| `models/dashboardArrangementBody.ts` | Previously scoped addition | Absent | `64E85B70298CBBA38F85353ACEB93C7B4070346A720E7C8A900C6EF799D7D2C9` |
| `models/dashboardArrangementDto.ts` | New addition | Absent | `496648AD78F9D4BE28AA77FD4B2CA0B4AEE65897AA0C115A2719646DEA2D1710` |
| `models/dashboardEligibleDto.ts` | New addition | Absent | `D9A0519FF4086A9CB8916C6FEE5929999042FAF5BF57ADBA53FD66394BC52294` |
| `models/dashboardLayoutBody.ts` | Previously scoped addition | Absent | `0DD1825B3319144DC8A2268C3C98DA06551932EC6F4FEB6D374C1B86942B41BB` |
| `models/dashboardLayoutChoice.ts` | New addition | Absent | `DFC552F7B578062BE0FF9FAD754033B6E8FBD41A0146ECA36F9998A13FE05ECB` |
| `models/dashboardLayoutDto.ts` | Previously scoped addition | Absent | `40044592FD7AE45A817E1DDCD2ABB5AAC449DAABC0FD165155484C721D9AB974` |
| `models/dashboardSelectionBody.ts` | Previously scoped addition | Absent | `2582C16E6B8D625FA277CA0773DEACAB100093B7FDAEB065A7A281311CCA3292` |
| `models/dashboardWidgetBody.ts` | New addition | Absent | `240ADAC4057C71145899F3EA022CB0C7503D7E896E99A322BF2886B2E242F4EC` |
| `models/dashboardWidgetDto.ts` | Previously scoped addition | Absent | `EDFD297F81FF74EFECDA54020E85586CDB0BBB34E063040B1D968C64ADF48D4A` |
| `models/dashboardWidgetOptions.ts` | New addition | Absent | `8DAFBD46492D7A0113CABC552A28C07256FF4F231F817EF9826FDDD6E52F6057` |
| `models/dashboardWidgetsDto.ts` | New addition | Absent | `58D14C75B220BFF4B1710C2D4582FE8B4AEE73A7AD868A4CF6699D5D6994FC29` |
| `models/getDashboardWidgets200.ts` | New addition | Absent | `6716D490829D4623D8C909DE911F5965417C94A0B061AFE11BD51A67D5571C88` |
| `models/getDashboardWidgets200ItemsItem.ts` | New addition | Absent | `08FAA7F5FF449C2B92A9F3F8243192B4505C390EB045885EECEE0F448AE398A3` |
| `models/getDashboardWidgets200ItemsItemData.ts` | New addition | Absent | `CE1709399CF9E48BA4BD1ADE35FAAC7E20195095ED0B34BB7A7332BBE9D00842` |
| `models/getDashboardWidgetsParams.ts` | New addition | Absent | `1A62FA72D86E59F939D9114F4B5340B21F7A0081DB03788EFFB9E1CE5FA836C8` |
| `models/index.ts` | Existing index | `464F67F6BA98B96B37A4AE8A7DA3873938A91B0FF9D19DA8612672EA5F52FA8C` | `C065817A7FC22FC7C9133ACDBD4BA4FB8BB3D3BF928362C7B5E72FEC6FF33252` |
| `models/jsonElement.ts` | New addition | Absent | `57F2A7B1E9274E21D1846166FE5436432D2C5BD24BDC3C6FEE2946035E085506` |

| Retained pre-feature original | SHA-256 |
| --- | --- |
| `src/EYMManagement.Web/src/services/generated/index.ts` | `48E4CFE5E5FD6D036E1ADAAD8F4E7FC58760B48EA27BF0320FFB228022F47026` |
| `src/EYMManagement.Web/src/services/generated/models/index.ts` | `1EF884FFA12669A3E9F67ED951C3F6891F1E6CBAA5D3D092528AAF52566D0F86` |
| `src/EYMManagement.Web/openapi/v1.json` | `E58F40637910B6D0466A4FFB7C05FAACEFADFE67E7A2BBAE76BA011159ACD927` |

## Contract and test impact

- **AC-11–AC-13 / TC-10–TC-11.** The layout list, create, read and update calls and arrangement read and update calls match the Administrator route group. Both revision-checked updates declare HTTP 409. The viewer routes use the Dashboard view grant, and the generated selection mutation matches HTTP 204. All nine generated calls use the shared `request` transport. The locked API and browser coverage exercises administration, arrangement conflict, role-based eligibility, saved selection and revocation.
- **AC-11, AC-13 / TC-09, TC-11–TC-12.** The generated widget read targets the viewer endpoint by layout ID and includes independent lesson interval query parameters. The response describes the shared Report summary and row contracts and Dashboard series points. The route retains the year-scope contract. The locked coverage exercises visible widget data, upcoming lessons, and data suppression following grant changes. Existing Report and Leave generated clients matched the released baseline.
- **Test inputs.** I checked the 19 generated paths and the repository OpenAPI snapshot against resolved files and directory scopes in all 15 current feature test locks. There was no overlap. The locked command already includes the generated-client drift check as well as runtime coverage. The round 5 criterion mappings, Report release evidence and QA-approved replacement lock carry forward. The full locked suite and the integrated Dashboard drift check belong to Implement verification.

| Command | Exit | Observed result |
| --- | --- | --- |
| `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckApprovals catechist-attendance-report-dashboard` | 0 | Passed on PowerShell 7.5.4 |
| `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckTestLock catechist-attendance-report-dashboard` | 0 | Passed on PowerShell 7.5.4 with replacement digest `E170882B2C9B984D26D0B0687218B70F207DCDBA1FA6577CB341DE13D19B0427` |
| `node src/EYMManagement.Web/scripts/openapi.mjs check` | 0 | Verified all 133 files against the integrated Report snapshot |
| `node node_modules/orval/dist/bin/orval.mjs --config orval.config.mjs` from the Web package with an isolated `EYM_ORVAL_WORKSPACE` | 0 | Independently reproduced all 150 candidate files |

## Checked input SHA-256 values

| Input | SHA-256 |
| --- | --- |
| `handoff-checklist-round-6.md` | `ED0ACBC5D1E39010DFD38B0C983D2C73245E9F1B6BFC1C071B4D6AC89579B61A` |
| `tasks.md` | `64E5DA53E9AD1C5CD69B7908C33D97DBB4C48780080375D4F24BABB134E8DA09` |
| `original-manifest.json` | `124E31CD365F029DA0C851EDEC2C3EB232F7C65A260C4CFC77A176DBE18755F9` |
| `checklist-report-round-5.md` | `3FD77C7D4A81B96EE213C1E596F3DF8A4766EFDD34520CA8B45A44955CA08556` |
| `test-lock.json` | `930F0E7DF0D1E9398068AAB5C31FA8F317F8CBCBC7779311AD54B7185067117C` |
| `report-web-implementation-evidence.en.md` | `574805BB6A956C889871AEF02F87684069DA38FA716BA3CB3590B74B7CA4BD3E` |
| `.artifacts/dashboard-backend-implementation/dashboard-openapi.json` | `3D44469AF1D73A6CDC715911F6C89C320A7C6E2BAEEF157B80EEDB01C305BE37` |
| `.artifacts/dashboard-orval-scope-YQoR4X/openapi/v1.json` | `52B8B9A3F92B47DD3FA08962A810066CE439EC3422F4B586C339A9468A76726B` |
| `.artifacts/dashboard-orval-scope-YQoR4X/dashboard-orval-scope-diff.json` | `CBDDCBF3D1E5F4A0D9C8BE86A76702B3B8EFBBA5DC5FD2D831EE97ABBAAAE976` |
| `src/EYMManagement.Web/openapi/v1.json` (integrated Report) | `2AB8D21796308A37C0C81B5B04E442F3A7E7EB0CFE690F401776F0F5053C6760` |
| `src/EYMManagement.Web/orval.config.mjs` | `4DF4D29597ACE189CDD4BC0716ACE6E7E85670ECE038C66D4B56B239739B5078` |
| `src/EYMManagement.Web/scripts/openapi-operation-ids.mjs` | `8405D5B791AB7CFB755B37CE03F8DF21000A6682D6974206E70A37F77ECBA0C3` |
| `src/EYMManagement.Web/src/services/http.ts` | `C0D673B09588C70E4E2A3B0A031B95A3F1C9CB2F0BBDA456A465A78376A42B7F` |
| `spec.business.en.md` | `DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B` |
| `spec.technical.en.md` | `20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46` |
| `plan.en.md` | `71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE` |
