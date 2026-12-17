# Checklist handoff — <feature-id>

**Stage 5** · **Mode** Hard · **Role** `qa-test-engineer` · **Output** `docs/features/<feature-id>/checklist-report.md`

- Feature ID, checkout, Hard mode, profile, and author and fresh project chat references
- All `AC-*` and `TC-*` criterion IDs
- Project-relative paths and SHA-256 for the English specs, plan, approvals, `analysis.md`, and `tasks.md`
- Paths and hashes for any project context or skill input that affected a decision

## Prompt for an independent review

> Open a distinct fresh project chat with this handoff. Review the inputs as `qa-test-engineer` in the referenced checkout. Verify all fingerprints and run `CheckApprovals`. Check spec clarity, technical feasibility assumptions, the blast radius, criterion-to-task coverage, and proposed verification. Require each proposed test to protect a meaningful business rule, decision, state change, or failure path. Flag presence-only, incidental, implementation-mirroring, or duplicate coverage. Write the report below. Return `FAIL` for missing or stale evidence or a blocking finding.

## Report format

- Start with `Status: PASS` or `Status: FAIL`. Include the fresh project chat reference and input paths with SHA-256.
- Criterion table with source, plan/task coverage, behavior to verify, and result.
- Blocking issues with evidence and return stage. Use stages 1–4 for the affected business, planning, analysis, or task gap.

The coordinator advances to Test after the report passes for the current inputs.
