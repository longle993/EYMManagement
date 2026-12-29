# Spec-driven workflow implementation plan

> For agentic workers: use Superpowers `executing-plans` or `subagent-driven-development` and track the steps below.

**Goal** — Deliver the reusable repository kit and verify it with a disposable example.

**Architecture** — Project values live in context documents and `workflow.project.json`. Markdown and JSON files carry approval, handoff, and test evidence between chats. Codex uses a thin adapter via `AGENTS.md`, a project skill, and role TOML files.

**Stack** — Markdown, JSON, TOML, HTML, PowerShell 7. [Approved design](../specs/2026-12-08-spec-driven-workflow-design.en.md) · [Vietnamese plan](2026-12-08-spec-driven-workflow.vi.md)

## Constraints and review focus

Use relative paths and no Git, package, CI, or hosted service dependency. Verify document drift, missing approvals, test scope and command changes, and test additions, removals, or edits. Exercise the two fresh-context handoffs. Keep the project skill registry ready for user-supplied content.

## Tasks

- [x] **Verification tool and tests.** Implement `workflow/scripts/Verify-Workflow.ps1` with preview, record, and check actions. Each accepts `-ProjectRoot` and `-FeatureId`. Record actions take `-Reference` and the `-ReviewedDigest` from the relevant preview. Test locking also takes `-Evidence` and a `-Reason` when replacing a baseline. Feature IDs are folder slugs. Record deterministic path/SHA-256 sets and the configured command. Verify tests with `pwsh -NoProfile -File workflow/tests/Test-Workflow.ps1`, starting with the expected rejection for the missing entry point and finishing with all cases passing.
- [x] **Repository workflow and roles.** Populate `AGENTS.md`, `MAP.md`, `.agents/skills/spec-driven-workflow/`, `.codex/agents/*.toml`, `workflow/`, and `docs/context/`. Preserve role boundaries in the English guide. Create paired spec, plan, and skill templates, a skill registry, and two handoff templates. Validate Markdown links and role metadata.
- [x] **Portability, HTML and rehearsal.** Add `workflow/README.md` and a local HTML overview driven by `workflow/overview.vi.md`. Run the checker in a temporary project with no Git and demonstrate Checklist and Converge with independent inputs. Report whether the desktop actually opened project chats or fresh reviewer contexts were used for the rehearsal.

## Implementation notes

The user approved the design in the current chat. Execute inline in the starter workspace. Git-based checkpoints are unavailable in this directory.

## Verification results

The PowerShell suite verified 33 outcomes. Codex CLI discovered the project instructions, entry skill, and five named roles. The HTML rendered all nine steps with working local links.

The disposable `display-name` rehearsal used separate QA and reviewer agent contexts. Checklist returned a task-coverage gap to step 5, then passed against the corrected handoff. QA approved the failing test candidate, implementation passed the unchanged test, and Converge independently verified all 17 handoff fingerprints and the test results. Desktop project-chat creation was outside the rehearsal.
