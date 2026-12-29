Status: APPROVED

# Independent Stage 6 QA Re-Entry Review: QR Concurrency Barrier Lock Replacement (`catechist-qr-attendance`)

- **Feature**: `catechist-qr-attendance`
- **Workflow**: Hard, Stage 6 (Test) re-entry during Stage 7 (Implement), Codex profile
- **Review role**: Independent `qa-test-engineer` (`.codex/agents/qa-test-engineer.toml`)
- **Reviewer identity**: Independent review sub-agent in Antigravity harness (Gemini Neon Medium), conversation `08d181b0-c40f-4edf-a93a-f76abec97ed2`, distinct from the coordinator (`56140dce-67ad-4375-90d1-6eef2434a87c`), the `senior-dev` author/implementer, the original Stage 6 QA reviewer (`f3edaf0f-12b5-4ec1-b943-85c1ab4ba562`), and the Checklist chat
- **Reviewed frozen handoff**: `docs/features/catechist-qr-attendance/handoff-test-barrier.md` (SHA-256 `0D6B45AD9308AC59CFE28B715AF20534ACDA4C98EAEDA62A7427BFA5CAF5852D`)
- **Prior QA review (linked and retained)**: `docs/features/catechist-qr-attendance/test-review.en.md` (SHA-256 `9B54A27A8BCAE69C794DBF1A4C9762F34B56189C741D1E9403F3B7CD25FD9DD9`)
- **Active checkout mutation**: This review file (`docs/features/catechist-qr-attendance/test-review-barrier.en.md`) only. No source, test, lock, config, or original handoff was modified.

## Verdict

**APPROVED** for Stage 6 locked-test replacement of `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs` across all **8** affected locks, **strictly and exclusively against the exact `PreviewTests` digests listed in Section 5** (bound to `-Evidence docs/features/catechist-qr-attendance/handoff-test-barrier.md` and the exact staged file SHA-256 `D7F7A7985ABA37E04CCE31C39308FB801DA539D38886C7CF50F88ABE9580B7E8`).

- **Locks approved for replacement (8)**: `catechist-qr-attendance`, `account-catechist-and-year-access`, `catalog-excel-openapi-followup`, `catechist-attendance`, `catechist-classroom-excel`, `current-academic-year`, `excel-import-export`, `jwt-identity`
- **Locks unaffected (4 — do not replace)**: `assign-catechist-to-account`, `lesson-scheduling`, `retire-legacy-access-login`, `web-login-and-access`

All prior QA decisions, deferred Stage 7/8 verification items, and baseline approvals in [`test-review.en.md`](test-review.en.md) remain linked and in force. The full locked `node scripts/verify-catechist-qr-attendance.mjs` verification remains an implementation exit requirement after UI and schedule integration complete.

Any change to the staged `QrConcurrencyTests.cs`, `workflow.project.json`, or `handoff-test-barrier.md` invalidates these digests and requires a fresh `PreviewTests` and independent QA re-approval.

---

## 1. Input integrity and scope verification

1. **Frozen handoff and staged artifacts**: Verified every SHA-256 digest reported in `handoff-test-barrier.md`:
   - `docs/features/catechist-qr-attendance/handoff-test-barrier.md`: `0D6B45AD9308AC59CFE28B715AF20534ACDA4C98EAEDA62A7427BFA5CAF5852D` (matches active checkout and `.artifacts/catechist-qr-test-rehearsal`)
   - Active locked `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs`: `CCB1CB8AED369ECB513A87434B4AB71EBFF58EC9A2871118ACA002E336C438C1` (LF, 274 lines)
   - Staged `.artifacts/qr-lock-barrier/QrConcurrencyTests.cs`: `D7F7A7985ABA37E04CCE31C39308FB801DA539D38886C7CF50F88ABE9580B7E8` (LF, 281 lines; byte-identical to `.artifacts/catechist-qr-test-rehearsal/tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs`)
   - `.artifacts/qr-lock-barrier/UseQrBarrierCandidate.targets`: `21148DEB9F01EB37136F6D41B13190873AA42CA72BD0DC9AED6474C097392C04`
   - `.artifacts/qr-lock-barrier/qr-concurrency.log`: `78A46E757B10F250BA04492AEBC7A01E04F6C61EC931C411343A764FECCD0088`
   - `workflow.project.json`: `7BED5604A9D02479A3AD66AF8256BB016CC61891BD67EA2EED14E2FB14B89AC7` (byte-identical between active checkout and rehearsal; test commands and protected scopes are unchanged)
