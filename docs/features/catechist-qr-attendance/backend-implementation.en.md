# Backend implementation evidence for `catechist-qr-attendance` (T01, T02, T04)

- **Stage**: Hard Stage 7 (Implement — `senior-dev`, backend units T01, T02, T04)
- **Scope boundary**: Authorized backend paths for T01, T02, T04 plus `src/EYMManagement.Api/README.md`. T03 (`LessonSchedules`), Web, tests, lock files, approvals, and workflow state were not modified.
- **Test lock verification**:
  - Pre-edit: `Verify-Workflow.ps1 CheckTestLock catechist-qr-attendance` -> exit `0` (`CheckTestLock passed for catechist-qr-attendance.`)
  - Post-edit: `Verify-Workflow.ps1 CheckTestLock catechist-qr-attendance` -> exit `0` (`CheckTestLock passed for catechist-qr-attendance.`)
- **EF model check**: `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api --no-build -- --environment Development` -> exit `0` (`No changes have been made to the model since the last migration.`)

## Implemented paths

### T01 — Permissions, authorization policy, and additive migration
- `src/EYMManagement.Application/Access/CatalogPermissionKeys.cs` — added `CATECHIST_QR` (`VIEW`, `ISSUE`, `EXPORT`, `REISSUE`) and `QR_ATTENDANCE` (`SCAN`) to `Functions` (10), `Actions` (10), and `Pairs` (42), keeping `BootstrapGrants` unchanged (23).
- `src/EYMManagement.Api/Security/AccessAuthorization.cs` — added `CatechistQrRoster` JWT policy and handler backed by `IAccessPolicyReader.HasAnyGrantAsync` for the four `CATECHIST_QR` actions.
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrCode.cs` — audited entity for `dbo.CatechistQrCodes`.
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrModel.cs` — EF mapping (`CatechistId` PK + cascading FK to `dbo.Catechists`, unique `binary(32)` `UX_CatechistQrCodes_TokenDigest`, `varbinary(512)` `ProtectedPayload`, `UseSqlOutputClause(false)`).
- `src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs` — registered `CatechistQrModel.Configure(modelBuilder)`.
- `src/EYMManagement.Infrastructure/Persistence/Migrations/20261229000000_AddCatechistQrCodes.cs`
- `src/EYMManagement.Infrastructure/Persistence/Migrations/20261229000000_AddCatechistQrCodes.Designer.cs`
- `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs`

### T02 — QR lifecycle, isolated Data Protection ring, and PNG/PDF rendering
- `src/EYMManagement.Application/Catalog/CatechistQr/CatechistQrContracts.cs` — redacted `QrToken` (canonical `eym-qr-v1.` + 43-char unpadded base64url + SHA-256 digest), DTOs, `ICatechistQrStore`, and batch/roster validation.
- `src/EYMManagement.Application/Catalog/CatechistQr/CatechistQrHandlers.cs` — MediatR queries/commands and FluentValidation validators.
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrPayloadProtector.cs` — singleton isolated QR-only `DataProtectionProvider.Create` ring (`CatechistQr:KeyPath`, `CatechistQr:ApplicationName`, `CatechistQr:KeyCertificatePath`, `CatechistQr:KeyCertificatePassword`, `CatechistQr:DecryptionCertificates`, `CatechistQr:AllowInitializeKeyRing`), rejecting overlap with `DataProtection:KeyPath`, unencrypted key files, missing cert, or uninitialized ring when `AllowInitializeKeyRing` is false; returns `503 qr_render_unavailable` without mutating keys or DB rows.
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrRenderer.cs` — `QRCoder` `1.10.0` (`PngByteQRCode`) for PNG and MIT-licensed `PDFsharp` `6.2.4` vector QR + embedded `BeVietnamPro-Regular.ttf` (`IFontResolver`) for A4 printable PDF with 8 MiB pre-base64 cap (`422 export_capacity_exceeded`).
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/Fonts/BeVietnamPro-Regular.ttf`
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/Fonts/OFL.txt`
- `src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs` — parameterized Vietnamese `đ`/`d` + accent-insensitive roster search, per-ID transactional `UPDLOCK, HOLDLOCK` issue/reissue with digest-collision retry, single-statement self reads and group PDF export reads.
- `src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj` — pinned `QRCoder` `1.10.0`, `PDFsharp` `6.2.4`, and embedded font resource.
- `src/EYMManagement.Api/Access/CatechistQrAccessEndpoints.cs` — `/api/access/catechist-qr/roster`, `/api/access/me/catechist-qr`, `/api/access/me/catechist-qr/image`.
- `src/EYMManagement.Api/Access/AccessEndpoints.cs` — registered and mapped `CatechistQrAccessEndpoints`.
- `src/EYMManagement.Api/Catalog/CatechistQr/CatechistQrEndpoints.cs` — `/api/catalog/catechist-qr/{catechistId:guid}/image`, `/issue`, `/{catechistId:guid}/reissue`, `/{catechistId:guid}/export`, `/export`.

