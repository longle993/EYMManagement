# Fast

Use this mode only after confirming all [Fast eligibility conditions](../ROUTING.en.md). One agent may coordinate, implement, and verify. Assign a specialist when the task warrants it.

| Stage | Work and exit evidence |
|---|---|
| F1 Inspect | Locate the affected code or documents and check relevant rules, expected behavior, dependencies, and existing gates. Record the routing decision and scope. |
| F2 Implement | Make a focused change. Add or update a regression test when existing coverage cannot catch the behavior change. Record the affected paths, test delta, or reason existing coverage is sufficient. Check affected locks before editing protected inputs. |
| F3 Verify | Review the diff and run applicable build, test, lint, and security checks. Verify existing applicable approvals and locks. Record actual command results, paths, the tested revision or snapshot, limitations, and PASS, FAIL, or BLOCKED. |

Use an execution summary, ticket, or PR for the evidence when no feature records are needed. Create new approvals, Test Locks, feature artifacts, or independent review contexts when an applicable contract requires them. Escalate when new risk or required controls exceed Fast. PASS requires successful current evidence for every applicable mandatory check.
