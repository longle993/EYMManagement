# Hard workflow

Start with the smallest feature that has an observable outcome. Coordinate the work from one chat and save stage outputs under `docs/features/<feature-id>/`. Use the ticket ID when available and preserve its case, for example `CIR-12345`. Otherwise use a slug. IDs start with an ASCII letter or digit and may continue with ASCII letters, digits, or hyphens.

Use the workflow wrapper for the active [runtime profile](../PROFILES.md). The [skill registry](../SKILLS.md) maps each stage to an existing skill. Use a Git revision or protected file snapshots for Converge. Git is required when publishing.

## Stages

| Stage | Owner and skills | Exit evidence |
|---|---|---|
| 1. Specify & Clarify | `specification` and user with `pstack:principle-foundational-thinking` | Capture actors, scope, business rules, examples, and numbered criteria in the English business spec. Resolve material ambiguity and obtain explicit approval of that version with `RecordBusiness`. |
| 2. Plan | Coordinator and `tech-lead` with `pstack:architect` | English `spec.technical.en.md` and `plan.en.md` traceable to the approved business spec. Obtain explicit approval of that exact pair from a Tech Lead who did not author it. |
| 3. Analyze | Coordinator with `pstack:blast-radius` | `analysis.md` traces acceptance criteria through specs and plan to entry points, callers, dependencies, data, and tests. Verify consequential paths in the source. Use Graphify when a current graph is available and inspect source directly when it is unavailable. |
| 4. Tasks | Coordinator with `pstack:principle-sequence-verifiable-units` | `tasks.md` lists verifiable units with dependencies, authorized paths, criterion IDs, and verification. Roughly 400 changed lines per PR is a planning guide. Size the unit to preserve coherence and reviewability. |
| 5. Checklist | Independent `qa-test-engineer` with `pstack:principle-test-behavior-not-implementation` | A passing `checklist-report.md` verifies scope, inputs, coverage, and test intent in the first fresh project chat. Tests protect meaningful behavior, state changes, or failure paths. |
| 6. Test | Test-writing agent and `qa-test-engineer` with `pstack:tdd` | Review executable tests, criterion mapping, exact command, and expected failures for new behavior. Document already-correct behavior that passes. Record the approved QA lock with `LockTests`. |
| 7. Implement | `senior-dev` with `pstack:poteto-mode` | Implement the approved units, run `CheckTestLock` before and after, execute the locked command, and record tested state, command, exit code, output, and paths in `implementation-evidence.md`. |
| 8. Converge | Independent `reviewer` with `pstack:blast-radius` and `pstack:principle-prove-it-works` | `converge-report.md` identifies the exact reviewed diff and tested state in the second fresh project chat, rechecks criteria, and records verified fixes. For `VMM-` and `SEC-` tickets, migrations, and public API changes, additionally trace trust boundaries, compatibility, and failure paths. Verify the highest-risk assumptions with executable evidence. |
| 9. Afterwards | Coordinator with `pstack:poteto-mode` | Report the verified result and carry out authorized publication and cleanup. |

## Stage skill boundaries

The workflow scopes every invoked skill to its current stage and exit evidence. A skill's default sequence ends at the next workflow gate. Use the active profile's model and effort for skill-dispatched participants where the client supports selection.

- Plan uses `pstack:architect` for the technical spec and plan. Stop after producing design artifacts and obtaining independent Tech Lead approval. Scaffolding, production code, and commits are outside Plan.
- Tasks uses `pstack:principle-sequence-verifiable-units` to order and describe work. Task descriptions and verification plans are the deliverables at this stage.
- Test uses `pstack:tdd` to write executable tests and capture expected red evidence or the actual evidence available for an already-correct behavior. Stop before production fixes and wait for independent QA approval of the test lock.
- Implement uses `pstack:poteto-mode` within the approved scope and QA lock. Stop when implementation evidence is ready for independent Converge. Publication and cleanup belong to Afterwards.
- The author or fixing context cannot approve its own Plan, test baseline, Checklist, or Converge result. Keep the relevant approver or reviewer context independent.

## Approval and language

Use English specs, plans, decisions, handoffs, and reports. Present the exact English business spec and its digest for the user's approval. `workflow.project.json` sets `businessApprovalLanguage` to `en`. The Vietnamese quick start and overview are references for people.

Run the corresponding `Preview` for the candidate and attach its digest to the request. Use a real reference to the user response, Tech Lead decision, or QA decision after explicit approval of the candidate. Pending approval blocks dependent work. SHA-256 binds records to content. The coordinator verifies who approved the candidate using the conversation or trusted approval system and records the exact reference. Write feature tests and production code only after the business and plan approvals and a passing Checklist. Before implementation, verify the current approvals and the QA lock.

## Handoffs and rework

