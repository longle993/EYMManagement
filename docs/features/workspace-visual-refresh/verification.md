# Workspace visual refresh verification

Baseline revision `b7d3898193670fe6f2381f7eec4551965e5bd28f`. Application edits were limited to the paths in the implementation plan. The checkout also contained pre-existing generated client changes and a deleted children source file.

## Classroom measurements

Playwright Chromium compared the Git baseline archive and the working candidate at 1440 × 900 CSS pixels after fonts loaded. The fixture provided both filters, four actions and 25 listed records on the first page. The account omitted classroom Excel permissions for the measured scenario.

| Measurement | Baseline | Candidate |
|---|---:|---:|
| From panel top to column headings | 229 px | 152 px |
| Column heading height | 69 px | 48 px |
| Single-line row height | 57 px | 45 px |
| Whole rows in view | 8 | 12 |

The same Chromium check verified both lateral edges of the next-page arrow target and used one edge click to reach page 2. The regression keeps the existing 32 px visual geometry and has 44 px pointer targets through nonoverlapping extensions and the input's associated label.

At 375 px, the 2,501-record fixture verified the page size trigger and page input at their padded edges, entered page 101, and confirmed no horizontal overflow in the page or pager. The record label wraps inside the toolbar when necessary. A delayed session verification on the eager classroom route showed the 80 px startup feedback and removed it on completion. Chromium validated the animated and static reduced-motion states. These five browser checks passed using `pnpm exec playwright test --config test-results/visual-refresh/playwright.config.ts --workers=1` from the web directory, with baseline-only inapplicable cases skipped.

## Review and protections

Independent source review and recheck by `/root/design_judge` identified row padding, control contrast, initial startup feedback and calendar focus stability. The candidate uses 45 px classroom rows, a dedicated control border at 3.79:1 against white, an initial verification ripple distinct from subsequent routing and a stable rendering position for calendar content during refresh.

No file in the shared test root was changed. The existing `frontend-operations-followup` Test Lock validates. `catechist-qr-attendance` and `web-login-and-access` reported stale test scope/content before this implementation. The original records are preserved.

## Automated checks

Using Node 22.22.2 and pnpm 10.32.1 from the web directory, `pnpm typecheck` and `pnpm lint` completed successfully. `pnpm exec vitest run --maxWorkers=2` passed 139 tests across 33 files. The lower worker limit keeps DOM test timings stable on the verification machine.

- `pnpm exec playwright test --workers=2` passed 121 of 122 tests, including navigation, login, classroom operations, the legacy 32 px pager assertion, dashboard widgets, accessibility interactions and the showcase. The year-scope test “stale historical URL with restricted grants normalizes before first fetch on Classrooms and Assignments” failed on the assertion that the assignment page did not request the historical classroom. The identical assertion failure was reproduced on the clean baseline archive. A targeted retry with `pnpm exec playwright test tests/e2e/year-read-scope.spec.ts -g 'stale historical URL' --repeat-each=3 --workers=1` passed 3/3 on the candidate. On the baseline, the same case passed twice and failed once when run using its isolated measurement config. This intermittent baseline failure remains a separate issue.
- `pnpm build` and `pnpm test:production` exited successfully. The production suite passed its development-showcase exclusion check.
- The focused test run against the source fingerprint timed out once in the DataTable component test while the browser suite was running. Its isolated retry passed with a longer runner timeout. See [focused test evidence](test-evidence.md) for the exact commands, digest, and outcomes.

The independent reviewer found no remaining blocking source findings after rechecking the small-screen pager and classroom toolbar changes. The approved interface criteria have passing feature evidence. The broader suite has the reproduced baseline failure recorded above.

