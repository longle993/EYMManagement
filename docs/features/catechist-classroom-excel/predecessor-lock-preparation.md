# Predecessor Test Lock preparation decisions

Independent replacement QA context `/root/predecessor_qa` reviewed applicability at source baseline `d17d2bea2b97c97ebeb03c07d05c10e688de2995`. The recorded historical approval references remain in their respective `test-lock.json` files. The recorded mixed-client delegated references and older chat references were unavailable as resumable local project contexts. The coordinator assigned an independent replacement owner for this preparation decision.

QA approved preparing the exact Stage 6 test candidate in `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-worktree` for all five applicable locks. Shared source, test files, and lock records stay frozen. The test author is `/root/test_author`. QA verified the 61 before-state entries in both checkouts and reviewed the current command restriction. No API tests ran during this decision.

| Predecessor lock | Shared integrity result | Decision for the isolated candidate |
| --- | --- | --- |
| `jwt-identity` | PASS | Authorize preparation. Preserve JWT and authorization contracts, existing grants, and the test history. An exact successor decision is still required. |
| `excel-import-export` | PASS | Authorize preparation. Preserve Children workbook transport and the pinned Children migration checks. An exact successor decision is still required. |
| `academic-years-classrooms` | Existing scope or content mismatch | Authorize preparation. Track pre-existing drift separately and preserve established Classroom constraints and migration assertions. |
| `children-and-catechists` | Existing scope or content mismatch | Authorize preparation. Track pre-existing drift separately and preserve person, assignment, and audit behavior. |
| `identity-role-permissions` | Existing scope or content mismatch | Authorize preparation. Track pre-existing drift separately and preserve grant reconciliation, original default grants, and pinned expectations. |

The first two locks and their evidence verified in the isolated baseline. The three older records have pre-existing scope mismatches in the shared checkout. Some of their documents and evidence also differ in line endings in the new checkout. Preserve the original historical records and distinguish those baseline differences from candidate edits.

Preparation approval covers isolated tests only. Exact successor approvals and any promotion require separately reviewed evidence and a decision for each applicable lock. The new feature's filtered command provides no execution evidence for any predecessor's unfiltered locked command. If an owner requires a broader run, promotion stays blocked unless an eligible evidence path is approved or the user explicitly expands the execution scope.
