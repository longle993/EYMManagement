# Test lock replacement evidence — Converge regressions

The [Round 1 Converge report](converge-round-1.md) identified three open findings. This candidate extends the preceding QA lock `BA350A69D2348CF69798CDB8D8239E625D7B932C1A42D6EEC10C9E722E840FDA` with observable regressions, plus one synchronization correction from the supplemental full verification.

| Case | Locked test input | Behavior |
|---|---|---|
| CV-01 | `tests/e2e/catechist-attendance.spec.ts` | The same session loses one of view, update or delete while a matching dialog is open. The obsolete dialog and restricted action disappear without dispatch. The view-loss case retains create access on the route. |
| CV-02 | `tests/e2e/child-enrollments.spec.ts` | A classroom label is cached, the operator's year scope narrows in the same session, and the fresh exact-ID label read is held. The prior name and its actions stay hidden pending verification. |
| CV-03 | `tests/e2e/catechist-attendance.spec.ts`, `tests/e2e/child-enrollments.spec.ts` | Attendance POST or PUT, or an enrollment transfer, commits before the response is lost. A failed reconciliation leaves writes blocked. A subsequent successful explicit retry reconciles the displayed state, with one captured write. |
| Supplemental verification | `tests/e2e/year-read-scope.spec.ts` | Wait for the visible retry action while the scope mismatch is still forced. Lift the fixture mismatch and click the same action only after the initial automatic recovery has settled. Three parallel repeats passed, along with three repeats of the classroom filtering scenario. |

Targeted Converge regression command (Node 22.22.2 and pnpm 10.32.1):

```text
pnpm --dir src/EYMManagement.Web exec playwright test tests/e2e/catechist-attendance.spec.ts tests/e2e/child-enrollments.spec.ts -g 'CV-01|CV-03|scope downgrade hides cached|failed read after a committed transfer'
```

Exit 1. All seven cases reached and detected the intended behavior gaps. The three attendance dialogs remained open after the applicable grant changed. The old classroom label remained while the new read was held. The enrollment control became available after the failed recovery read. The attendance POST triggered no recovery read and the attendance PUT re-enabled Save after a failed read.

The complete Test Lock command remains `pnpm --dir src/EYMManagement.Web test:acceptance`.
