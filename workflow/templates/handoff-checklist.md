# Checklist handoff — <feature-id>

**Stage** 6 · **Role** `qa-test-engineer` · **Output** `docs/features/<feature-id>/checklist-report.md`

Record the feature ID, project checkout, all `AC-*` and `TC-*` IDs, and the project-relative path and SHA-256 for the English feature documents, both approval records, `analysis.md`, and `tasks.md`. Include relevant English context or skill paths and hashes if used in approval decisions.

## Prompt for a new project chat

> Open `docs/features/<feature-id>/handoff-checklist.md` in this checkout. Read only the English workflow and English documents listed in the handoff. Delegate the review to `qa-test-engineer` if the named role is available. Verify the input fingerprints and run `CheckApprovals`. Compare spec clarity, technical feasibility assumptions, task coverage, decisions, and criteria using the English inputs. Write the report below into this checkout. Report `FAIL` for missing or stale evidence or blocking findings.

## Report format

- Status `PASS` or `FAIL`, reviewer, chat reference if available, and reviewed inputs with SHA-256.
- Criterion table with criterion ID, requirement source, plan/task coverage, and result.
- Each blocking issue with evidence and the step to revisit. Use 2 for ambiguous business scope, 3 for technical gaps, and 5 for task gaps.

The main chat advances to Test when the report passes for the listed inputs.

[Vietnamese reference](handoff-checklist.vi.md)
