# Stage 6 amended owner regression evidence

The PowerShell 7 harness .stage6/RunAmendedChecks.ps1 ran sequentially on the isolated eym-attendance-stage6-4c9a5c8a mirror, with the QR fixture selector amendment and no application change. The overlay and source snapshot are those in test-candidate.md. Each log begins with the exact invocation and ends with its exit code. Toolchain and fixture setup are unchanged.

- Focused workbook API filter. All 105 tests passed, exit 0. This includes the CatechistClassroomExcel tests and the ChildImportWorkbookTests class.
- Exact Web Access command. All 11 selected API tests passed. Component tests had 138 passes and seven expected feature reds. Browser acceptance had 122 passes and the one expected compact cancellation red. The earlier duplicate-selector failure did not recur. Overall exit 1.
- Exact reporting aggregate. SQL reporting has 37 passes and nine expected feature reds. Typecheck, lint, production build and OpenAPI drift all exited 0. Reporting browser had four passes and three expected feature reds. The nested full API suite passed 865/865. The lesson suite had 21 passes and seven expected feature reds. The nested QR runner short-circuited on the lesson result. Overall aggregate exit 1.
- Separately executed the skipped pagination and catalog bulk delete commands. All 18 pagination tests and 23 bulk delete tests passed, both exit 0.
- Separately executed the dedicated QR browser command. The persisted registration case passed. The live scanner case failed because its click locator also matches both the menu and workspace buttons. This path is distinct from the previously approved general QR selector fix. Exit 1. A scope decision is pending for a repair in this additional file.

- .stage6/amended-index.log AED260729105A6A39BF74CE594A29DFF3B2C457FA72B5E3597E91312094A3954
- .stage6/amended-workbook.log 5DE575C29C47FB56DB9FFB71CAEEA854221AACAD455113D14610B22ECAE44B5B
- .stage6/amended-web-login.log 15813522010DFD0F4E92860E84452357F84FC4C987C05C8D4FF56FF1A1EDC938
- .stage6/amended-reporting.log C3C602B0CF20E84522505A333C7A6966C6EC23271AA134B5964BBD76EF6D35A4
- .stage6/amended-Pagination.log CA4676947551E19400F41E4F621E7BB0FA05828AD10ADB8D27F42A9640D58DC7
- .stage6/amended-CatalogBulkDelete.log CA864D1FEAD726BD6D4BA58A5A4938A8273DC66DF76564FC9CB181C6CDD4B647
- .stage6/amended-qr-browser.log C64E916DB57D51B3DA53BCA523E7264A41483F9AE16679E765BBD81FF4DBD057
