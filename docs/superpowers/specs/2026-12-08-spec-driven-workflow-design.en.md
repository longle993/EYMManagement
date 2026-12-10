# Portable spec-driven workflow

Design for approval · 8 December 2026 · [Vietnamese version](2026-12-08-spec-driven-workflow-design.vi.md)

## Purpose and approach

Use EYMManagement as the first project to adopt a nine-step workflow that can move to another repository. Keep the workflow, role contracts, and templates reusable. Each project supplies its own domain context, technical decisions, test commands, and skills.

The user selected **A, a repository kit with automated checks**. Markdown and recorded handoffs carry the state. A small PowerShell 7 checker verifies document and test versions. The alternative, **B, a dedicated workflow CLI**, would centralize transitions and session creation. It would add a runtime and client-specific integration to the reusable kit.

The kit covers the workflow and a rehearsal. Project-specific skill content will be registered when the user supplies it. The current workspace has no application, test suite, or Git repository. The initial kit works without Git and can record a commit reference when Git is available.

## Repository layout

| Path | Purpose |
|---|---|
| `AGENTS.md` | Workflow entry point, mandatory reading and approval rules, role delegation, and session boundaries |
| `MAP.md` | Index of workflow, skills, project context, and feature records |
| `workflow/` | Reusable stage and role instructions, Markdown templates, handoff format, and validation script |
| `.agents/skills/<skill>/` | One discoverable English `SKILL.md` per skill. Keep the Vietnamese version in `references/vi.md` and classify each skill as business or technical in the project skill index. |
| `.codex/agents/*.toml` | Codex role definitions for specification, Tech Lead, QA, implementation, and independent review. The workflow coordinator can assign routine Analyze and Tasks work directly. |
| `docs/context/business/` and `docs/context/technical/` | Project-specific business rules and terminology, and architecture, commands, and technical constraints, respectively |
| `docs/features/<id>/` | Feature specs, plan, tasks, approvals, test lock, handoffs, and verification evidence |

The feature folder contains `spec.business.en.md`, `spec.technical.en.md`, and `plan.en.md`, each with a paired `.vi.md`. The business spec defines outcomes, rules, and acceptance criteria. The technical spec defines externally observable contracts and technical constraints. The plan describes the implementation. Existing placeholder agent names inform the new role files. The reusable kit uses relative paths and avoids machine-specific skill paths.

## Language and approvals

Per the user's follow-up, agents read only English project documents and skill instructions during workflow execution. When the user is the approver, show only the English document and request explicit confirmation. At a minimum, the user confirms the business spec after Clarify. Route substantive business changes and decisions reserved for the user back for confirmation.

The Tech Lead explicitly approves the English technical spec and plan at the end of Plan. Analyze and later stages use those approved versions. When one of these documents changes, return to Plan for Tech Lead approval. Changes to business scope first go back to Clarify for user approval. QA owns the Checklist decision and test lock.

The coordinator records the approval message or agent report reference, approver, English document paths, and SHA-256 fingerprints. The checker verifies that the expected approval records match the current documents. Actual reading and consent come from the user interaction. QA reviews English inputs only. Vietnamese Markdown reference copies retain stable criterion IDs and link to the English source. Publish an optional static Vietnamese HTML overview from the Vietnamese content, including links back to the paired documents. Keep the HTML disposable and local to the project.

## Nine steps

| Step | Actor and session | Output or decision |
|---|---|---|
| 1. Specify | Specification agent with the user, main chat | Draft business behavior, scope, and acceptance criteria with stable IDs such as `AC-01`. |
| 2. Clarify | Specification agent with the user, main chat | Resolve material ambiguities. Record the user's explicit approval of the English business spec. |
| 3. Plan | Coordinator and Tech Lead agent, main chat | Produce technical spec and plan within the approved business scope. Tech Lead validates feasibility and approves both English documents. Ask the user when a decision changes scope or belongs to them. |
| 4. Analyze | AI, main chat | Compare business spec, technical spec, and plan. Send material gaps to Clarify or Plan. |
| 5. Tasks | AI, main chat | Create ordered tasks with dependencies and criterion IDs. |
| 6. Checklist | QA agent in a fresh chat | Review completeness, clarity, consistency, and task coverage. QA records findings, criterion IDs, and the stage to revisit for each blocking item. Return to this gate after corrections. |
| 7. Test | Test-writing agent and QA agent, main chat | Write executable tests mapped to criteria, record the expected failure for new behavior, and have QA approve the test lock. Existing correct behavior can have passing regression tests with an explanation. |
| 8. Implement | Implementation agent, main chat | Implement against the approved documents and locked tests. Run the tests and verify the lock before and after implementation. |
| 9. Converge | Independent reviewer in a second fresh chat | Compare each criterion to implementation and test evidence. Re-run verification and route gaps to their owning stage. Close the feature after fixing gaps and re-running convergence on the resulting implementation. |

## Chat handoffs and test lock

- The main chat writes a handoff for Checklist after Tasks and one for Converge after Implement. Each includes the feature ID, stage, artifact paths and fingerprints, criterion IDs, instructions for the role, and the expected results file. The Converge handoff also identifies the implementation under review and includes test evidence and the QA lock. Each fresh chat focuses on the handoff and project files. Keep implementation reasoning out of the reviewer handoff where it adds no evidence.
- A session boundary means a fresh chat, distinct from the main chat and from the other gate. A coordinator with a supported project-chat action can open it. In other clients, the handoff includes a ready-to-use prompt for starting a new project chat. Reviewer and QA reports return via files, with the chat reference recorded when available. If an input changes, re-run the affected gate on the new version.
- Before implementation, QA approves a manifest covering the configured test paths, shared fixtures, test configuration, and the project test command. The checker verifies file membership and contents, detecting additions, removals, and edits within that scope. The implementation agent uses the approved manifest as its baseline. A mismatch returns to step 7. Record the reason, have QA re-review the affected tests and red evidence, and record a new lock before resuming. Where Git is available, a commit reference can strengthen traceability. The local checker detects drift against the saved baseline and depends on role rules and recorded QA approval for replacing that baseline.
- Converge uses the Git-backed [review rules](../../../workflow/WORKFLOW.en.md#converge-review-rules). Use `/review` on uncommitted changes in round 1 and on the exact fix commit in rounds 2 and 3. The reviewer reports findings and evidence without applying fixes. A failed third round goes to the user and stops the loop. Route missing code to Implement, test gaps to Test with QA, and business ambiguities to Clarify. The verifier and templates remain available before Git is initialized.

## Delivery and acceptance

- Set up the role definitions, project context templates, bilingual skill, spec, and plan templates, a business/technical skill index, two handoff templates, the checker, and a Vietnamese HTML overview. Include copying instructions for the reusable files and the project-specific values to update. Register the user's supplied skills when available.
- Verify that missing approval and stale English approval are detected. Verify that added, removed, and edited locked test files are detected, and that a QA-approved new manifest passes. Validate the Codex agent configuration and demonstrate both handoffs with a disposable example. Run the rehearsal in temporary storage so EYMManagement can adopt the kit before application code exists.
- The builder chooses the script and record filenames, the static HTML styling, and a minimal sample feature for the rehearsal. Keep the first version free of a database, hosted service, and CI dependency.
