---
name: spec-driven-workflow-mixed
description: Use when the user explicitly chooses the mixed Claude Code, Codex, and Cursor profile for a spec-driven feature or gate handoff.
---

# Mixed spec-driven workflow

At the project root, read `AGENTS.md`, `workflow/WORKFLOW.en.md`, `workflow/SKILLS.md`, and the relevant entries in `MAP.md`.

- **Coordinator** applies mixed client assignment from `workflow/PROFILES.md` and records the requested and assigned clients, role, and reason for any fallback.
- **Handoff receiver** verifies the inputs, performs the assigned role in the context provided, and returns the required evidence or blocker to the coordinator. Only the coordinator resolves routing or reassigns the same gate.

Use the selected mode for language, approval, evidence and independent review requirements.

For new application changes, use the routing policy linked from `workflow/WORKFLOW.en.md`, then load the selected mode and its skill bindings. Resume from verified evidence. For existing Checklist or Converge handoffs, preserve mode and profile and apply the original gate directly. Hard requires separate fresh project chats for those gates.
