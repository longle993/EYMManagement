Status: FAIL

# Converge report for frontend operations follow-up

Hard Stage 8 · Codex · Independent Reviewer · Round 2

- The [Frontend operations Converge round 2](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:a310acc54468b7d8685c032072d8ab00309101502be6f451b883f81d75497b30) chat received the frozen handoff in its opening message. The [List APIs Missing FE Integration](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/0c7f3cb6-70ed-40a5-af9a-16e1cc83de6c) chat coordinated and authored the fix. The passing [Frontend operations checklist recheck](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:3e6b5d565c0ba68dd288741bfec6eafd47fb2802f24c8a77e1e2cb2c6d344762) is a separate project chat.
- Used Pstack blast-radius and principle-prove-it-works with frontend-review. A scoped Graphify query located the shared selector but omitted the two changed feature paths. Direct source tracing and Chromium runs supplied the feature evidence.
- Verified the [handoff](handoff-converge.md) SHA-256 `3E991B44F56D6D70D6F936DF3EE7842C8A188855B00C1EE6073E596C32DB2D9D` and all 20 frozen entries in its fingerprint table. PowerShell 7 ran `CheckMode`, `CheckApprovals`, `CheckTestLock` and `PreviewSnapshot` through `workflow/scripts/Verify-Workflow.ps1` for this feature, each exit 0. The recorded English approval candidates are `BF2421E89463203384BD2998AAFECD539EE4C32296638EF882148B57578EE6BB` for Business and `A758205F5945622F7B4B3AE48205389B7DA282008FDE5A8E353BF5C073F4DE01` for Plan. The PASS Checklist and independent QA replacement candidate `3654AEB0C3D84864AF672A0A0635A6FB14DED5D2900E0CCE6B3D85CD1BB0F9D4` match the locked evidence. [Checklist](checklist-report.md) · [QA lock](test-lock.json) · [Replacement evidence](test-evidence-replacement-3.md)
- The checkout at `D:/LongLe/Code/EYMManagement` is at `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. Each of the baseline, round 1 and round 2 manifests matches the exact 160 case-sensitive paths authorized in Tasks. Verified the protected files by SHA-256 and explicit absence. The original snapshot has 24 absences. Both tested snapshots have three. The round 2 manifest also matches every working-copy path and the snapshot in implementation evidence. [Tasks](tasks.md) · [Baseline manifest](baseline-paths.json) · [Implementation evidence](implementation-evidence.md)
- Compared `.artifacts/frontend-operations-followup-after-final` and `.artifacts/frontend-operations-followup-after-round-2-final` using the [round 1 manifest](tested-paths.json) at `2EC3A812483E8D2D7E0F6B83CDAD6DDC7AD7D3E450070CF47BA0E9377CEDC7F6` and the [round 2 manifest](tested-paths-round-2.json) at `85C6D008F208F4719BDEA92D104320DBFC9C05B413F83C043C1EDF70D5E74FEC`. The nine changed files listed below were the only diff targets. The scoped whitespace check reported no diagnostics with CRLF recognized as a line ending.

Workflow-Snapshot-SHA256: BED0DF41CE6043AC393CDAB4E839EB9097006C07E7EE7DDC8FA320C4C5A791AD

## Round 2 delta

Paths are relative to `src/EYMManagement.Web`.

- `src/components/ui/select-field.tsx`
- `src/features/catechist-attendance/CatechistAttendanceEditorDialog.tsx`
- `src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx`
- `src/features/catechist-attendance/catechistAttendanceService.ts`
- `src/features/child-enrollments/ChildEnrollmentsPanel.tsx`
- `src/features/child-enrollments/useChildEnrollments.ts`
- `tests/e2e/catechist-attendance.spec.ts`
- `tests/e2e/child-enrollments.spec.ts`
- `tests/e2e/year-read-scope.spec.ts`

## Execution evidence

- The protected acceptance log has SHA-256 `3EC3769E3A2C35648E0AEAC9BFC142B483D6576C6B1418F56B34878AA69C6544`. It records the exact locked `pnpm --dir src/EYMManagement.Web test:acceptance` command, the same snapshot digest at both ends and exit 0. It records 139 Vitest passes in 33 files and 122 Chromium Playwright passes, including the seven prior-finding cases. The run includes keyboard and responsive checks at 375, 768, 1024 and 1440 CSS pixels. [Acceptance log](../../../.artifacts/frontend-operations-followup-after-round-2-final/acceptance.log)
- The protected supplemental log has SHA-256 `60F62BEC68884457FF515E872BB117B2188732FF5153DEBC5EB1264FEDEA84DD`. The frozen handoff and implementation evidence associate it with the same protected candidate. It records exit 0 for `pnpm --dir src/EYMManagement.Web` with each of `typecheck`, `lint`, `build`, `test:production` and `api:check`. The one production browser case passed and all 118 generated API files matched. Independently reran the same five commands from the web directory under Node 22.22.2 and pnpm 10.32.1. All exited 0, with all 160 candidate paths verified immediately before and after. [Supplemental log](../../../.artifacts/frontend-operations-followup-after-round-2-final/supplemental.log)
- Independently ran the seven finding cases and two scope-recovery cases on the matching working copy with the command below. Exit 0, nine Chromium passes. The additional browser probes used synthetic route fixtures in ignored review files. Each probe used `pnpm exec playwright test --config <review-config> --workers 1` from the web directory. Both exited 0 because the assertions deliberately captured the incorrect second dispatch. [Navigation probe](../../../src/EYMManagement.Web/test-results/converge-review-r2/recovery-navigation.spec.ts) · [Stale-write probe](../../../src/EYMManagement.Web/test-results/converge-review-stale/recovery-stale.spec.ts)

```text
pnpm exec playwright test tests/e2e/catechist-attendance.spec.ts tests/e2e/child-enrollments.spec.ts tests/e2e/year-read-scope.spec.ts -g 'CV-01|CV-02|CV-03|mismatched enrollment year scope|sustained assignment page marker|classroom filters' --workers 3
```

## Criterion reconciliation

| Criteria | Verified result and remaining gaps |
|---|---|
| AC-07, TC-05 | The locked enrollment suite covers classroom and child contexts, later pages and a missing related grant. The independent scope-downgrade case held the new label read and verified that the previous name and enabled row actions disappeared. The mismatch case cleared rows and actions and recovered after retry. |
| AC-08, TC-05 | The locked browser run kept one active enrollment after repeat creation and required explicit transfer for a second same-year classroom. The selector returned focus to its trigger before closing, suppressing competing portal autofocus. The locked later-page picker, enrollment and attendance picker cases exercised selection through the shared control. |
| AC-09, TC-05 | The locked suite verifies same-year transfer, stale-source feedback and withdrawal of the selected enrollment. The independent transfer case reproduced a failed recovery read and verified that affected writes stayed blocked until a successful explicit retry in the mounted enrollment panel. |
| AC-10, TC-06 | The locked browser run exercised Vietnam month rollover in a different device timezone, register paging and filters, opening the exact record and displaying an existing QR check-in. |
| AC-11, TC-06 | The locked browser run exercised exact-second manual backfill, duplicate and invalid time handling. The independent navigation probe reproduced a duplicate submission before successful reconciliation. CV-03 remains open. |
| AC-12, TC-06 | The locked browser run exercised time-only correction and exact-record deletion, including stale replies. The independent stale correction probe reproduced a second PUT after the required refresh failed. CV-03 remains open. |
| AC-18, TC-10 | Independently verified three same-session attendance grant changes and the enrollment scope downgrade. The changed assignment test now waits for a visible retry while the mismatch is still active, and independently passed. Attendance recovery can still allow a second dispatch without a verified read. CV-03 remains open. |

## Prior findings and blocking evidence

### Security

- **CV-01 · RED FLAG · Resolved.** The dialog guard binds the open intent to the verified generation, access revision and live permission set. The dispatch guard checks current state again. Chromium confirmed that VIEW loss with CREATE retained, UPDATE loss and DELETE loss close the corresponding open dialog in the same session and send no write. [Dialog guard](../../../src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx#L258) · [Dispatch guard](../../../src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx#L474) · [Locked test](../../../src/EYMManagement.Web/tests/e2e/catechist-attendance.spec.ts#L586)
- **CV-02 · RED FLAG · Resolved.** Enrollment label keys include the access scope and year marker. Chromium reduced access in the same session, held the replacement classroom detail read, and verified that the cached label and enabled row actions were absent until the authorized replacement arrived. [Scoped label query](../../../src/EYMManagement.Web/src/features/child-enrollments/useChildEnrollments.ts#L186) · [Locked test](../../../src/EYMManagement.Web/tests/e2e/child-enrollments.spec.ts#L286)

### Correctness

- **CV-03 · High · Unresolved · Return to Stage 7.** After a simulated committed attendance POST lost its response, a recovery read failed and Save was disabled. Canceling the editor, opening Dashboard and returning through the attendance link in the same document discarded the workspace-local recovery state. The same form could then dispatch again. Chromium captured **two POSTs, three failed reads and zero successful recovery reads**. The state and ref gating writes belong to the mounted workspace instance. [Recovery state](../../../src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx#L271)
- **CV-03 · High · Unresolved · Return to Stage 7.** A stale correction receives an HTTP 404, then follows the general invalidation branch. If the read fails, the editor clears pending and re-enables Save. Chromium captured **two PUTs, one failed read and zero successful recovery reads** against the same stale record. A successful verified read must precede a retry in both cases. [Correction error path](../../../src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx#L611) · [Editor submit path](../../../src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceEditorDialog.tsx#L170)

Round 2 fails on CV-03. The coordinator owns archiving and any follow-up handoff. New locked regression coverage requires Stage 6 QA approval.