2. **Active checkout lock baseline**: `Verify-Workflow.ps1 CheckTestLock` exited `0` across all **12** locks in the active checkout.
3. **Rehearsal parity across all 12 locks**: Compared all **160** unique files across `inputs.files` of all 12 active locks plus every feature's `approval-business.json` and `approval-plan.json` between the active checkout and `.artifacts/catechist-qr-test-rehearsal`:
   - Exactly **1** file differs: `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs` (`CCB1CB8A...438C1` vs `D7F7A798...0B7E8`).
   - Zero approval or other locked-scope mismatches.
4. **Exact 8-lock membership**: Confirmed directly from `docs/features/*/test-lock.json` that `QrConcurrencyTests.cs` is fingerprinted by exactly the **8** locks named in `handoff-test-barrier.md` and is absent from `assign-catechist-to-account`, `lesson-scheduling`, `retire-legacy-access-login`, and `web-login-and-access`.

---

## 2. Diff review, proof of contention, and assertion preservation

Comparing active locked `QrConcurrencyTests.cs` against staged `.artifacts/qr-lock-barrier/QrConcurrencyTests.cs` confirms a single localized change inside `WaitForBlockedCountAsync` (lines 250–261), preserving LF line endings:

- **Locked query**:
  ```sql
  SELECT COUNT(*) FROM sys.dm_exec_requests
  WHERE database_id=DB_ID() AND blocking_session_id=@blocker
  ```
- **Staged query**:
  ```sql
  WITH blocked_requests AS (
      SELECT session_id FROM sys.dm_exec_requests
      WHERE database_id = DB_ID() AND blocking_session_id = @blocker
      UNION ALL
      SELECT waiting.session_id FROM sys.dm_exec_requests AS waiting
      INNER JOIN blocked_requests AS leading ON waiting.blocking_session_id = leading.session_id
      WHERE waiting.database_id = DB_ID()
  )
  SELECT COUNT(DISTINCT session_id) FROM blocked_requests
  ```

### Root cause and contention verification

1. **Production lock path verified**: Direct inspection of `src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs` confirms both `IssueOneAsync` and `ReissueAsync` call `LockCatechistAsync`, which executes `SELECT 1 FROM [dbo].[Catechists] WITH (UPDLOCK, HOLDLOCK, INDEX(PK_Catechists)) WHERE [Id] = @id;` inside a `ReadCommitted` transaction.
2. **SQL Server waiter chaining**: When `HoldCatechistLockAsync` holds `UPDLOCK, HOLDLOCK` on `dbo.Catechists` (`@blocker`), the first competing `UPDLOCK` waiter reports `blocking_session_id = @blocker` (`LCK_M_U`), and SQL Server's lock manager queues the second competing `UPDLOCK` waiter behind the first waiter (`blocking_session_id = waiter1.session_id`, `LCK_M_U`). Consequently, the prior direct-only query observed `COUNT(*) = 1` until `SET LOCK_TIMEOUT 5000` expired (as recorded in `docs/features/catechist-qr-attendance/backend-implementation.en.md`).
3. **Contention proof remains strict**:
   - The recursive CTE is rooted strictly at `database_id = DB_ID() AND blocking_session_id = @blocker` and scoped to the disposable test database (`waiting.database_id = DB_ID()`), counting `COUNT(DISTINCT session_id)`.
   - Before returning, `WaitForBlockedCountAsync` still requires every pending HTTP request task (`first`, `second`) to remain incomplete (`if (request.IsCompleted) Assert.Fail(...)`) while at least `expected` (`2`) distinct SQL sessions are actively blocked in `@blocker`'s wait chain.
   - Only after both requests are proven blocked at the SQL row lock does the test commit `issueTx` / `transaction`, releasing both competing requests simultaneously.
4. **No relaxed assertions**: Zero lines changed outside `WaitForBlockedCountAsync`'s SQL text.
   - `Two_concurrent_issues_keep_one_code_and_two_scans_keep_one_attendance` retains all assertions (`["issued", "skipped"]`, `[OK, Conflict]`, `qr_already_checked_in`, `1` `CatechistQrCodes`, `1` `AttendanceReferences`, `1` `[202612].CatechistAttendance`).
   - `Two_concurrent_reissues_leave_one_renderable_current_code_and_preserve_attendance` retains all assertions (both `204 NoContent`, new PNG differs from `previous`, old token returns `404 qr_code_unusable`, `1` `CatechistQrCodes`, `1` `AttendanceReferences`).
   - All other 4 test cases in `QrConcurrencyTests.cs` are byte-identical.

