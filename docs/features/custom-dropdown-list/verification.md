# Custom dropdown verification

Status: PASS

## Test evidence

- The initial focused Vitest run failed before implementation because the control and replacement triggers were absent.
- The final `pnpm verify` run from `src/EYMManagement.Web` passed with Node 22.22.2 and pnpm 10.32.1. TypeScript, ESLint, production build, 31 Vitest tests, 18 Chromium acceptance tests, one production browser test and the check of all 76 generated client files passed. See [test-output.log](test-output.log).
- Prettier passed for the nine changed source and test files. The authorized paths match the frontend diff. The EYM design tokens, existing form and list contracts, and generated client were preserved.
- Keyboard and accessible names, roles, selected state, active descendant and search status were tested through the component and browser suites. Spoken output was not checked with a standalone screen reader.

## Acceptance coverage

| Criterion | Evidence |
|---|---|
| AC-01 | Children and showcase browser tests exercise the four field placements, labels, selected states and pointer commits. |
| AC-02 | Component and browser tests exercise Vietnamese search, whitespace, disabled selection with no matches and search reset. |
| AC-03 | Component tests exercise Enter, Space, arrow keys, selection and focus return. Chromium checks Tab continuation in the editor. |
| AC-04 | Chromium verifies Escape closes the dropdown before the dirty editor. Component tests confirm that clicking outside leaves the value untouched. |
| AC-05 | Browser tests cover URL-bound division, sort and page size, filter clearing, paging, reload and browser history. |
| AC-06 | Component and browser tests cover required field focus, saved division, pending disablement, editing and dirty editor dismissal. |
| AC-07 | Chromium verifies viewport containment and keyboard operation within the editor at 375, 768, 1024 and 1440 CSS pixels. |
| AC-08 | The showcase exercises both variants and state examples. The production browser test verifies exclusion of the development route. |

```json workflow-closure
{
    "status":  "pass",
    "blockers":  [

                 ],
    "snapshot":  [
                     {
                         "path":  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
                         "sha256":  "4002A9AE58BA36116AC05C012F92944089B457D9B969BC331A10C747C146E89E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
                         "sha256":  "C1AE467DD97710759C6ABCA36910CE8C068A8BC26A4A9009A3BB7AF3F84AA020"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx",
                         "sha256":  "8BB25C6A382E9D5C91E4164338194D6F8C66271030E117BF2AFC56B7EE39D3CE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
                         "sha256":  "250C581CDEB1DB5AB38460E689E4F2F382C21F6A342071D7B793FB04393E29C9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/select-field.test.tsx",
                         "sha256":  "A9BB3B737BC442D12449704B3F73D1CE8A66FCF6709B15B17B0379B13B7B066D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
                         "sha256":  "B475B394879C1AA9C5C00A90A6994816CCC7BC5DD4D1BE4797204743CC309CC3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
                         "sha256":  "1EF425EDD910042F65BBFE9B3BD89D2BD00C43E49F1C7E79CF604DB1D5CDE297"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
                         "sha256":  "681FB0FBC331CCA3C9088DFD5780676A86D8B3027CA525A8072F4828858D35AF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts",
                         "sha256":  "8B8811DDBDDC5DC9A4F87F60992FA742B28323B6FD1F031620F1BA8DC286F4DF"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/custom-dropdown-list/spec.business.en.md",
                          "sha256":  "F5502212967E08E2394B301FBD06EF18BDB70447BF7AAB8C999AB69800E5B2B8"
                      },
                      {
                          "path":  "docs/features/custom-dropdown-list/spec.technical.en.md",
                          "sha256":  "3FAE7A946175687EC3F2358AB7A062802A49AE544F66BBEDED738C8953AD6D13"
                      },
                      {
                          "path":  "docs/features/custom-dropdown-list/plan.en.md",
                          "sha256":  "83515D55087BA10CC12E394AA3571E6939434F75F6D83872BA1411A566AA5033"
                      }
                  ],
    "test":  {
                 "command":  "pnpm verify",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  "docs/features/custom-dropdown-list/test-output.log",
                                  "sha256":  "FA49B30DFCA82AFC6AA75F7B265467CC5893763536DA81D5E87AD009EAAF89A4"
                              }
             }
}
```