### T04 — QR attendance window, lessons, summary, scan, problem mapping, and middleware
- `src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceWindow.cs` — shared Vietnam `+07:00` minute-precision window bounds, bigint-safe clamping, 7-day horizon, and exact finish cutoff.
- `src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceContracts.cs` — `QrLessonKey`, `QrLesson`, `QrAttendanceLessonsResponse`, `QrAttendanceSummary`, `QrAttendanceReceipt`, `IQrAttendanceReader`, `IQrAttendanceStore`.
- `src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceHandlers.cs` — MediatR queries/command and validators.
- `src/EYMManagement.Infrastructure/Catalog/QrAttendance/SqlQrAttendanceReader.cs` — active horizon lessons (started first, chronological, ScheduleId tie-break) and single-statement distinct summary + top-10 recent ordered by `MAX(CheckedInAt) DESC, CatechistId ASC` using `AttendanceMonthStorage.FindExistingAsync` before opening any read transaction.
- `src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs` — implemented `IQrAttendanceStore.ScanAsync` sharing `BeginAttendanceScheduleWriteAsync`, `LockCatechistAsync`, `AttendanceMonthStorage.GetOrCreateAsync`, and extracted `InsertAttendancePairAsync`; rechecks live `QR_ATTENDANCE:SCAN` grant and server clock after lock/provision waits and again before commit.
- `src/EYMManagement.Api/Catalog/QrAttendance/QrAttendanceEndpoints.cs` — `/api/catalog/qr-attendance/lessons`, `/lessons/{scheduleId:guid}/{lessonDate}/summary`, `/lessons/{scheduleId:guid}/{lessonDate}/scan`.
- `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs` — registered and mapped `CatechistQrEndpoints` and `QrAttendanceEndpoints`.
- `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` — mapped `qr_code_unusable` (404), `qr_not_issued` (404), `qr_reissue_requires_code` (409), `qr_lesson_unavailable` (409), `qr_window_closed` (409), `qr_already_checked_in` (409), `request_too_large` (413), `qr_render_unavailable` (503), `qr_write_unconfirmed` (503).
- `src/EYMManagement.Api/Program.cs` — added `Cache-Control: no-store` for `/api/catalog/catechist-qr*` and `/api/catalog/qr-attendance*`, and 8 KiB body limit (`413 request_too_large`) for QR JSON POST routes.
- `src/EYMManagement.Infrastructure/DependencyInjection.cs` — wired `CatechistQrPayloadProtector`, `CatechistQrRenderer`, `ICatechistQrStore`, `IQrAttendanceReader`, and `IQrAttendanceStore`.
- `src/EYMManagement.Api/README.md` — documented QR permissions, `no-store`, 8 KiB / 8 MiB caps, isolated key ring settings, rotation, and rollback.

## Verification commands and results