```json workflow-closure
{
    "status":  "pass",
    "blockers":  [

                 ],
    "snapshot":  [
                     {
                         "sha256":  "310C2E69142E768FA251FA90BC99235DEA10BEB8ACB923C3C440761D84D3DB67",
                         "path":  "src/EYMManagement.Web/src/routes/index.tsx"
                     },
                     {
                         "sha256":  "7B94B87BC456223475899ED1D4E497D21D25D56FF987D8CAF1F1CE3E6C2CEEA6",
                         "path":  "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx"
                     },
                     {
                         "sha256":  "12FB78269CD58A5903C9300457A3A5548DFA30622C255A10DEA868B887270767",
                         "path":  "src/EYMManagement.Web/src/components/tables/ColumnVisibilityControl.tsx"
                     },
                     {
                         "sha256":  "62EC6A77B077C4215E1BDAFBF2393B50A4CA59790DE20D345EB0BE1D0AB60DC8",
                         "path":  "src/EYMManagement.Web/src/components/tables/DataTable.tsx"
                     },
                     {
                         "sha256":  "82EE055B3B2EF2033B31D2E9288F2991775E2D88C22788A0019C911374D3F22C",
                         "path":  "src/EYMManagement.Web/src/components/tables/TableFilters.tsx"
                     },
                     {
                         "sha256":  "30BB26813E6EC0A0DFCBA70236A5843C7A8E3B2C4271ED5524116F3A2AF47A91",
                         "path":  "src/EYMManagement.Web/src/components/tables/TablePagination.tsx"
                     },
                     {
                         "sha256":  "C34319903DEB4901151AD48F6AB586B115A54086A2BA5F14A79F334FDDA11B53",
                         "path":  "src/EYMManagement.Web/src/components/ui/select-field.tsx"
                     },
                     {
                         "sha256":  "C135BFEA0687CC059D9E4459A2B7517B809A09264D0084C9CBDF9895AC64DAC0",
                         "path":  "src/EYMManagement.Web/src/components/feedback/AsyncState.tsx"
                     },
                     {
                         "sha256":  "9E5735D36440C0FEF88B9016683EA94F3E0594A76A6830FD2DCDD5072AF53050",
                         "path":  "src/EYMManagement.Web/src/components/widgets/WidgetFrame.tsx"
                     },
                     {
                         "sha256":  "012973C889F0A33F02FFFC5FAAA150A8B31A07E435411CAB7C864F4202FAA599",
                         "path":  "src/EYMManagement.Web/src/components/widgets/WidgetGrid.tsx"
                     },
                     {
                         "sha256":  "B7684C575F78E9D91297F1FE4DD931393A8DE44B77433B07B962E78EE9E3BE03",
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx"
                     },
                     {
                         "sha256":  "0CFB9E4C0BB9ADA1C6B2E41EDB50CF12985E14C6B5F516ADC1188950D8A7742C",
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx"
                     },
                     {
                         "sha256":  "DC5A3DA5FA4CFBDE83F4985C36B64CEB16D9982ADF2542A2AC8603F3B19180E3",
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx"
                     },
                     {
                         "sha256":  "89559053D1E91A4EEB5093F2B0E318D0CA20341DB408BA9F1F5D7E458ABF78C6",
                         "path":  "src/EYMManagement.Web/src/features/access/LoginPage.tsx"
                     },
                     {
                         "sha256":  "773FF3851AB4E058B71644035AB0B7CD0E52751F0556FABC08A75F2E0B9C033B",
                         "path":  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx"
                     },
                     {
                         "sha256":  "186CDDA62BB9FED3CAEA10CA7CCCA5AF1B3050A9048ABF72002FCDA723D8905C",
                         "path":  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx"
                     },
                     {
                         "sha256":  "2CFAA8541F5D47FC4F4C0C2447BBFA3B79EA69E8CA51BE95EE3EEE8BE1DA0A74",
                         "path":  "src/EYMManagement.Web/src/styles/index.css"
                     },
                     {
                         "sha256":  "1824AECFB8DA22A0A423139B26F76635D528139F2EE8FF4F3C516274514A1470",
                         "path":  "src/EYMManagement.Web/src/styles/tokens.css"
                     },
                     {
                         "sha256":  "8418E54AC88E4A2869779681CC0D6685344D1F64AB8676719CB2B40DE2D906B5",
                         "path":  "src/EYMManagement.Web/tests/e2e/children.spec.ts"
                     },
                     {
                         "sha256":  null,
                         "path":  "src/EYMManagement.Web/tests/e2e/workspace-visual-refresh.spec.ts"
                     }
                 ],
    "artifacts":  [
                      {
                          "sha256":  "9D4A12EF267EEB40FB8836F855A983EA08CAF41877FD86D3566C8A9944FAEA7E",
                          "path":  "docs/features/workspace-visual-refresh/spec.business.en.md"
                      },
                      {
                          "sha256":  "E5573512E75C4D3FACB469FD3BE8F7AAC5802E3AADEDA86B9CD07AAAD19E4461",
                          "path":  "docs/features/workspace-visual-refresh/plan.en.md"
                      }
                  ],
    "test":  {
                 "evidence":  {
                                  "sha256":  "1C067336E878C01B40737D47A80D613ABA9AE829DB9CDD582B63EEA4C6151D9F",
                                  "path":  "docs/features/workspace-visual-refresh/test-evidence.md"
                              },
                 "exitCode":  0,
                 "command":  "pnpm exec vitest run --maxWorkers=1 --testTimeout=20000 tests/component/data-table.test.tsx"
             }
}
```
