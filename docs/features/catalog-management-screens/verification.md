# Verification — Catechists, Academic Years, and Classrooms workspaces

Status: PASS

Standard / Verify against the approved English business spec ([spec.business.en.md](spec.business.en.md)), recorded business approval ([approval-business.json](approval-business.json)), and implementation plan ([plan.en.md](plan.en.md)).

## Summary

- Command: `pnpm verify` (in `src/EYMManagement.Web` with Node 22.22.2 and pnpm 10.32.1)
- Result: Exit code 0 — TypeScript, ESLint, Vite production build, 57 Vitest tests passed, 31 dev Chromium E2E tests passed, 1 production showcase isolation test passed, and OpenAPI generated client check (76 files).
- Diff check: All 63 authorized files in `workflow-scope` verified with SHA-256 fingerprints tied to `Workflow-Snapshot-SHA256: 77B66E8EAE8D940ED1C92EBD068CD445074D72ABC75EEA13BA13DA74537D7A67` in [test-output.log](test-output.log).

## Acceptance criteria coverage

| Criterion | Coverage |
|---|---|
| AC-01 | Verified in `tests/e2e/navigation.spec.ts`, `tests/e2e/academic-years.spec.ts`, `tests/e2e/classrooms.spec.ts`, and `tests/e2e/catechists.spec.ts`. `Danh mục` lists `Năm học` and `Lớp học`; `Quản lý` lists `Thiếu nhi` and `Giáo lý viên`. Each screen renders its breadcrumb above the panel, `<h1>` inside the panel without subtitle, and zero outer scroll on non-mobile viewports. |
| AC-02 | Verified in `tests/unit/catechists-demo-service.test.ts`, `tests/component/catechists-workspace.test.tsx`, and `tests/e2e/catechists.spec.ts`. Blank `Tên thánh` is allowed and sorts last, future birth dates are rejected, accent-insensitive search + date range filters + cumulative paging + CRUD + simulated Excel work cleanly. |
| AC-03 | Verified in `tests/unit/academic-years-demo-service.test.ts`, `tests/component/academic-years-workspace.test.tsx`, and `tests/e2e/academic-years.spec.ts`. Enforces trimmed case-insensitive unique names, `endDate >= startDate`, inclusive date-range non-overlap, and omits Excel buttons. |
| AC-04 | Verified in `tests/unit/academic-years-demo-service.test.ts`, `tests/component/academic-years-workspace.test.tsx`, and `tests/e2e/academic-years.spec.ts`. Blocks deleting years with classrooms, allows deleting empty years, and propagates renamed academic year titles to `/classrooms`. |
| AC-05 | Verified in `tests/unit/classrooms-demo-service.test.ts`, `tests/component/classrooms-workspace.test.tsx`, and `tests/e2e/classrooms.spec.ts`. Enforces normalized per-year code uniqueness, cross-year reuse, immutable year/code on edit, URL filter/sort/paging restoration, and simulated Excel import/export. |
| AC-06 | Verified in `tests/component/table-pagination.test.tsx`, `tests/e2e/children.spec.ts`, `tests/e2e/academic-years.spec.ts`, `tests/e2e/classrooms.spec.ts`, `tests/e2e/catechists.spec.ts`, and `tests/e2e/showcase.spec.ts`. Shared `TablePagination` guarantees `32px` equal-height controls, `32×32` square page-jump input, and cumulative record counts across all four screens. |
| AC-07 | Verified in `tests/component/dashboard.test.tsx` and `tests/e2e/catechists.spec.ts`. `DemoDataContext` projects live `Giáo lý viên` and `Lớp học` counts onto Dashboard KPIs across route navigation and resets on reload. |

