# Workflow profiles

All profiles use [WORKFLOW.en.md](WORKFLOW.en.md) for stages, ownership, approvals, and evidence and [SKILLS.md](SKILLS.md) for stage skills. Select the profile at the start of a feature. Include its ID in handoffs and keep using it when resuming or crossing clients. Use the receiving client's default only for a new feature without an explicit selection.

Only the coordinator resolves assignments and initiates or reassigns a gate. The handoff receiver verifies the inputs, performs the assigned role locally, and returns the required evidence or blocker to the coordinator. This applies when a receiver loads the same profile skill in an isolated gate context.

## Install and select

Open the project root in the client. When copying the kit to another repository, retain the root instructions, `workflow/`, and the relevant hidden directories at the destination root. Merge the root instructions into any existing `AGENTS.md` and `CLAUDE.md`. The project skills refer to the checked-in workflow and project context, so copy the required context and configure the destination before running a feature. See the [setup guide](README.md).

| Profile | Project files | Select in chat |
|---|---|---|
| Codex / generic | `.agents/skills/spec-driven-workflow/` and, for Codex named roles, `.codex/agents/` | In Codex, use `$spec-driven-workflow`. In a compatible client, select the skill by name or ask the agent to read its project `SKILL.md`. |
| Claude Code | `CLAUDE.md`, `.claude/skills/spec-driven-workflow-claude/`, and `.claude/agents/` | In Claude Code, use `/spec-driven-workflow-claude`. |
| Mixed | `.agents/skills/spec-driven-workflow-mixed/`, the Claude adapter at `.claude/skills/spec-driven-workflow-mixed/`, and the enabled clients' role directories | Use `$spec-driven-workflow-mixed` in Codex or `/spec-driven-workflow-mixed` in Claude Code. In Cursor select `spec-driven-workflow-mixed` from the skills menu or ask Agent to read its `.agents/skills/` entry. Cursor discovers the shared entry there. |

If a client's skill picker has not refreshed, open a new chat in the project or name the skill and its `SKILL.md` path explicitly. The default is the native profile in Claude Code and Codex / generic in Codex. Mixed routing activates only on an explicit selection.

