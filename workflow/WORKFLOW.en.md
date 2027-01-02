# Adaptive spec-driven workflow

One coordinator uses the [routing policy](ROUTING.en.md), [skill registry](SKILLS.md) and the selected mode. A [runtime profile](PROFILES.md) assigns roles and clients independently of the mode.

| Mode | Contract |
|---|---|
| [Fast](modes/FAST.en.md) | Inspect, Implement, Verify |
| [Standard](modes/STANDARD.en.md) | Specify, Plan, Build, Verify |
| [Hard](modes/HARD.en.md) | Specify & Clarify, Plan, Analyze, Tasks, Checklist, Test, Implement, Converge, Afterwards |

## Token-saving rules

Apply these rules in every mode and runtime profile, including handoffs.

- Lead with the result. Skip introductions, restating the request, praise, closing recaps, and unsolicited suggestions. Refer to an earlier point with “như trên” instead of repeating it. When showing edits, show only changed lines as old → new. Use additions or deletions for lines with only one side.
- Read only files directly required for the current task. Ask before scanning directories or opening files for extra context. For long files, read only the relevant sections. Reuse material already read in this conversation. If a required check needs a fresh read, identify the exact section and ask first.
- Before writing or running tests, trace the impact of the feature or document change on existing behavior and dependencies. Write and run only affected tests. Reuse valid evidence for unaffected work. If a required command or active Test Lock covers more, pause and explain the conflict before running it. Preserve the lock and any pending gate until resolved.
- Use existing knowledge when it suffices. Search the web only when necessary.
- Work sequentially. Before spawning a subagent or running steps in parallel, explain why it is needed, estimate the work and expected token savings, and wait for explicit user approval. If a gate requires an independent participant, pause at that dependency until an authorized independent context is available.
- Before token-intensive work, warn the user and propose a lighter approach.
- When the conversation grows long or the topic changes, suggest a new chat and provide a paste-ready handoff of at most nine lines, or ask to open the chat for the user. When the user delegates the entire task, decide when to switch and carry forward the current state, decisions, and next step.

### Context limits

Start with the required entry points and the current task. Read only the relevant sections of project context, skill registries, and source files. Scope searches to the paths needed for the task. These defaults apply across runtime profiles and preserve every required approval, independent review, Test Lock, and verification gate.

| Mode | Default working context |
|---|---|
| Fast | Files to change and affected tests |
| Standard | Current spec and plan, affected files, direct dependencies, and relevant tests |
| Hard | Current stage artifacts, required inputs, and evidence relevant to that stage |

Exclude these paths from general searches. Access them only for the purposes below.

| Path | When to use it |
|---|---|
| `docs/features/` | The current feature, a direct dependency, or an affected gate |
| `.artifacts/` | Diagnose a failure, verify evidence, or load a required skill |
| `graphify-out/` | Run scoped dependency queries |
| `bin/`, `obj/`, `dist/` | Diagnose build or deployment failures |
| `node_modules/` | Investigate a specific dependency issue |
| `publish/` | Handle deployment work |
| `.git/` | Use Git commands to inspect repository state and history |

For a new feature, start with current source and relevant business and technical context. Consult an older spec only to resolve an unclear rule or technical contract. Skip unrelated Checklist and Converge reports, handoffs, and logs. To identify affected Test Locks, first match changed paths against lock metadata and protected paths across features, including shared test roots. Then inspect each affected lock and its required evidence.

Between stages, pass results, decisions, artifact paths, and remaining work. Link to required evidence and preserve mandatory handoff fields and fingerprints. Do not copy entire documents or chat transcripts. Reuse unchanged context. The nine-line limit applies to the chat summary, not the required handoff files.

Before expanding beyond the agreed scope, explain why, identify the additional material, estimate the token cost, propose a lighter alternative, and wait for explicit user approval. Keep any dependent gate pending until its requirements are met.

## Entry and resume

Start with [MAP.md](../MAP.md), the root instructions and the active wrapper. For new application work, read the routing policy and applicable profile instructions before selecting the mode. Then load the selected mode's shared rules and current stage, its required role instructions and skill bindings, and the relevant English context, templates, evidence and source. Use the indexes to locate inputs as needed. Open other modes, later stages, additional skills, templates, or historical records only when the current work or a mandatory check requires them.

