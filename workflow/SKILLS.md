# Project skill registry

Agents read only the English `SKILL.md` and English support files before using a skill. Where a Vietnamese reference copy is available, keep its entry point at `references/vi.md` inside the skill directory and link to it from `SKILL.md` for people. Use a separate discoverable directory under `.agents/skills/` for each skill. Register user-supplied skills here after reviewing their scope.

## Workflow

| Skill | Use | Versions |
|---|---|---|
| `spec-driven-workflow` | Coordinate all nine stages or process a fresh-chat handoff | [EN](../.agents/skills/spec-driven-workflow/SKILL.md) · [VI](../.agents/skills/spec-driven-workflow/references/vi.md) |
| Superpowers | Workflow guidance for planning, testing, implementation, debugging, and review under the project stage rules | [EN entry point](../.agents/skills/using-superpowers/SKILL.md) |
| `grill-me` and `grilling` | Stress-test a plan or resolve open decisions during Specify (1) and Clarify (2) | [EN command](../.agents/skills/grill-me/SKILL.md) · [EN interview guide](../.agents/skills/grilling/SKILL.md) |

The project includes the 14 English skills from Superpowers 5.0.7 under `.agents/skills/`. Resolve `superpowers:<skill-id>` references to the corresponding project skill by ID. Use [brainstorming](../.agents/skills/brainstorming/SKILL.md) for Specify and Clarify, [writing-plans](../.agents/skills/writing-plans/SKILL.md) for Plan, [test-driven-development](../.agents/skills/test-driven-development/SKILL.md) for Test and Implement, and [verification-before-completion](../.agents/skills/verification-before-completion/SKILL.md) for Converge. Follow the project's stage ownership and chat boundaries. The [MIT license](../.agents/skills/SUPERPOWERS-LICENSE) accompanies the skill set.

If Codex does not expose a skill invocation tool, open the project-local English `SKILL.md` directly and use the [Codex tool mapping](../.agents/skills/using-superpowers/references/codex-tools.md).

## Business skills

Add the skill ID, its applicable domain or rule, the stage that invokes it, and links to EN and VI. Use the [business skill template](templates/skills/business/SKILL.md).

## Technical skills

| Skill | Use | Versions |
|---|---|---|
| `ponytail` | Keep coding changes and implementation reviews focused on the smallest complete solution | [EN](../.agents/skills/ponytail/SKILL.md) |
| `csharp-api-template` | Plan, implement, or review ASP.NET Core Minimal APIs using Clean Architecture, EF Core, MediatR, FluentValidation, JWT, or Identity permissions | [EN](../.agents/skills/csharp-api-template/SKILL.md) · [VI](../.agents/skills/csharp-api-template/references/vi.md) |

- **`graphify`** — Optional external skill for architecture and dependency discovery in Plan (3) and Analyze (4). Use the [Graphify setup and scope](../docs/context/technical/README.md#graphify).

Add the skill ID, its applicable stack or task, the stage that invokes it, and links to EN and VI. Use the [technical skill template](templates/skills/technical/SKILL.md).

[Vietnamese reference](SKILLS.vi.md)
