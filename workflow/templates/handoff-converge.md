# Converge handoff — <feature-id>

**Stage 8** · **Mode** Hard · **Role** `reviewer` · **Output** `docs/features/<feature-id>/converge-report.md`

- Feature ID, checkout, Hard mode, profile, Checklist chat reference, independent Converge chat reference, author or fixing context reference, round number, selected review skill, and `AC-*` and `TC-*` criterion IDs
- Workflow artifact paths and SHA-256 for the English business and technical specs, plan, analysis, tasks, approvals, Checklist report, QA lock, and implementation evidence
- Exact authorized feature paths, with before/after hashes and explicit absence for additions and deletions. Record both paths of a rename. Include changed tests and source configuration.
- **Git target** · Record the base SHA for an uncommitted first round or the exact existing fix commit SHA and parent for later rounds. Verify they identify the correct before and tested states for the selected paths.
- **File snapshot target** · Record the protected before and after snapshots and the paths and SHA-256 of their manifests. For each fix, use the immediately preceding reviewed state as the before snapshot and compare only new changes.
- Test command, actual exit code and output evidence, and manifest of the files tested. For a fix, include prior report references and hashes, and IDs and status of unresolved findings.

Keep coordination-only artifacts outside the feature diff. Apply the [Converge review rules](../modes/HARD.en.md#converge-review-rules) to scope the inputs, protect sensitive values, and verify any security fix.

## Prompt for an independent review

> Open a separate fresh project chat with this handoff. Verify the review inputs, Git states or protected snapshot bytes, lock, and actual test outcome for the tested result. Compare the authorized path diff. Verify affected acceptance criteria and prior fixes. Document findings and verification evidence while leaving source, tests, and Git history to the coordinator. Redact sensitive values in findings and evidence. Write the report below.

## Report format

- Start with `Status: PASS` or `Status: FAIL`. Include the round, fresh project chat reference, actual author or fixing context, review skill and comparison method, exact targets and reviewed paths, and verified fingerprints.
- Criterion table with tested result, path or other verification evidence, and remaining gaps.
- `CheckTestLock` result and separate test command, exit code, relevant output, and identity of the tested state.
- New findings grouped by type with stable ID, severity, diff location, and return stage. Prior finding IDs with current status and correction evidence. All unresolved `RED FLAG` findings and other blocking findings.

The coordinator archives the report and requests another independent review after corrections if a round remains. Close only on PASS for the exact final state. A failed third round remains FAIL.

Include the [machine-readable closure block](../README.md#check-state-and-closure) for the final evidence. Archive the full report for each completed round.