An incoming Checklist or Converge handoff resumes the existing gate with its saved mode, profile, role, frozen inputs and evidence requirements. The receiver verifies the inputs, performs the role, and returns the required evidence or blocker. Only the coordinator reassigns the gate. Existing features without mode state resume as Hard. The coordinator verifies exit evidence before advancing.

### Reuse named agents and sessions

- Prefer the existing coordinator chat and live named agent for follow-up on the same feature when the checkout, profile, and assigned role still apply. Reuse the actual agent ID or chat reference through the client. For example, a `senior-dev` that authored Test can continue at Implement after independent QA approves the lock. The role name identifies the configuration and does not establish session identity.
- Confirm the checkout, saved stage, current revision or snapshot, and required input fingerprints. Use the new diff to identify changed sections and affected dependencies, following the token-saving rules above. Reuse verified context while its inputs still match. If the session or required context cannot be verified or resumed, initialize an eligible context from the saved English handoff or stage artifacts. Carry forward only approvals and evidence whose exact inputs and applicability still match. Run the required checks for the current candidate.
- Keep authors and fixers independent of the applicable Plan approval, QA test baseline approval, and review. A changed role name or model does not change authorship. Existing reviewer context can continue only within its authorized assignment and while it remains independent.
- Hard Checklist and Converge each start in their own fresh project chat with the frozen handoff, separate from the coordinator, authors, fixers, and each other. A named subagent in the coordinator chat cannot satisfy either gate. Resume an interrupted gate in its own chat only for the same verified handoff. Start the affected gate again with a fresh chat and updated handoff when its reviewed inputs change. Send the preceding report and review only the new diff on a follow-up Converge round. Record actual context references and return the outcome through files.

## Shared evidence

Use English inputs, decisions, approvals, handoffs, and review evidence. Present only the canonical English candidate and its digest when the user owns an approval. Use `PreviewBusiness` for the business candidate digest. Vietnamese documents are references for people. Keep approval and lock histories, respect existing independent review obligations, and record the exact command, inputs, and tested Git revision or SHA-256 file snapshot. Keep coordination artifacts and sensitive content out of reportable diffs.

Record PASS only when all mandatory gates for the current state passed. An executed check with a failing result is FAIL. Missing tools, approvals, or other required evidence block completion. Verify relevant approvals and locks before and after changing affected inputs. Preserve the existing test scope and use the actual test runner as well as the lock verifier.

## Feature state

Standard and Hard record `workflow.json` in the feature directory. Record `schemaVersion` 2, `featureId`, `mode`, `phase`, `status`, `routing` (`reason`, `scope`, `risks`, `hardTriggers`), `requiredGates`, and `escalationHistory`. Standard phases are `specify`, `plan`, `build`, and `verify`. Hard uses `specify` and `clarify` for stage 1, then `plan`, `analyze`, `tasks`, `checklist`, `test`, `implement`, and `converge`. The last recorded Hard phase is `converge`. Stage 9 handles authorized publication and cleanup after closure. Keep runtime profile and handoff context with the feature records. Verify artifacts and their fingerprints to establish actual completion, including all Hard exits and archived review rounds where applicable.

Example Standard state during Plan:

```json
{
  "schemaVersion": 2,
  "featureId": "SEARCH-42",
  "mode": "standard",
  "phase": "plan",
  "status": "in_progress",
  "routing": {
    "reason": "Non-breaking search endpoint using an existing contract",
    "scope": "Search endpoint and affected tests",
    "risks": ["Query performance"],
    "hardTriggers": []
  },
  "requiredGates": ["acceptance", "tests", "diff-review"],
  "escalationHistory": []
}
```

In an escalation entry, record `from`, `to`, `reason`, `returnPhase`, and an `affectedGates` array. Run `CheckMode` to check saved metadata. A phase is a resume pointer. It carries no authority to skip prerequisites.

## Closure evidence

Record exact commands, outputs, criterion coverage, diff checks and pending gates. At Standard Verify or Hard Converge, use [CheckClosure](README.md#check-state-and-closure) for objective integrity checks. Independently confirm the applicable gates, provenance of approvals and reviews, and that the actual test run covers the reported snapshot.

## Converge review rules

The [Hard Converge contract](modes/HARD.en.md#converge-review-rules) applies to all Converge handoffs.

[Vietnamese quick reference](WORKFLOW.vi.md)
