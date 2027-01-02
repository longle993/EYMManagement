# Test candidate — Backend operations follow-up

## Candidate and command

Stage 6. English business and Plan approvals verified. The independent recheck in `checklist-report.md` passed. Production source was the baseline `c3edcd8cf895a61779c38ad77019b5781fa9eb3d`. Only the planned test sources, runner and workflow artifacts changed. Test author contexts are `/root/senior_dev_access`, `/root/senior_dev_enrollment`, `/root/senior_dev_lesson`, and the coordinator for the runner, contract test and expected migration/vocabulary updates.

```powershell
node scripts/verify-backend-operations.mjs
```

The runner was executed from the root on .NET SDK 10.0.405 and isolated SQL Server LocalDB databases. Exit code 1 with no compile errors. The acceptance project reported 41 failed and 37 passed. The lesson-scheduling project reported 2 failed and 1 passed. Neither project skipped tests. Raw local output is under ignored `.artifacts/backend-operations-red.log`.

## Coverage and expected red

| Test family | Criteria | Baseline observation |
|---|---|---|
| `AccessLifecycleTests`, seven cases | AC-01–04, TC-01–02 | Reset has no route, and retirement and membership removal are absent. Existing routes cannot yet perform the committed authorization transition needed by the queued-writer cases. Assertions cover malformed HTTP versus HTTPS binding, password and session read-back, credential absence, post-reset bearer and renewal rejection, retained role grants and links, protected Administrator state and concurrency. |
| `ChildEnrollmentTests`, ten cases | AC-01, AC-05–07, AC-10, TC-03–05 | New grant lookup fails because the feature permission vocabulary is absent. Upgrade also lacks that vocabulary. Once available, cases exercise scoped reads and totals, competing/stale placement writes, eligible withdrawal and deletes, queued year/grant/parent deletion, and second-save rollback plus retry. |
| `LessonOccurrenceTests`, twelve cases | AC-01, AC-08–10, TC-06–07 | Occurrence PUT is absent, including queued cases that return 404 before waiting. The maximum-date QR summary returns 500 where an unavailable occurrence should return 409. The remaining assertions inspect live QR windows, exact boundaries, conflicts, recurrence behavior, serialization and attendance. |
| `BackendOperationsOpenApiTests`, one case | TC-01–07 | Development OpenAPI omits the reset operation. The test also checks all feature operations, bearer metadata and the typed JSON fields. |
| Existing migration and vocabulary tests | TC-03, TC-05, TC-07 | Exact history lacks `20261230000000_AddChildEnrollments`. Bootstrap still produces 10 functions and 42 function/action pairs. Eligible prior assertions still pass. The updated expectations require 11 functions, 46 pairs, and the same existing grants. |

Green behavior and the staged live OpenAPI comparison remain due in Implement. The baseline failures occurred before production edits.
