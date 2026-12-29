# Catechist QR attendance baseline evidence

Source revision `e4c62d78fb8c7c8d4d8bba077b80bf104b037796`. [Before-state manifest](before-state.json) records the exact selected files. The approved candidate passed [independent Checklist](checklist-report.md).

| Verification at baseline | Result |
| --- | --- |
| `Verify-Workflow.ps1 CheckApprovals catechist-qr-attendance` under PowerShell 7.7.1 | Exit 0 |
| `Verify-Workflow.ps1 CheckTestLock <feature>` for all 11 existing locks in the main checkout and the byte-preserving local rehearsal copy | Exit 0 for each invocation |
| `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~LessonScheduleConcurrencyTests'` | Exit 0; 9 passed |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~AccessMigrationTests\|FullyQualifiedName~AttendancePersistenceTests\|FullyQualifiedName~CatechistClassroomExcel.PermissionTests\|FullyQualifiedName~ChildExcelPermissionTests'` in the rehearsal copy | Exit 0; 31 passed |
| `corepack pnpm exec vitest run tests/unit/access-service.test.ts` from the Web project with Node 24.22.1 and pnpm 10.32.1 | Exit 0; 7 passed |
| `pnpm exec vitest run tests/component/attendance-schedules-workspace.test.tsx tests/component/dashboard.test.tsx` from the Web project in the local rehearsal copy with Node 22.22.2 and pnpm 10.32.1 | Exit 0; 2 files and 7 tests passed |

The rehearsal copy has no Git metadata. All existing locks passed before overlaying any candidate files, protecting against checkout line-ending differences. SQL Server LocalDB uses the installed instance; tests create disposable databases. These baseline observations precede the feature tests and establish existing behavior only.
