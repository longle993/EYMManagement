# Post-Converge predecessor follow-up

QA context /root/predecessor_qa approved the OpenAPI correction design for isolated preparation after Tasks scope approval and a fresh passing Checklist. Preserve the final reviewed application snapshot and its three archived Converge rounds.

Proposed additional scope entry: tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelTransportTests.cs
Original SHA-256: 698EF7DD8678CF3F40162B5B5ACF10BA9826F966A0D88BD015690A228FC2BE3E

Keep exact Child workbook route, method, response status and binary media expectations within the Children prefix. Verify the two new screens independently in the existing TemplateTransportTests feature file, including the Classroom-only academicYearId query metadata. The original feature test and predecessor lock records are still frozen.

The prior combined scoped run returned 503 instead of 422 on the over-limit Child export. The isolated repeat of the same row-boundary theory passed both inputs in 10 seconds with exit 0 on the unchanged application. Command: dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.Names_export_respects_the_last_Excel_row_and_recovers_after_capacity_rejection'
Log: .artifacts/child-excel-row-boundary-isolated.log
Log SHA-256: 1EF746AA359A16DCFD95E83D5F7B905CC91A5B06E37185D680C9DD0BE50CBE50
The original 503 was not reproduced in isolation. The operation has a 60-second budget. Timing pressure is a hypothesis because the initial run did not capture the returned problem code. Preserve the 422 expectation. If the result recurs, record the fixed problem code and elapsed time before changing production or the fixture.

The three-round Converge limit is exhausted for the original feature. Request an eligible review path for any subsequent correction to the final snapshot. QA requires separate approval of a predecessor scope change before two narrowed runner commands may replace the prior full-scope commands. No shared promotion is approved.
