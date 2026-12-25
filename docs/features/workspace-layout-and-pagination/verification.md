# Verification — Workspace layout and pagination refinements

Status: PASS

Standard / Verify against the approved English business spec ([spec.business.en.md](spec.business.en.md)), recorded business approval ([approval-business.json](approval-business.json)), and implementation plan ([plan.en.md](plan.en.md)).

## Summary

- Command: `pnpm verify` (in `src/EYMManagement.Web` with Node 22.22.2 and pnpm 10.32.1)
- Result: Exit code 0 — TypeScript, ESLint, Vite production build, 49 Vitest tests passed, 28 dev Chromium E2E tests, 1 production showcase isolation test, and OpenAPI generated client check (76 files).
- Diff check: All 20 authorized files in `workflow-scope` verified with SHA-256 fingerprints tied to `Workflow-Snapshot-SHA256: CE860B45525AC02C5D264D0961F3F7286A9EED575BC0382F2A91A25879F23B13` in [test-output.log](test-output.log).

## Acceptance criteria coverage

| Criterion | Coverage |
|---|---|
| AC-01 | Verified in `tests/component/breadcrumb.test.tsx`, `tests/component/children-workspace.test.tsx`, `tests/e2e/children.spec.ts`, and `tests/e2e/showcase.spec.ts`. Breadcrumb (`Tổng quan › Quản lý › Thiếu nhi`) sits above the panel, `<h1>Thiếu nhi</h1>` sits inside the panel, and the subtitle is removed. |
| AC-02 | Verified in `tests/component/select-field.test.tsx`, `tests/e2e/children.spec.ts`, and `tests/e2e/showcase.spec.ts`. All four framed pagination controls measure `32px` height, prev/input/next measure `32px × 32px` squares, and the single row fits within `375px` with zero horizontal overflow. |
| AC-03 | Verified in `tests/component/children-workspace.test.tsx` and `tests/e2e/children.spec.ts`. Cumulative record counts update across pages (`25/100`, `50/100`, `100/100`; filtered `10/25`, `20/25`, `25/25`; empty `0/0`) while Enter-to-jump and out-of-range reset work. |
| AC-04 | Verified in `tests/e2e/children.spec.ts` at `768×1024`, `1024×760`, and `1440×900`. Outer document has zero vertical or horizontal scroll while the table scrolls internally beneath sticky headers. Fixed `Checkbox` `<label>` missing `relative` so `sr-only` inputs stay contained inside the table scroll region. |
| AC-05 | Verified in `tests/e2e/dashboard.spec.ts` at `768×1024`, `1024×760`, and `1440×900`. All 4 KPI cards and 4 main widgets fit within the viewport height with zero outer scroll and internal widget scrolling when needed; hide/restore preserves layout. |
| AC-06 | Verified in `tests/e2e/children.spec.ts` and `tests/e2e/dashboard.spec.ts` at `375×730`: natural outer vertical scrolling is enabled with zero horizontal overflow. |
| AC-07 | Verified in `tests/e2e/children.spec.ts`, `tests/e2e/dashboard.spec.ts`, and `tests/e2e/navigation.spec.ts`. Header hover menus, `Hiển thị cột` (`Popover.Portal`), `Khôi phục tiện ích` (`Popover.Portal`), dropdowns, filters, and dialogs render unclipped. |

```json workflow-closure
{
    "status":  "pass",
    "blockers":  [

                 ],
    "snapshot":  [
                     {
                         "path":  "src/EYMManagement.Web/src/components/navigation/Breadcrumb.tsx",
                         "sha256":  "2769E8813F282356DDE4FEDB704F36F949D5DC2531CFDAC42EF9DC907524A5EF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/ui/checkbox.tsx",
                         "sha256":  "1897D4C617A83B9F8CD9E6F4565271B181B9B5AA7336DA07FB432BAB09F296CB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
                         "sha256":  "68EB8C032B90740EFCBF7D4599AD8E800C364F8AE3313302EA70D45143579F3E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
                         "sha256":  "957415BBB08207E67BA7426B8DF23F11DF021D1B02C169AD332A3018B4B54085"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/widgets/WidgetFrame.tsx",
                         "sha256":  "CF04C4F76155270340AB4094E7EF9EEB210097C862EF190E4289995C5ACC5321"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/widgets/WidgetGrid.tsx",
                         "sha256":  "3BF979A6CCB7ED2003182303A02DB652EF6664A5201001C4947399546CD2DC81"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx",
                         "sha256":  "A3063A16E76B621C7298A6BEC311403E1ED3FEFF3F70DCB21ED3F4336E0621FC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
                         "sha256":  "8D9CB22E6D47C7613DADD3BB519ADC3C4D1B58229B61D7569E23387368B88BBD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
                         "sha256":  "C64855B623AB04DDDA1F5CF6DE87B187EA91529414E07C3737FC24B814BA13AA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
                         "sha256":  "CAEAC710C5FBE6447151E75CD6B8D1F55CDF70D858CAC60595DF8DC3EF9DC8E3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
                         "sha256":  "6BECCF4595D2226447538BDACAC3C56ECB4F15581B5418A60E372CF8B3AE3EE1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/breadcrumb.test.tsx",
                         "sha256":  "4F3C68526BAEC10A4A4D654D24FD5E219AB61631A159C4DECB76AEE0FC513B51"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/select-field.test.tsx",
                         "sha256":  "D426F0215BB1947839F232E9E843EAD94B6BE00750C5DCA1AA7ECEF8AD066768"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
                         "sha256":  "896F8187A1C23DE2770D0B277F2C999D8C8D7333A1B55EF15B9A23477F2E3CA8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/data-table.test.tsx",
                         "sha256":  "3C4020D444487C2068C1EFB33FA9E0CD2BE39A547B810F370958B5EA8FC343E3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
                         "sha256":  "171392589079EBD0DD718F8DBF0AD485D9B959BAFF97BC321DC42B31F1386EA3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
                         "sha256":  "B4D3F08C4D0CD534D8FCEB0DE10BB53C43E6DF144836B360F7ED3284C61AA50C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
                         "sha256":  "E7D7F4B1C7AA0DAF1C1B2F3AF52737C6A83014BCB7C2826E2A50D7367C149348"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
                         "sha256":  "D8BD8CEFE2873FE93AEEA6C2DF032022B08A481E503FD3CA28B573910112EA0F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts",
                         "sha256":  "AAA0CE2AC312255FD21AE3D48603EE0FD1F2A2EA53BBE25123AE95B9152DC0DD"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/workspace-layout-and-pagination/spec.business.en.md",
                          "sha256":  "D4E6F6B9496CE3D7AB3EA7F6968817D206853D2542F6946308F9E16E71B01820"
                      },
                      {
                          "path":  "docs/features/workspace-layout-and-pagination/spec.technical.en.md",
                          "sha256":  "3ED1F2B24BD11894BAF76F2F922B25322B47E9CA8A7277A8865DCC56D2758CF9"
                      },
                      {
                          "path":  "docs/features/workspace-layout-and-pagination/plan.en.md",
                          "sha256":  "31B62560B4947AD0731217BAA6319EEC8897B58B83467C70AF332AEC3AFA2B06"
                      }
                  ],
    "test":  {
                 "command":  "pnpm verify (in src/EYMManagement.Web)",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  "docs/features/workspace-layout-and-pagination/test-output.log",
                                  "sha256":  "3B6D648CE25E11798459E06A99E38861697F9C335FBAE7F297F678BD08BE47D9"
                              }
             }
}
```