---

## 3. Verification of test-source selection and execution

1. **Actual MSBuild test-source selection**:
   - Inspected `.artifacts/qr-lock-barrier/UseQrBarrierCandidate.targets`: when `MSBuildProjectName == 'EYMManagement.Api.Tests'`, it removes `Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs` and includes `D:\LongLe\Code\EYMManagement\.artifacts\qr-lock-barrier\QrConcurrencyTests.cs`.
   - Independently ran:
     ```powershell
     $targets = (Resolve-Path '.artifacts/qr-lock-barrier/UseQrBarrierCandidate.targets').Path
     dotnet msbuild tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj "-p:CustomAfterMicrosoftCommonTargets=$targets" -getItem:Compile
     ```
     Confirmed exit `0` and that `D:\LongLe\Code\EYMManagement\.artifacts\qr-lock-barrier\QrConcurrencyTests.cs` is the **only** `QrConcurrencyTests` `Compile` item selected.
2. **Tested assembly fingerprints**:
   - `.artifacts/qr-barrier-test-build/bin/EYMManagement.Api/debug/EYMManagement.Api.dll`: `837DADDDBB5390F0D9F8685F1EB76863C2ACA88A4799A93324C688D38AC9A306` (matches `handoff-test-barrier.md`)
   - `.artifacts/qr-barrier-test-build/bin/EYMManagement.Api.Tests/debug/EYMManagement.Api.Tests.dll`: `E06ECDA17C46AD2FEF58E0D1F7D35D1F40BFE442AE92F46E7BA6D9E08BCBB16F` (matches `handoff-test-barrier.md`)
3. **Independent test execution**:
   - Ran the staged build directly with `--no-build` and `--verbosity normal`:
     ```powershell
     $targets = (Resolve-Path '.artifacts/qr-lock-barrier/UseQrBarrierCandidate.targets').Path
     dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/qr-barrier-test-build --no-build "-p:CustomAfterMicrosoftCommonTargets=$targets" --filter 'FullyQualifiedName~QrConcurrencyTests' --verbosity normal
     ```
   - **Observed outcome**: Exit `0` — **6 passed, 0 failed, 0 skipped (Total: 6, 19.71 s)**, matching `.artifacts/qr-lock-barrier/qr-concurrency.log` (`78A46E75...CD0088`).
   - Observed concurrent request timings confirm both competing `POST /api/catalog/catechist-qr/issue` (`166.85 ms` and `166.86 ms`) and both competing `POST /api/catalog/catechist-qr/{catechistId:guid}/reissue` (`47.00 ms` and `47.50 ms`) were held at the SQL barrier and released together cleanly.
   - Re-hashed both DLLs after `--no-build`; both digests remained unchanged.

---

## 4. Prior QA decisions retained

All prior Stage 6 QA decisions in [`docs/features/catechist-qr-attendance/test-review.en.md`](test-review.en.md) (`9B54A27A8BCAE69C794DBF1A4C9762F34B56189C741D1E9403F3B7CD25FD9DD9`) stay linked and unchanged, including:
- Deferred Stage 7/8 checks (`422 export_capacity_exceeded`, `409 qr_reissue_requires_code`, `413 request_too_large`, `415 unsupported_media_type`, digest-based scan during QR key-ring outage, UI-only management/reissue-cancel/account-popup checks, and rollout rehearsal for certificate rotation, backup restore, and cross-version workbook import).
- Full locked `node scripts/verify-catechist-qr-attendance.mjs` exit requirement after T03 and T05 complete.

---

## 5. Approved `PreviewTests` replacement digest matrix (8 affected locks)

Generated and independently verified via:

```powershell
& "$env:TEMP/eym-workflow-pwsh/v7.7.1/pwsh.exe" -NoProfile -File workflow/scripts/Verify-Workflow.ps1 PreviewTests <FeatureId> -ProjectRoot .artifacts/catechist-qr-test-rehearsal -Evidence docs/features/catechist-qr-attendance/handoff-test-barrier.md
```