1. Use the [Checklist handoff](../templates/handoff-checklist.md) and [Converge handoff](../templates/handoff-converge.md). Send a concise frozen handoff containing all template-required inputs, scope, and evidence. Reference the exact reviewed artifacts by project-relative path and SHA-256. Keep the inputs stable during review.
2. Start Checklist and Converge in distinct fresh project chats, each initialized only with its frozen handoff. Follow the [session and independence rules](../WORKFLOW.en.md#reuse-named-agents-and-sessions) when resuming or repeating either gate. When a fresh project chat is unavailable, provide the handoff and report BLOCKED. The participant verifies the inputs and writes the report into the checkout. Record the actual gate chat and author or fixing context so the coordinator can check their independence.
3. Resolve business questions at stage 1, technical questions at stage 2, analysis gaps at stage 3, task gaps at stage 4, test gaps at stage 6, and implementation defects at stage 7. Rerun the affected gates in order. Refresh any handoff whose inputs have changed.

## Test lock

Configure the exact `testCommand` and stable `testPaths` for tests, fixtures, helpers, and runner configuration. Use the [setup guide](../README.md#checks-and-audit-records) to configure exclusions for generated output. QA checks that the selected scope and command cover the suite, reviews the evidence, and approves the candidate before the coordinator runs `LockTests`. Only QA approves a replacement. Return to stage 6 to change locked inputs and use a fresh decision, updated evidence, and a reason. The verifier archives the previous lock.

`CheckTestLock` validates the fingerprinted inputs. Execute the locked test command separately and capture the actual exit code and relevant output. Log which source state was tested before and after the run. Capture a failure and its expected cause for red evidence. Green evidence requires a successful test run for that same reviewed state.

## Converge review rules

### Capture the baseline before stage 6

By the end of Tasks, list the authorized paths across tests, production source, and configuration in the [workflow scope block](../README.md#check-state-and-closure). Capture their original file state before writing tests or changing production code. Record project-relative paths, SHA-256 for existing files, and explicit absence for planned additions. Track deletions as present before and absent after. Record both paths for each rename. If scope expands, return to Tasks and capture the original state of each newly approved path before editing it. For a feature already in progress, recover missing originals from a trusted source such as an existing revision or a verified backup. Hold review of any affected scope whose original state cannot be recovered.

Keep the handoff, manifests, verification evidence, and review reports under the feature directory. List those workflow artifacts separately from the feature paths. Exclude unrelated work from the review. If a feature path also holds unrelated changes, use a trustworthy baseline that preserves those changes or isolate the work safely under the host and repository worktree conventions.

### Review in a Git project

1. Identify the pre-change Git revision or independently fingerprinted file state from the checkout. Compare it with the exact tested result using the explicit feature path list. Include authorized untracked additions and verify each resulting file hash, including files with working-tree changes. Keep the initial path diff and the Git identifiers available to the reviewer. Before editing a reviewed state, preserve a reconstructable copy of its authorized paths. Use trusted, already available Git objects when they contain that exact state. For uncommitted or untracked content, capture a protected before-state snapshot with the corresponding manifest. Keep this state available even if the reportable diff is redacted.
2. After each correction, compare the new tested result with the immediately preceding reviewed state over the affected paths. Identify the reconstructable before and after states and their hashes in the handoff. Use commits only when they already contain the reviewed state. Local snapshots support review through Converge without making a commit.

### Review in a project without Git

1. At baseline capture, copy the authorized existing files into a protected before-state snapshot. Preserve project-relative paths and record SHA-256 and existence for each feature path. Additions get explicit absence entries. After testing, capture the exact tested files and matching manifest as the after-state snapshot.
2. Have the independent reviewer verify both manifests and the actual test evidence against the after-state hashes. Compare the snapshots file by file with an editor's compare view or a native file-comparison tool. Check content and existence for additions, deletions, and renames. Inspect surrounding source as needed. If the selected review skill expects a Git target, apply its review criteria using the snapshots and file tools and record that method in the report.
3. After a fix, use the immediately preceding reviewed snapshot as the before-state and the new exact tested snapshot as the after-state. Compare only the affected paths, carry forward finding IDs, and keep the complete resulting feature manifest for the verdict. Each side has its own reportable snapshot identity and file hashes.

### Handle sensitive review evidence

Check patches and evidence for secrets and identifying data before saving or sharing them. Removed lines in a fix diff may expose the original value. Keep reportable evidence redacted and identify the exact local before/after states by path and digest. Preserve sensitive originals only in an access-controlled local location if authorized and essential to independent verification. Keep sensitive originals out of shareable workflow artifacts and commits. Verify the removal or redaction before publication.

### Run the review and converge

- Check the approval and lock fingerprints and verify the exact review target. Run or independently verify the configured test command and actual result for that state. The reviewer writes findings and the verdict, leaving source, tests, and Git history to the coordinator. Read surrounding code for context and record newly introduced defects on the selected path diff.
- Group new findings by type, such as Security, Correctness, Regression, Test Coverage, and Performance. Include stable ID, severity, diff location, evidence, and stage to revisit. Carry prior findings by ID and status, including verified fixes, reopened issues, and unresolved blocking IDs. Archive each report as `converge-round-<n>.md` before updating `converge-report.md`.
- Mark exposure of user data, IDs or GUIDs, emails, tokens, credentials, query-string URLs, stack traces, or raw backend text in user-facing errors or logs as a Security `RED FLAG`. Redact sensitive values in every report, log excerpt, and shareable diff. A red flag blocks `PASS` until its correction is verified.
- In follow-up rounds, review only the new diff and recheck affected prior findings and criteria. Revalidate impacted quality gates and apply the mandatory approval, lock, test, and candidate integrity checks to the complete resulting state. Preserve the three-round limit and count on rework, escalation, and resume. Escalate an unresolved scope decision or dependency to the user. A feature closes only with `PASS` for the exact final state and all blocking findings resolved. Apply the [closure integrity check](../README.md#check-state-and-closure) to the completed current report and verify the provenance of its evidence.

## Afterwards

Apply the relevant `pstack:poteto-mode` guidance within the authorized publication and cleanup scope. Compare intended paths to the approved review state and inspect them for sensitive data before staging or pushing. Keep coordination files out of the source diff, preserve unrelated work, and remove only feature-owned temporary files or worktrees whose removal will preserve pending work.

[Vietnamese quick reference](../WORKFLOW.vi.md)