```json workflow-closure
{
    "status":  "pass",
    "blockers":  [

                 ],
    "snapshot":  [
                     {
                         "path":  "src/EYMManagement.Web/src/lib/vietnamese.ts",
                         "sha256":  "F3D02254B745348C1F291A1636B5843DB96DEBFCB15BDE3ED6501F3B17C769D1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/hooks/useListUrlState.ts",
                         "sha256":  "D3C855C5F2A4DFFBC26B273784E18BE4BF397B611430837F14F7A6500EC504F2"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/tables/TablePagination.tsx",
                         "sha256":  "4DA9AF7FF0EB27A3967ED5787A3148AC48EC42F61045AC6C59AD11BB9E819200"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/tables/BirthDateFilters.tsx",
                         "sha256":  "E3A61893A5494ACFBC9B22101749AAFEB55F2DFFEEA258C7B651C3333EB066F3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
                         "sha256":  "739D7124E78ECC53B8FE9B08C1963F2F0A241D23DE810A83FB1D00A768B69F06"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
                         "sha256":  "08B3ACD91700D3D1BAEA6146C7F26997B1E1D1CADA0AA179C35970DEB618E240"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/context/DemoDataContext.tsx",
                         "sha256":  "B2F3495C3E4C3A88D52973F067366E9F2432989B8E3B550DFBA9F4EC64326B3F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/routes/index.tsx",
                         "sha256":  "DE7FAC8ECE2DCD7F35207E79A6C55F1BFCF2834C07570F0B3C115887561F04EE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/data/mocks/seedAcademicYears.ts",
                         "sha256":  "747A371B78A2C0FF867F8B80F95FF93458B957C7433FDB16C50FABEF76DFA057"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/data/mocks/seedClassrooms.ts",
                         "sha256":  "F21723047E0CEA2685F654DBCC0EF39051FBB995A30F97D0D6179A1433A83079"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/data/mocks/seedCatechists.ts",
                         "sha256":  "8CD1590F7E8864662D7FBA323D24A25A8F5279DF8554C8C3D312644091049E9D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
                         "sha256":  "3F773B096691FCC95762E81B05F67B0B83D46631982FF7675204B3F365A5E7FA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenDemoService.ts",
                         "sha256":  "796C3A758720A57C0FBD15AF3AFFCB2179F3428C300803516FE039C2F82BA737"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/useChildrenController.ts",
                         "sha256":  "E2DB2B089C3BBB7DB91D25BF6E61C8A53E73A9DF1E7D3B35AD92C153D92B9549"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
                         "sha256":  "7DC7C1DA8C11F3006837F9A641FD0F0EDC7A7CFFFFA217B9F37FBD401A8933DE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
                         "sha256":  "0FB73D6777A05CF0E01261563C1BBCC0C9352E4BB02B0098F77B6EB1E3659231"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsListQuery.ts",
                         "sha256":  "C315B550BB5E7C1954D81F6A6C843452418A5F3408C10C9E05461830F16BD793"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsQueryKeys.ts",
                         "sha256":  "EDF9676F541CA67F2E5B98A4C0BB3035BA1D9F02B7825B56E0A895E998B9C698"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsDemoService.ts",
                         "sha256":  "2D6930F6FD4589BA907706CECB372F38DD5E2751A5384861356468981A57C246"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
                         "sha256":  "2E80CCBF2B8DC42DD80C05682C1AEAB60AA63C8F692DB538979CC1B10C52EBF3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
                         "sha256":  "D5CCE50476815A8310DF7C2657CDE628259D08042A7A42E9D4E7AB6AD2DA124E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
                         "sha256":  "D08222BEEA8D34A4D1CF4B4DCEDD75E4C78A174552A8E9B5DC1D284BEC1BF5F7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/index.ts",
                         "sha256":  "8DBD626A33BA5D2A39D6097A938D1ED8EC34F4DFF286E4AE6AE2EA16AE0DBFFC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
                         "sha256":  "DF54C07A18A8C63A5793FA0B89D420C1CCC1C4E82F3AF98F093BA21103A0F636"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsSchema.ts",
                         "sha256":  "8607C92A9744C15B95CDC83CAF47B113131DD6DF3545B61A0E52913F37AB7DB2"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsListQuery.ts",
                         "sha256":  "6F7198E82E44055BDCF5CA862F9AA68382C1CC398F8211FF296372C29A0087FE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsQueryKeys.ts",
                         "sha256":  "C0DA77D05AD30D3D965C88CCBB5ED2921CE8D6E7A71590BCA214249B0DBC1206"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsDemoService.ts",
                         "sha256":  "48C560D5FDC393F1AC71D7E90EDA6A9ADB93035ECD192E956511DCE24D64F74F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
                         "sha256":  "A05C6325D3AF72F8EB75F5005DB456ADDB6EAF533E78842EE551E087B54253A3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
                         "sha256":  "6FDA7D729D85E2C730C361A46477BAF0AA2CD339CBBA570D766D42504DC5372A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomImportDialog.tsx",
                         "sha256":  "2D5C77EAB53939B9265D26583F1C4DABDA15F5D820284811D4AFAF0D00F75898"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
                         "sha256":  "4B4A07B31CC8DCF051AB04E918F6D55BE07169C2FF06BF0274215193F136FD14"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/index.ts",
                         "sha256":  "1B89E26D07619E01E686A0C43105D97AD256A9EF6FA806B8F227EE34993418A1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsTypes.ts",
                         "sha256":  "C507A9260C16487A12D9ED47BEB75AB98872871CBB4DD661F78BB997A5833144"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsSchema.ts",
                         "sha256":  "BA880818E1171EC751A68316BD0237CA16357D2CEA204E9FAB31FB35BBA9D934"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsListQuery.ts",
                         "sha256":  "50176EEB7BFB71E6578389D2FCEEF4D24B8B49C5BCD5BD9363BC213B3471D031"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsQueryKeys.ts",
                         "sha256":  "D654B6BE27A5DC50FB2DA069CE12577DB9F1C515B40891DBEE0ECE6F6F598617"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsDemoService.ts",
                         "sha256":  "53203FBE662E652D5944235DED2F45E2B62B7E5C7116210B6753F5B4C476CE95"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/useCatechistsController.ts",
                         "sha256":  "279AA04961EF8248CCC71A8E5977781440FE2B3D4C80119EBD0ABB18BBB6EB8F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/CatechistEditorDialog.tsx",
                         "sha256":  "2984A0F1EEEF122AAD6E998063751F19FB1B9338BEC287FDC3A229C5BE215F14"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/CatechistImportDialog.tsx",
                         "sha256":  "AD765D12746C2314AAD14FA338EAFD3E7C12847EA118DC8CC5117B2A1BE16BB3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
                         "sha256":  "7B8C8421AB8022C25AA10EA6DC4A3AAB0A284AA5B421004C0A68801D0AD20266"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/index.ts",
                         "sha256":  "F20EA3181AAA746E04EC876F05402843E192D44BFEE38ADB67A46D3830A19E5E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
                         "sha256":  "4BEAA46A2C37B4338417BC02FF6A6D13AEFCB48F5114D9E1FC6A7F1CA1EB39D1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/AcademicYearsPage.tsx",
                         "sha256":  "5682E45EFFDD6FD651FBD7EF67AFF8317B19329EEAB56A80C078AD391A3E3524"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/ClassroomsPage.tsx",
                         "sha256":  "08AA5F18763D4125F92D4DFFEA9E7C99B523075A6A98110A9AF40871E72BAFF3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/CatechistsPage.tsx",
                         "sha256":  "C87352B80E8167248D21332C13A5B3DDA918E17A86BC9EE26C08629CB505D927"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
                         "sha256":  "56035B436B5FE396760D4844C0158E9971726C410CD3E4CD63299F4A8903FA94"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/render.tsx",
                         "sha256":  "A68EF0AEBC876C979E3BFF39E74C40C452F1570B1CE21850A0A9CE7389B42F99"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/table-pagination.test.tsx",
                         "sha256":  "CC65E3499D95637BFBB0B8169724839E96A8D3F4B19DFC718F4C3959FFE0777C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/academic-years-demo-service.test.ts",
                         "sha256":  "50D8B2CBF1BCAD8E4F03A2CE01509D619EC384F78874C754EBEEC4853CC2A8CA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
                         "sha256":  "0A95B9662EFA0915880483F2E8D6DD3026B4209D32EC930D3D4D320B363D1419"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/academic-years.spec.ts",
                         "sha256":  "503A2138F9EA1BE4DE2A48737CF97B4511B1D4AAF9ECAE3F333CC6CDDAD19247"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/classrooms-demo-service.test.ts",
                         "sha256":  "CEA601B83476D8A73EE905AEC7CAAE2A7FB329A0D075185BDF63B4BA16202D4B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
                         "sha256":  "161AA2EFC4E55691519883B339523DEF19653986A0E07558AA046875D2BD1695"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
                         "sha256":  "B6EEE5DC9A89B4953F8766B3DE86C386109A6E9E501F872C547112DACA37917B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/catechists-demo-service.test.ts",
                         "sha256":  "82AD1CA80FE3CE3D6E5E966BF69218A331ACA212553E667F1C70B1F2E247572A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/catechists-workspace.test.tsx",
                         "sha256":  "5998CDF9F5D674AE0E1D599602340846B4CEA440088F7B6F847CAE73E3E4024F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/catechists.spec.ts",
                         "sha256":  "E222AAC8FFC7B8C0C5C68CCA09E34A01317ED0EA6E7BD3AB35D85671500F8ABA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
                         "sha256":  "171392589079EBD0DD718F8DBF0AD485D9B959BAFF97BC321DC42B31F1386EA3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
                         "sha256":  "E7D7F4B1C7AA0DAF1C1B2F3AF52737C6A83014BCB7C2826E2A50D7367C149348"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
                         "sha256":  "217B636571BE0C5FE8D837D8AB0CFCBE42E5B457790599F650AEB82CFC902419"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts",
                         "sha256":  "5199749940BBA7286BE51A605AB7D2D530D3286941B7AEA1791E3C55AB2857FB"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/catalog-management-screens/spec.business.en.md",
                          "sha256":  "2BF98246E77E4E5D944C151384408574A24EFB5AD42C27A5C7571DCF79559B0E"
                      },
                      {
                          "path":  "docs/features/catalog-management-screens/spec.technical.en.md",
                          "sha256":  "81CAADCB98E6B741FA1A5CEB29083D588C1E8264FA1B16AFF670A3AE3E377570"
                      },
                      {
                          "path":  "docs/features/catalog-management-screens/plan.en.md",
                          "sha256":  "3303EC005961BAD9A30A8903442014AE320334479DD7CF3A03E30CC7FE89BAEE"
                      }
                  ],
    "test":  {
                 "command":  "pnpm verify (in src/EYMManagement.Web)",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  "docs/features/catalog-management-screens/test-output.log",
                                  "sha256":  "968E7CC627222FB8CA794A067CA66853191A5DF173435B3E0C254ECCC6F56C54"
                              }
             }
}
```