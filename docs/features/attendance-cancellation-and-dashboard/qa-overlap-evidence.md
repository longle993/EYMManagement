# Stage 6 evidence for Converge finding CVG-LOCK-01

Reconcile the six additional overlapping lock baselines identified in Converge round 1. This action changes QA metadata only. The authorized application and test paths still match the 53-path snapshot D8CCD3685E1FCE62BF3BE13A4C75B70EBC8077056C2B65F643225DC006041364.

The pre-amendment baseline matches each prior AttendanceContractTests.cs fingerprint. Each old lock already had 15 other file fingerprint mismatches before this amendment. The six owners use the same current accessible API source, test files and configuration in the project and mirror. Review the pre-existing drift and the proposed current test scope independently before approving replacements. No approved command is being changed. The six owners all pass CheckApprovals.

The two unfiltered owners use the exact nested API command already executed by the passing reporting aggregate. The four distinct filtered commands ran on the same verified mirror snapshot with a dedicated process-local temporary directory. Snapshot hashes were checked before the runs and again after each command. The earlier final QA approval covers the modified cutoff assertion itself.

## Executed commands and outputs

- account-catechist-and-year-access. docs/features/attendance-cancellation-and-dashboard/aggregate-test-output.log SHA-256 BA6763C09447276FD826710C2B90B41825B7B1EA266F0C23D63B67C47197A391. Full API command inside the successful aggregate. 865 passed.
- jwt-identity. docs/features/attendance-cancellation-and-dashboard/owner-test-output-jwt-identity.log SHA-256 64709DDB3E83D0C18BFE20452BCD81A2287AAF00E48886FCF18E7222E267FA0B. Passed!  - Failed:     0, Passed:   176, Skipped:     0, Total:   176, Duration: 3 m 27 s - EYMManagement.Api.Tests.dll (net10.0)
- catalog-excel-openapi-followup. docs/features/attendance-cancellation-and-dashboard/owner-test-output-catalog-excel-openapi-followup.log SHA-256 8007C7646283D7769498E3263E5D97D3C26EE57454FDD813F0C38F77F83462AE. Passed!  - Failed:     0, Passed:     2, Skipped:     0, Total:     2, Duration: 3 s - EYMManagement.Api.Tests.dll (net10.0)
- excel-import-export. docs/features/attendance-cancellation-and-dashboard/owner-test-output-excel-import-export.log SHA-256 6BB3245731ED4B3F90A4778C4E0D79C0BF0C138D2D63F7A3475C1CE90519EFD1. Passed!  - Failed:     0, Passed:   279, Skipped:     0, Total:   279, Duration: 3 m 16 s - EYMManagement.Api.Tests.dll (net10.0)
- catechist-attendance. docs/features/attendance-cancellation-and-dashboard/aggregate-test-output.log SHA-256 BA6763C09447276FD826710C2B90B41825B7B1EA266F0C23D63B67C47197A391. Full API command inside the successful aggregate. 865 passed.
- catechist-classroom-excel. docs/features/attendance-cancellation-and-dashboard/owner-test-output-catechist-classroom-excel.log SHA-256 9AA0DA5C1D989604CC390043EE16E89B2218C945E96FAF48F95DB1D5AB1FA194. Passed!  - Failed:     0, Passed:    44, Skipped:     0, Total:    44, Duration: 40 s - EYMManagement.Api.Tests.dll (net10.0)

## Locks under review

- docs/features/account-catechist-and-year-access/test-lock.json SHA-256 740BFF729924EA8E356165BF07D4E684E5439AD5F386C9DEAE2B81C80572A015
- docs/features/jwt-identity/test-lock.json SHA-256 0E38E5718CBF7598B0190DBF0632CF68CC6C2CA4C2B13829F561F7F30FC751C5
- docs/features/catalog-excel-openapi-followup/test-lock.json SHA-256 CA2538D456B7D25F127E82C2F0572CE70DA7BB73E16C64485BAC423DE96E7320
- docs/features/excel-import-export/test-lock.json SHA-256 8386509C10C8D39837A559AF51B7B867860EC64F2AC63A06572026A3D6D16A29
- docs/features/catechist-attendance/test-lock.json SHA-256 3B7FA518E058A9B8C17523BAFF8DDD96A78B57476351BE39C71944339914CBDB
- docs/features/catechist-classroom-excel/test-lock.json SHA-256 212E99E95D9A6B58A4C338A0AA449F610E0EAEBB2ACEEE1FFBC7D62DF28CC8E1
