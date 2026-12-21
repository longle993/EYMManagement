# Independent Test QA decision — Catalog Excel OpenAPI follow-up

**APPROVE** exact candidate `1468F85C9CBFC0887F5C9CA8F1BF9805BF566E44B9C97ACBDF45407A1FEF8D79`, bound to Test evidence SHA-256 `FF287A5F6FA014708E08FC8704005A7AC6DFB36DBDD44A930C8059E32E8FEF7D`. Independent QA context `/root/predecessor_qa` reviewed the isolated candidate. The separate fresh Checklist context `01a292fa-a2f9-70f3-9c13-acee675451c4` returned PASS, report SHA-256 `BC4CC86706F887A44F43321B7D57C16AA33C33C0DB1A0281474909B2766C91B2`. The follow-up approvals passed and I reproduced the digest using `PreviewTests catalog-excel-openapi-followup -Evidence docs/features/catalog-excel-openapi-followup/test-evidence.md`. [Evidence](test-evidence.md) · [Checklist](checklist-report.md)

| Path | Reviewed candidate SHA-256 | Review |
| --- | --- | --- |
| `ChildExcelTransportTests.cs` | `3A6C9A12484412F5291F1C9D88A149B8CB1766A4385F3BECDE87C5526C2212A4` | Only the inventory predicate changes. It checks the exact six Children paths and preserves methods, statuses and binary media assertions. |
| `TemplateTransportTests.cs` | `96A4BD9411E930DE4F565C124953685AF581F6997ED5660D6D39243E3ADCA528` | Adds one Development OpenAPI fact. It covers both independent six-route sets, exact methods, binary request and response schemas, the optional Classroom UUID year query, and absence of that query on every other covered workbook operation. |
| `workflow.project.json` | `62557501D22268B8524B980108642E155EBB5AF189DC0579D2E24C6A7C95F486` | The three new command strings match Plan. The original feature command, project default, paths and exclusions retain their values. The supported mode list has a formatting-only change. |

All three protected baseline copies match the saved before-state manifest. Of the 61 original feature round-three paths, only the expected `TemplateTransportTests.cs` differs. [Plan](plan.en.md) · [Before-state manifest](before-state.manifest.json)

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
```

The author evidence identifies that exact selector and exit 0. Captured stdout SHA-256 `1EF746AA359A16DCFD95E83D5F7B905CC91A5B06E37185D680C9DD0BE50CBE50` confirms compilation and two passes with zero failures or skips in 10 seconds. Aggregate stdout omits method names and is byte-identical to the earlier two-case row-boundary log. Execution identity comes from the author run record and exact equality selector. The preceding red evidence is the Child inventory mismatch against the old predicate. I did not execute API tests in this review.

The coordinator may record this exact follow-up lock. The original feature and both predecessor successor locks require separate approvals of their exact candidates. Shared promotion remains pending.
