# Project skill registry

Use the Pstack binding for the selected [runtime profile](PROFILES.md). Resolve skills through the runtime or the [project-local fallback](PROFILES.md#project-local-pstack). Add project-specific domain skills using the [business](templates/skills/business/SKILL.md) or [technical](templates/skills/technical/SKILL.md) template.

## Hard bindings

| Stage | Skill binding |
|---|---|
| 1. Specify & Clarify | `pstack:principle-foundational-thinking` |
| 2. Plan | `pstack:architect` |
| 3. Analyze | `pstack:blast-radius` with optional [Graphify](../docs/context/technical/README.md#graphify). Inspect source directly if the graph is unavailable. |
| 4. Tasks | `pstack:principle-sequence-verifiable-units` |
| 5. Checklist | `pstack:principle-test-behavior-not-implementation` within the independent [QA gate](modes/HARD.en.md#handoffs-and-rework) |
| 6. Test | `pstack:tdd` and QA approval of the test lock |
| 7. Implement | `pstack:poteto-mode` |
| 8. Converge | `pstack:blast-radius` and `pstack:principle-prove-it-works`. Follow the [Hard review requirements](modes/HARD.en.md#stages). |
| 9. Afterwards | `pstack:poteto-mode` for authorized Git publication and worktree cleanup. |

Use the [workflow contract](WORKFLOW.en.md) to determine stage outputs and gate ownership. The [profile contract](PROFILES.md) explains how to resolve skill IDs and handle unavailable dependencies in each runtime.

## Fast and Standard bindings

| Mode | Stage | Pstack binding |
|---|---|---|
| Fast | Inspect | `pstack:blast-radius` |
| Fast | Implement | `pstack:poteto-mode` |
| Fast | Verify | `pstack:principle-prove-it-works` |
| Standard | Specify | `pstack:principle-foundational-thinking` |
| Standard | Plan | `pstack:architect` and `pstack:principle-sequence-verifiable-units` |
| Standard | Build | `pstack:tdd` and `pstack:poteto-mode` |
| Standard | Verify | `pstack:principle-prove-it-works` |

Use `pstack:blast-radius` when independent review applies and `pstack:principle-fix-root-causes` for failure diagnosis. Graphify supports scoped discovery.

The selected mode controls artifacts, approvals, stage transitions, ownership, and handoffs. Method skills supply techniques within those boundaries. Use one plan and one set of acceptance criteria for the feature.

## Shared methods

- Use `pstack:principle-sequence-verifiable-units` to execute approved plans and verify each unit before moving on. Use `pstack:swarm` when the active profile permits independent work in parallel. Give concurrent writers separate Git worktrees.
- Use `pstack:principle-prove-it-works` to reproduce review findings before deciding whether a fix is needed. Report the fix and its verification to the same review gate when context reuse is permitted.
- Use `pstack:technical-writing` for project skill documentation. For app verification skills, use `pstack:create-verification-skill` or `pstack:maintain-verification-skill` as applicable.

## Frontend bindings

Use these task skills alongside the active mode and stage. The shared project entries under `.agents/skills/` are the reference for Codex, Claude Code and Cursor. When a client does not discover a shared entry, load its English file directly.

| Task | Skills |
|---|---|
| Design a screen or interaction | [UI UX Pro Max](../.agents/skills/ui-ux-pro-max/SKILL.md) and [Frontend design system](../.agents/skills/frontend-design-system/SKILL.md) |
| Plan architecture or add a feature | [Frontend architecture](../.agents/skills/frontend-architecture/SKILL.md) and [Frontend feature](../.agents/skills/frontend-feature/SKILL.md) |
| Create or change a shared component | [Frontend component](../.agents/skills/frontend-component/SKILL.md) |
| Design or implement a form | [Frontend form](../.agents/skills/frontend-form/SKILL.md) |
| Design or implement a data table | [Frontend data table](../.agents/skills/frontend-data-table/SKILL.md) |
| Export OpenAPI or integrate an endpoint | [Frontend API](../.agents/skills/frontend-api/SKILL.md) |
| Review frontend behavior and code | [Frontend review](../.agents/skills/frontend-review/SKILL.md) |