Every invocation exited `0`. All 8 locks below are **approved for replacement** strictly against these exact digests. When running `LockTests`, supply a **fresh** `-Reference` citing this QA review (`docs/features/catechist-qr-attendance/test-review-barrier.en.md` / conversation `08d181b0-c40f-4edf-a93a-f76abec97ed2`) distinct from the prior `reference` (`test-review.en.md` / `9B54A27A...`) and a `-Reason` noting the Stage 6 re-entry fix to `QrConcurrencyTests.WaitForBlockedCountAsync` to traverse SQL Server's chained `UPDLOCK` waiter graph.

| Affected lock owner | Prior `reviewedDigest` (to be archived) | Approved replacement `PreviewTests` Digest (`-Evidence docs/features/catechist-qr-attendance/handoff-test-barrier.md`) | Locked command (unchanged) |
| --- | --- | --- | --- |
| `catechist-qr-attendance` | `12B5A9DDA3C35AB7595444CDC5BBF17581D8D32428EBA1844C4FB7ABB21B047F` | `B748107E92568E4CA85B502CD4D22E5FB686651D5A46C2D181B5077D68D1F61B` | `node scripts/verify-catechist-qr-attendance.mjs` |
| `account-catechist-and-year-access` | `CC06DEE931CE5B7D0485AEB9D877FC0D071B4819CF01038A1D7EE70BB9965ECA` | `0A9B40FCCA48FD20E51E8BEE4E52491061C68B8A44DA25A235D13E73486AA8AE` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` |
| `catalog-excel-openapi-followup` | `C835E65A4A56D6DF8D8D74264A558A56CBF839138F111217D568A3EC0A9A33DC` | `98AD5C8F0B89EB4609B9A2804DD36FA9F5EDA9A6E45033F2694AF89A7447209E` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.OpenAPI_lists_only_approved_directional_methods_and_advertises_binary_media|FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.TemplateTransportTests.OpenAPI_documents_catechist_and_classroom_workbook_paths_and_classroom_year_filter'` |
| `catechist-attendance` | `3F9737839B3A75C17844372DB74F39480D3A6CA2D034FF1DDC91A354151F4073` | `4694353212D8E00D2C7BB5621A8FF185268810A6BE305EE6927B94A10E9E8A47` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` |
| `catechist-classroom-excel` | `3152ECE16A33DFD2A1D051CC330FB289A2AC8A31F18DE94AF20F99FC0E83ABC4` | `6E10F0DBBF9D14390AD2E1D3AA9118D01EFFAFB395D674B17B7FAD0089901C8C` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'` |
| `current-academic-year` | `8B977E56D1DABBA43356D193A71ABADE8B5867B8D8DE4F40A9CFBEEE415AB4C9` | `6B891FD4E8C737ADE852FA9E46BD5A0D225CF0F5CD078C03D1393105955EF4DA` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` |
| `excel-import-export` | `A6511278802D4EB02ED8BA0D7E658D006120383A574AE4C720F85C5ADAA262EF` | `0E88054EB109C6034BD0AD1DC32581E8866619524538B68EA1770ECED89BB14A` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelTransportTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConcurrencyTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportConfirmationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExportTemplateTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.'` |
| `jwt-identity` | `9EE89C61FA3EE36F3F4895116E9C2A28205A586899BFB4F51C17EB9B0793B922` | `F21A1B3A8912C68DB64C1560EB1FE9316B74A4269E5177FECDAA1DB011C5E381` | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.JwtAuthenticationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.IdentityAccessTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AuthorizationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.HttpContractTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.AccessMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildrenAndCatechistsPersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.PersistenceTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.SqlServerConfigurationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelMigrationTests.|FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.ChildExcelPermissionTests.'` |

---

## 6. Coordinator instructions for applying the approved lock replacement

1. Copy `.artifacts/qr-lock-barrier/QrConcurrencyTests.cs` (SHA-256 `D7F7A7985ABA37E04CCE31C39308FB801DA539D38886C7CF50F88ABE9580B7E8`, LF) over `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs` byte-for-byte.
2. Re-run `PreviewTests` on the active checkout for all 8 affected features with `-Evidence docs/features/catechist-qr-attendance/handoff-test-barrier.md` and confirm every digest matches Section 5 exactly.
3. Run `LockTests` for all 8 affected features using a fresh `-Reference` citing this review (`docs/features/catechist-qr-attendance/test-review-barrier.en.md` and its SHA-256) and an explicit `-Reason`, verifying each prior `test-lock.json` is archived under `docs/features/<feature>/test-lock-history/`.
4. Run `CheckTestLock` across all 12 locks (8 replaced + 4 unaffected) and confirm all exit `0`, then resume Stage 7 implementation.
