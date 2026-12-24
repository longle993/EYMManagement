# Project skill registry

Use the stage binding for the selected [runtime profile](PROFILES.md) and load a skill through the active runtime when it is available. Resolve project-specific bindings against the installed skill registry. Add the applicable domain, stage, skill ID, and entry point for a project skill using the [business](templates/skills/business/SKILL.md) or [technical](templates/skills/technical/SKILL.md) template.

## Hard bindings

| Stage | Skill binding |
|---|---|
| 1. Specify & Clarify | `grilling` or `grill-me` |
| 2. Plan | `pstack:architect` |
| 3. Analyze | `pstack:blast-radius` with optional [Graphify](../docs/context/technical/README.md#graphify). Inspect source directly if the graph is unavailable. |
| 4. Tasks | `pstack:principle-sequence-verifiable-units` |
| 5. Checklist | Independent QA gate from the [workflow contract](modes/HARD.en.md#handoffs-and-rework) |
| 6. Test | `pstack:tdd` and QA approval of the test lock |
| 7. Implement | `pstack:poteto-mode` |
| 8. Converge | `code-review` at medium. Use `thermo-nuclear-review` for `VMM-` and `SEC-` tickets, migrations, and public API changes. |
| 9. Afterwards | `commit-push` for authorized Git publication. `clean` when cleanup is needed and authorized. |

Use the [workflow contract](WORKFLOW.en.md) to determine stage outputs and gate ownership. The [profile contract](PROFILES.md) explains how to resolve skill IDs and handle unavailable dependencies in each runtime.

## Fast and Standard bindings

Use applicable installed methods within the selected stage. For Fast, consider `ponytail` for Inspect and Implement and `verification-before-completion` for Verify. For Standard, use `brainstorming` or `grilling` for Specify, `writing-plans` for Plan, `test-driven-development` for Build, and `verification-before-completion` for Verify. Use `requesting-code-review` when independent review applies, `systematic-debugging` for failure diagnosis, and domain skills when relevant. Graphify supports scoped discovery.

The selected mode controls artifacts, approvals, stage transitions, ownership, and handoffs. Method skills supply techniques within those boundaries. Use one plan and one set of acceptance criteria for the feature.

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