Discovery references are available in the [Codex skill docs](https://learn.chatgpt.com/docs/build-skills), [Claude Code skill docs](https://code.claude.com/docs/en/skills), and [Cursor skill docs](https://cursor.com/docs/context/skills).

## Codex and Claude Code

Run the workflow in the selected client. Both profiles use the same five named role slots. Another client can use the role instructions through a handoff when named agents are unavailable.

| Role | Work |
|---|---|
| `specification` | Specify & Clarify with the user |
| `tech-lead` | Plan, Analyze, and Tasks. A Tech Lead context independent of the author gives final Plan approval for the exact English artifacts. |
| `qa-test-engineer` | Checklist and independent review of test baseline candidates |
| `senior-dev` | Test authoring, Implement, fixes, and implementation verification |
| `reviewer` | Independent Converge review |

The coordinator handles authorized Afterwards work unless it has been delegated. The selected mode determines which gates apply. Use the [session and independence rules](WORKFLOW.en.md#reuse-named-agents-and-sessions) for assignments and handoffs.

For manual selection, use the active profile's role model where available. Use High for technical planning and analysis. Medium suits specification drafting, routine QA, development, evidence recording and standard review where the role and stage permit it. Use High for complex or high-risk assessments and apply the review skill required by the registry. Preserve all configured settings and mandatory reasoning floors. Use the Pstack review bindings from the registry within the assigned review context.

Codex pins `gpt-6.2-sol` with High for `tech-lead` and Medium for the other named roles. Select GPT-6.2 Sol High for direct planning and GPT-6.2 Sol Medium for routine direct authoring, implementation, fixes and evidence recording. Claude Code uses Opus for specification, Opus High for the Tech Lead and Reviewer, and Sonnet High for QA and development. If the client cannot apply a profile default, record the actual model and effective effort. See [Codex subagent configuration](https://learn.chatgpt.com/docs/agent-configuration/subagents) and [Claude Code subagent configuration](https://code.claude.com/docs/en/sub-agents).

### Runtime identity and resume

The role files in `.codex/agents/` and `.claude/agents/` define what a named agent does and its model settings. The client creates a runtime agent instance or project chat and issues its reference. When supported, send follow-up work to that agent ID or reopen that chat by its actual reference. Selecting the role name again can create another instance. Record the actual context reference with the stage evidence or handoff. Carry the saved mode and profile across clients, and use a new context with the saved handoff when the original session cannot be resumed.

Use the client's project-chat action for an isolated Hard gate if it is available. Otherwise give the operator the frozen handoff as a copyable prompt and keep the gate BLOCKED until an eligible chat returns a report. The PowerShell verifier checks recorded evidence and context references. The coordinator verifies their provenance in the client.

## Mixed routing

| Stage or responsibility | Preferred assignment |
|---|---|
| Specify & Clarify, Plan, Analyze, Tasks | Claude Code Architect & Analyst, using `specification` for business scope and `tech-lead` for technical work |
| Checklist, test baseline review | Independent `qa-test-engineer`, selected by the fallback order |
| Test authoring, Implement, fixes, implementation quality checks | Codex Senior Developer, using `senior-dev` |
| IDE integration and debugging during Implement | Cursor Integration Engineer, using `integration-engineer`. Evidence and fixes go back to the owning stage. |
| Converge | Independent `reviewer`, selected by the fallback order |
| Afterwards | Cursor Integration Engineer, using `integration-engineer` |

The coordinator resolves each assignment in this order.

1. Honor an explicit feature or stage override when the named client or agent can do the assigned work, access the required checkout and evidence, and satisfy the role's independence requirements. Optional agents can join by name with an assigned role, such as “Use Gemini CLI for Analyze and Cursor for Afterwards.” An override changes the assignment. Follow the canonical approval rules.
2. Try the preferred mixed assignment if there is one.
3. Try Claude Code, then Codex, then Cursor, skipping candidates already tried and those that lack the required capabilities, access, or context isolation. Use the role instructions from the named role or its counterpart when passing work to a different client.

Keep authoring, fixes, and independent gate work in separate contexts. Record the author or fixing context identity and the QA or reviewer context identity. A fallback can reuse a client if an eligible independent context under the selected mode receives the frozen handoff and had no role in producing or fixing the reviewed inputs. Renaming a role in an existing context keeps its authorship. If no eligible independent context is available, leave the gate pending and report the missing review capability.

Use the client's delegation capability or an available, approved API or CLI integration. If the assigned client is usable through a manual handoff, give the operator a copyable prompt and continue when the result is available. Include the feature and stage, selected profile and role, English input paths and fingerprints, Git revision or local snapshot comparison required by the workflow, and expected evidence and output paths. Record the requested and actual client, role, and reason for fallback. Confirm the returned artifact against its inputs before advancing.

## Resolve required stage skills

Find the required skill in the [stage registry](SKILLS.md), then match its ID to the active client's installed skill or plugin namespace. Select a listed alternative where the registry names one. For a Pstack binding, use the matching installed capability under the name the client exposes. Use the [project-local Pstack copy](#project-local-pstack) when the runtime cannot expose the plugin. A receiver reports a missing required skill to the coordinator, who can reassign the work in the mixed profile to an eligible client with that skill. If no eligible client has it, keep the stage pending. Use an equivalent capability only when the user explicitly authorizes it, and record the substitution and how its evidence satisfies the stage contract. Graphify is optional for Analyze. Inspect the source directly if a current graph is unavailable.

### Install Pstack

| Client | Installation |
|---|---|
| Claude Code | In Claude Code, run `/plugin marketplace add cursor/plugins`, then `/plugin install pstack@cursor-plugins`. Use the `pstack:` command namespace. [Upstream setup](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/01-setup.md) |
| Cursor | In Cursor, use `/add-plugin pstack` or install P-Stack from the plugin marketplace. [Upstream setup](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/01-setup.md) |
| Codex | The community port documents `codex plugin marketplace add theomilll/pstack-codex` followed by `codex plugin add pstack@pstack-codex` in the terminal. Use the skills exposed by that port. [Community port setup](https://github.com/theomilll/pstack-codex#installation) |

#### Project-local Pstack

From the repository root, create a local skill source for a runtime without the plugin or to use the pinned version. These commands use the ignored `.artifacts/` directory.

```powershell
git clone --no-checkout https://github.com/theomilll/pstack-codex.git .artifacts/pstack-codex
git -C .artifacts/pstack-codex checkout --detach 270c71fa27e0f5128a073424e3e6fe3042606555
```

Resolve `pstack:<skill>` to `.artifacts/pstack-codex/plugins/pstack/skills/<skill>/SKILL.md` and follow relative links from that checkout. Use this copy as a source of skill instructions. The runtime profile and the current stage still control authority, handoffs, and evidence.
