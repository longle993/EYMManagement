# Converge handoff — <feature-id>

**Stage** 9 · **Role** `reviewer` · **Output** `docs/features/<feature-id>/converge-report.md`

Record the feature ID, project checkout, all `AC-*` and `TC-*` IDs, and the project-relative path and SHA-256 for the English feature specs, plan, tasks, approvals, Checklist report, test lock, and implementation evidence. Include the changed paths and the Git revision if the checkout matches it. For changes outside a committed revision, include project-relative source and configuration paths with SHA-256, plus deleted paths if applicable. Include the test command and expected evidence locations.

Record round `1`, `2`, or `3`, the review preset, and the exact Git target. For round 1 use `/review` → `Review uncommitted changes`, recording the base SHA and the working-tree diff snapshot. For rounds 2 and 3 use `/review` → `Review a commit`, recording the exact fix SHA and parent SHA. Include prior reports, their fingerprints, and unresolved blocking IDs. See the [Converge review rules](../WORKFLOW.en.md#converge-review-rules).

## Prompt for a new project chat

> Open `docs/features/<feature-id>/handoff-converge.md` in this checkout. Read only English workflow inputs. Use the recorded `/review` preset and confirm the exact target before reviewing. Report findings and verification evidence without changing source, tests, or Git history. Group new bugs by type, redact sensitive values in `RED FLAG` findings, and refer to old findings by ID and status. Write the report below into this checkout.

## Report format

- Status `PASS` or `FAIL`, round number, review preset, reviewer, chat reference if available, reviewed inputs, and the exact Git target. A failed third round includes `review limit reached`.
- Criterion table with criterion ID, code location, test location or other verification, and actual result.
- Exact verification command, exit code, and relevant evidence. Group new findings by type with stable ID, severity, diff location, and return step. Keep prior findings in a separate ID/status list and carry unresolved blocking IDs forward.

The main chat archives the round report and coordinates corrections. Open a fresh round only if one remains. If round 3 fails, escalate unresolved blocking IDs to the user and keep the feature open.

[Vietnamese reference](handoff-converge.vi.md)
