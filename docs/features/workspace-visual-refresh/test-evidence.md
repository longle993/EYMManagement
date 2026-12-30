# Focused feature regression

Initial run snapshot SHA-256: 60032DE071E385B02C5E1391E4AE2B4285247FB049013B902D3FAA61D7BF10F7

Command from src/EYMManagement.Web: pnpm exec vitest run --maxWorkers=1 tests/component/data-table.test.tsx tests/component/table-pagination.test.tsx tests/component/classrooms-workspace.test.tsx tests/component/dashboard.test.tsx tests/component/login-page.test.tsx

Exit code: 1

```text

 RUN  v5.1.2 D:/LongLe/Code/EYMManagement/src/EYMManagement.Web

 ❯ tests/component/data-table.test.tsx (1 test | 1 failed) 5610ms
   × exposes configurable columns and selection-aware toolbar actions (AC-10, AC-16) 5606ms
pnpm.cmd : 
At line:13 char:1
+ pnpm.cmd exec vitest run --maxWorkers=1 tests/component/data-table.te ...
+ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: (:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/component/data-table.test.tsx > exposes configurable columns and selection-aware toolbar actions (AC-10, 
AC-16)
TestTimeoutError: Test timed out in 5000ms.
If this is a long-running test, pass a timeout value as the last argument or configure it globally with "testTimeout".
 ❯ tests/component/data-table.test.tsx:8:1
      6| import { renderWorkspace } from "../fixtures/render";
      7|
      8| it("exposes configurable columns and selection-aware toolbar actions (…
       | ^
      9|   const { user } = renderWorkspace(<ChildrenWorkspace />);
     10|   const table = await screen.findByRole("table");

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 4 passed (5)
      Tests  1 failed | 10 passed (11)
   Start at  18:08:11
   Duration  99.25s (import 40%, environment 29%, tests 19%, setup 9%, transform 3%)

     Import  179 modules were evaluated 456 times · 37.91s total, 40% of tracked time
             ~23.03s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation
```

## Retry of the test that timed out in the focused run

Workflow-Snapshot-SHA256: 60032DE071E385B02C5E1391E4AE2B4285247FB049013B902D3FAA61D7BF10F7

Command from src/EYMManagement.Web: pnpm exec vitest run --maxWorkers=1 --testTimeout=20000 tests/component/data-table.test.tsx

Exit code: 0

```text

 RUN  v5.1.2 D:/LongLe/Code/EYMManagement/src/EYMManagement.Web


 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  18:10:53
   Duration  17.56s (import 37%, environment 31%, setup 13%, tests 11%, transform 7%)
```