1. `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/qr-backend-build --no-build --filter "FullyQualifiedName~CatechistQrAttendance|FullyQualifiedName~AccessMigrationTests|FullyQualifiedName~AttendancePersistenceTests|FullyQualifiedName~PersistenceTests|FullyQualifiedName~AccountCatechistLinkPersistenceTests|FullyQualifiedName~SqlServerConfigurationTests|FullyQualifiedName~ChildrenAndCatechistsPersistenceTests|FullyQualifiedName~CatechistClassroomExcel.PermissionTests|FullyQualifiedName~ChildExcelPermissionTests"`
   - **Exit**: `1`
   - **Result**: **131 passed, 2 failed, 0 skipped (133 total, 2m 4s)**.
   - All 116 vocabulary, migration-history, persistence, and permission tests passed.
   - 15 of 17 `CatechistQrAttendance` acceptance tests passed (`QrAuthorizationTests` 2/2, `QrLifecycleTests` 3/3, `QrScanTests` 5/5, `QrDeploymentTests` 1/1, `QrConcurrencyTests` 4/6).
2. `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api --no-build -- --environment Development`
   - **Exit**: `0` (`No changes have been made to the model since the last migration.`)
3. `Verify-Workflow.ps1 CheckTestLock catechist-qr-attendance`
   - **Exit**: `0` (`CheckTestLock passed for catechist-qr-attendance.`)

## Blocked locked-test finding (return to QA for review)

The only 2 failures in the 133-test run are `QrConcurrencyTests.Two_concurrent_issues_keep_one_code_and_two_scans_keep_one_attendance` and `QrConcurrencyTests.Two_concurrent_reissues_leave_one_renderable_current_code_and_preserve_attendance`, both at `QrConcurrencyTests.WaitForBlockedCountAsync` (`tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs:250-269`, locked):

- Both production paths (`IssueOneAsync` and `ReissueAsync`) acquire the spec-mandated `SELECT 1 FROM [dbo].[Catechists] WITH (UPDLOCK, HOLDLOCK, INDEX(PK_Catechists)) WHERE [Id] = @id`.
- Detailed test logs confirmed both concurrent requests blocked for the full 5,000 ms `SET LOCK_TIMEOUT 5000` (`5053.0 ms` and `5053.1 ms`).
- Direct SQL Server LocalDB verification proved why `WaitForBlockedCountAsync` never reached `COUNT(*) >= 2`: when `blocker` (e.g., SPID 53) holds `UPDLOCK, HOLDLOCK`, the first waiter (SPID 54) reports `blocking_session_id = 53` (`LCK_M_U`), and SQL Server's lock manager chains the second `UPDLOCK` waiter (SPID 55) behind the first waiter (`blocking_session_id = 54`, `LCK_M_U`), not directly to `53`.
- Because `WaitForBlockedCountAsync` queries `WHERE database_id=DB_ID() AND blocking_session_id=@blocker` without walking the blocking chain (e.g. a recursive CTE rooted at `@blocker`), `COUNT(*)` stays `1` until `LOCK_TIMEOUT 5000` fires.
- Per workflow rules, locked `QrConcurrencyTests.cs` was not modified. This requires QA review and lock replacement to walk the SQL blocking chain in `WaitForBlockedCountAsync`.

## Remaining checks for Stage 7/8 closure

- QA review/update of `QrConcurrencyTests.WaitForBlockedCountAsync` to walk the SQL blocking chain, then rerun of `QrConcurrencyTests` (expect 6/6 pass).
- T03 (`LessonSchedules`), T05 (OpenAPI/Orval regeneration and Web flows), and T06 (rollout rehearsal: certificate rotation, backup restore, cross-version workbook import confirmation, and digest-based scan during QR key-ring outage).
- Explicit verification of QA-deferred edge checks: `409 qr_reissue_requires_code` on an unissued catechist, `413 request_too_large` (>8 KiB QR JSON body), `415 unsupported_media_type`, and `422 export_capacity_exceeded` (>8 MiB PDF).
- Full locked `node scripts/verify-catechist-qr-attendance.mjs` after T03/T05 complete.
