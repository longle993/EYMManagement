# Final verification and transfer

The checkout contains all 53 paths from the tested mirror snapshot. The final transfer applied the independently approved cutoff assertion and PDF clipboard fixture only. LockTests recorded the five approved replacements and retained their history. CheckTestLock and CheckApprovals passed for the current feature. CheckTestLock also passed for the seven in-scope owner records:

- attendance-cancellation-and-dashboard
- backend-operations-followup
- catechist-attendance-report-dashboard
- catechist-qr-attendance
- current-academic-year
- frontend-operations-followup
- lesson-scheduling
- web-login-and-access

The exact feature command exited 0 with 108 cases on the saved snapshot. The exact reporting command also exited 0 on that same snapshot using a fresh process-local TEMP and TMP directory. It ran the exact nested QR command and full API command, 46 reporting API and seven reporting browser tests, 865 full API tests, 28 scheduling, 18 pagination, 23 bulk deletion, 145 component, 123 general browser and two dedicated live QR cases. Typecheck, lint, production build and OpenAPI drift returned 0.

The prior aggregate failed during Windows temporary Excel cleanup. The isolated replay passed three variants, and the final aggregate succeeded with a separate temporary directory. The QR fixture now activates the PDF tab and retries the copy action while preserving the original assertions.

Six historical locks captured the broad shared Acceptance directory. They already failed CheckTestLock before the final transfer, each with 15 other previously unmatched recorded test fingerprints. Their records remain archived at their existing revisions. The current amendment changes one path they captured, AttendanceContractTests.cs. They are listed here for the independent reviewer to assess applicability and scope.

- account-catechist-and-year-access
- jwt-identity
- catalog-excel-openapi-followup
- excel-import-export
- catechist-attendance
- catechist-classroom-excel

Snapshot SHA-256 D8CCD3685E1FCE62BF3BE13A4C75B70EBC8077056C2B65F643225DC006041364.
- test-output.log SHA-256 E9A736AEF8E643516B9B389FFD38CEF6E92E427DF0EAECC0A1E6E218CD7274A0.
- aggregate-test-output.log SHA-256 BA6763C09447276FD826710C2B90B41825B7B1EA266F0C23D63B67C47197A391.
