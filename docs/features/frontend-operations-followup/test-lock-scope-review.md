# Shared test lock scope

The current feature is in Test with valid business and plan approvals. The previous Checklist remains the independent gate for this feature. The working tree contains test-candidate changes only within the protected frontend feature scope, plus the approved feature runner registration. The existing backend changes are outside that scope.

The shared frontend tests also appear in the closed Web Login and Access and Catechist QR Attendance records. The Retire Legacy Access Login record also contains frontend test paths. Their records describe earlier reviewed states. Preserve them as historical evidence. They report scope or content drift against the current checkout. The baseline manifest comparison identifies backend test content drift that predates this feature for Retire Legacy Access Login and Catechist QR Attendance. The Backend Operations Follow-up test lock still verifies in the current checkout.

The coordinator ran `CheckApprovals`, `CheckMode`, and `CheckTestLock` for the relevant saved scopes with `workflow/scripts/Verify-Workflow.ps1`. Before implementation, run `CheckTestLock` for this feature after independent approval and recording of its candidate.
