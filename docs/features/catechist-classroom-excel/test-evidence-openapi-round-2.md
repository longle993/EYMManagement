# QA replacement evidence for catechist-classroom-excel

Exact command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
Snapshot: D092C61B17188D6ADDCFCCC5196A14F2DED4F079C79A56F6A06A7D037C42CDEB
Runner log: .artifacts/openapi-round-2-catechist-classroom-excel.log SHA-256 55420EE3B9B57A474D0D2C655DD1D0ADE14BDDB1B87E636D5049CE3A1AD2B603
Result: Passed!  - Failed:     0, Passed:    44, Skipped:     0, Total:    44, Duration: 40 s - EYMManagement.Api.Tests.dll (net10.0) Exit 0.
Only the separately reviewed TemplateTransportTests OpenAPI fact changed since the preceding candidate. It now verifies the effective year query including path-level metadata. Production and all other test inputs retain their reviewed content. No unfiltered run.
