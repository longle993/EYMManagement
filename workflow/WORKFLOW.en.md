# Spec-driven feature workflow

Start from the smallest feature with an observable outcome. Use one main chat to coordinate stages 1–5 and 7–8 and two distinct fresh project chats for stages 6 and 9. Keep state in `docs/features/<feature-id>/` so another chat can resume from the last verified artifact. Use lowercase slugs for feature IDs. The coordinator owns the feature files and delegates work to agents by role.

## English authority and role approvals

Read only the English versions of project documents and skills, including context, templates, handoffs, and reports. Vietnamese Markdown and HTML are reference copies for people. When producing a Vietnamese copy, translate from the English source and preserve criterion IDs and decisions. Use English inputs alone for reviews, decisions, handoffs, and approvals. Show only the English artifact to its approver. Generate the candidate digest with the corresponding `Preview` action and include it with the approval request. Record a real user response for business scope, an explicit Tech Lead report for the technical spec and plan, and explicit QA approval for the test baseline. Pass the reviewed digest when recording approval. Updating a document invalidates its prior approval and any gate that used that changed version.

## Stages

| Stage | Owner and interaction | Exit evidence |
|---|---|---|
| 1. Specify | `specification` and user | `spec.business.en.md` and `.vi.md` with actors, scope, business rules, examples, and numbered acceptance criteria |
| 2. Clarify | `specification` and user | Resolved material ambiguity and `approval-business.json` for the English spec |
| 3. Plan | Coordinator and `tech-lead` | Paired `spec.technical` and `plan` documents. Tech Lead approves the EN technical spec and plan for the approved business version. Record `approval-plan.json`. Ask the user before changing business scope. |
| 4. Analyze | AI | `analysis.md` listing alignment or gaps among both specs and the plan. Return business gaps to 2 and technical gaps to 3. |
| 5. Tasks | AI | `tasks.md` with ordered task IDs, dependencies, planned files, criterion IDs, and how to verify each unit of work |
| 6. Checklist | `qa-test-engineer`, **fresh chat** | `checklist-report.md`, with pass/fail, English input fingerprints, coverage by criterion, and corrections routed to their owning steps |
| 7. Test | Test-writing AI and `qa-test-engineer`, main chat | Executable tests, criterion mapping, exact command and actual red evidence, QA approval and `test-lock.json`. Document why an existing correct behavior already passes when applicable. |
| 8. Implement | `senior-dev` | Production changes, `CheckTests` before and after, actual test outputs and changed paths in `implementation-evidence.md` |
| 9. Converge | `reviewer`, **second fresh chat** | `converge-report.md` with the reviewed implementation revision, test evidence, per-criterion findings, and final status after any corrections |

## Handoffs and rework

1. Use the [Checklist handoff](templates/handoff-checklist.md) and [Converge handoff](templates/handoff-converge.md). Record project-relative input paths and SHA-256 for the exact reviewed files. The receiving chat verifies them and includes them in its report. Stop on missing or changed evidence and ask the coordinator for a refreshed handoff.
2. Open each gate as a new chat in the same project or checkout if the client has that capability. Otherwise use the copyable prompt in the corresponding template in a fresh chat. Link the chat reference when available. A named subagent inside the main chat does not complete a production chat gate. While waiting, the coordinator keeps artifacts available and advances only after the relevant report passes.
3. At step 6, QA reviews the artifacts with the checklist in the handoff and validates all criterion-to-task links. Before step 8 changes code, the coordinator records the base for the first Converge diff. At step 9, the reviewer follows the rules below.
4. Return business ambiguity to 2, technical decisions to 3, task gaps to 5, test gaps to 7, and implementation gaps to 8. Repeat affected inputs and gates in stage order. Request a fresh Converge round after fixes only if a review round remains available.

## Codebase discovery with Graphify

In Plan (3) and Analyze (4), use the [Graphify integration](../docs/context/technical/README.md#graphify) when a current local graph is available. Query for the relevant entry points, callers, dependencies, and tests. Verify and record the source paths that affect the feature so Tasks (5) and Implement (8) can reuse them. Refresh the graph after relevant changes for later work. Converge still reviews only the selected diff and uses independently verified evidence.

## Converge review rules

- **Three rounds per feature.** The initial review is round 1. The coordinator records the round number and archives each completed report as `converge-round-<n>.md` before replacing `converge-report.md`. A new chat or returning to an earlier step preserves the count. A failed third round remains `FAIL`, marked `review limit reached`. Escalate unresolved blocking IDs to the user for a decision. Closure requires a `PASS`.
- **Round 1 uses `/review` → `Review uncommitted changes`.** Run it in the feature checkout with the submitted feature changes still uncommitted. Verify that the staged, unstaged, and untracked changes contain only the intended review scope. Save the base SHA and a fingerprinted snapshot of the reviewed diff.
- **Rounds 2 and 3 use `/review` → `Review a commit`.** Wait for the fix to be committed and select the exact fix SHA from the handoff. Review that commit's diff against its parent. Keep the fix commit focused on the new changes addressing the previous review. Never commit exposed sensitive data to create a baseline. If the current client lacks the preset, use the interactive Codex CLI in the same Git checkout. If the Git base, review scope, or fix commit is unavailable, pause and tell the user what is missing.
- **Review is read-only.** The reviewer reports bugs and evidence in every round, without changing source, tests, or Git history. The coordinator handles fixes separately after the report. Verify `CheckTests` and the configured test results for the selected target, carry forward still-valid evidence, and recheck affected criteria. Use unchanged code only to understand the diff or verify the status of a prior finding.
- **Group new bugs by type.** Use groups such as Security, Correctness, Regression, Test Coverage, and Performance as applicable. Give each finding a stable ID, severity, diff location, and return step. Consult prior reports and do not repeat a known bug in the new findings, even if it remains open. Track prior findings by ID and status only, including verified fixes, reopened items, and unresolved blocking IDs.
- **Security red flags block.** Flag security defects such as exposure of user data, tokens, or credentials as `RED FLAG` under Security. Redact the values in evidence. Route them for mandatory correction and verify the fix before `PASS`. An unresolved red flag keeps the status `FAIL`, including at the three-round limit.

## Test lock

Set the test command and configure stable test roots or files, fixtures, runner configuration, and helpers with `testPaths`. Include new test files under these roots. Keep generated test output outside the locked roots. QA checks scope and command against the suite, reviews the recorded test outcomes, and approves the candidate before the coordinator records it with `LockTests`. The lock links its evidence and approved documents to the version of the test scope and command. Run `CheckTests` when starting and ending Implement and in Converge. If any locked test inputs must change, return to Test, document the reason and fresh evidence, and record a new QA approval. The script archives the old lock on replacement. The coordinator is the sole writer of approval records and locks for a feature and avoids mutating gate inputs while review is pending.

[Vietnamese reference](WORKFLOW.vi.md)
