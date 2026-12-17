---
name: spec-driven-workflow-claude
description: Use when starting or resuming a spec-driven feature or reviewing a Checklist or Converge handoff in Claude Code.
---

# Spec-driven workflow for Claude Code

At the project root, read `AGENTS.md`, `workflow/WORKFLOW.en.md`, `workflow/SKILLS.md`, and the relevant entries in `MAP.md`. Use the Claude Code profile in `workflow/PROFILES.md` for new features and preserve the selected profile in an incoming handoff.

As a handoff receiver, verify the inputs, perform the assigned role, and return the evidence or blocker to the coordinator. Only the coordinator reassigns the gate.

Use the canonical stage contracts for the English business approval and technical evidence.

For new application changes, use the routing policy linked from `workflow/WORKFLOW.en.md`, then load the selected mode and its skill bindings. Resume from verified evidence. For existing Checklist or Converge handoffs, preserve mode and profile and apply the original gate directly. Hard requires separate fresh project chats for those gates.
