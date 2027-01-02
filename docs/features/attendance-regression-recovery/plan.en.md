# Regression recovery plan

Standard mode applies to the initial test fixture slice. The failure set spans template transport and child workbook import, with a shared attendance acceptance lock. The scope changes test inputs only and has no expected application, database, authorization, production transaction, or gate enforcement change. The coordinator will reassess routing if a production or security-sensitive cause is found.

1. Preserve the Report and Dashboard review snapshot and its canonical run. Stage workbook fixture corrections outside the active lock.
2. Align the synthetic deployment and workbook locale, and use a matching configured deployment when verifying a genuine Excel-saved workbook. Retain all acceptance assertions.
3. Execute the five identified tests on a separate working snapshot before proposing any locked input changes. Obtain independent QA review for the affected active lock. Record stale historical locks without rewriting their approval records.
4. Integrate the reviewed fixture changes with the restored lock and rerun the exact locked command. Extend this separate plan only for additional evidenced blockers.

```json workflow-scope
[
  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
  "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
  "src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
  "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
  "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportConfirmationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookTests.cs"
]
```

## Browser recovery slice

The base UI refresh b29b114 added Dashboard shortcuts and moved list pagination to the table footer. The separate browser candidate scopes menu targets to the main navigation and measures the intentional table footer without dropping the single-row, resolution, selection and functional assertions. The shared list create button regains a 44 by 44 pixel hit target while keeping its compact visual treatment. The first candidate runs outside locked paths. QA reviews test changes separately. The QR cases still require separate root-cause diagnosis, particularly the sign-in failure.

The QR browser slice remains Standard. It updates PDF assertions for the separate name fields on the current card, exercises checkbox selection through the keyboard, and triggers the existing focus refresh while the scan reply is held. The scanner must stop and suppress protected feedback. Close browser connections before the disposable HTTPS host. No permission, public API, storage, or release behavior changes are in this slice.

## Export retry synchronization

The completed request observer already used for the cancelled export also observes the successful retry. Wait for that request to finish server-side before the existing no-artifacts, zero-charge, released-slot assertions. The workbook response and literal-cell assertion remain covered. This is a Standard test synchronization change with no production or storage behavior changes.

## Self-reset browser teardown

The original tab unregisters its request routes after the self-reset assertions and tolerates callbacks cancelled during teardown. Keep the existing replacement-tab teardown and the credential, session replacement, and one-write assertions. This is a Standard test teardown change.
