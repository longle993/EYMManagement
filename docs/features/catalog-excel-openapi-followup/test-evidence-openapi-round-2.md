# QA replacement evidence for catalog-excel-openapi-followup

Exact command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'
Snapshot: D092C61B17188D6ADDCFCCC5196A14F2DED4F079C79A56F6A06A7D037C42CDEB
Runner log: .artifacts/openapi-round-2-catalog-excel-openapi-followup.log SHA-256 2B1D4D2317539B698333A1448AAE4564D4E63B6D8172B8AB72F455A88B2BCD60
Result: Passed!  - Failed:     0, Passed:     2, Skipped:     0, Total:     2, Duration: 7 s - EYMManagement.Api.Tests.dll (net10.0) Exit 0.
Only the separately reviewed TemplateTransportTests OpenAPI fact changed since the preceding candidate. It now verifies the effective year query including path-level metadata. Production and all other test inputs retain their reviewed content. No unfiltered run.
