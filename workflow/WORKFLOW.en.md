# Adaptive spec-driven workflow

One coordinator uses the [routing policy](ROUTING.en.md), [skill registry](SKILLS.md) and the selected mode. A [runtime profile](PROFILES.md) assigns roles and clients independently of the mode.

| Mode | Contract |
|---|---|
| [Fast](modes/FAST.en.md) | Inspect, Implement, Verify |
| [Standard](modes/STANDARD.en.md) | Specify, Plan, Build, Verify |
| [Hard](modes/HARD.en.md) | Specify & Clarify, Plan, Analyze, Tasks, Checklist, Test, Implement, Converge, Afterwards |

## Entry and resume

Start with [MAP.md](../MAP.md), the root instructions and the active wrapper. For new application work, read the routing policy and applicable profile instructions before selecting the mode. Then load the selected mode's shared rules and current stage, its required role instructions and skill bindings, and the relevant English context, templates, evidence and source. Use the indexes to locate inputs as needed. Open other modes, later stages, additional skills, templates, or historical records only when the current work or a mandatory check requires them.

An incoming Checklist or Converge handoff resumes the existing gate with its saved mode, profile, role, frozen inputs and evidence requirements. The receiver verifies the inputs, performs the role, and returns the required evidence or blocker. Only the coordinator reassigns the gate. Existing features without mode state resume as Hard. The coordinator verifies exit evidence before advancing.

### Reuse named agents and sessions

- Prefer the existing coordinator chat and live named agent for follow-up on the same feature when the checkout, profile, and assigned role still apply. Reuse the actual agent ID or chat reference through the client. For example, a `senior-dev` that authored Test can continue at Implement after independent QA approves the lock. The role name identifies the configuration and does not establish session identity.
- Confirm the checkout, saved stage, current revision or snapshot, and required input fingerprints. Reread changed files and affected dependencies. Reuse verified context while its inputs still match. If the session or required context cannot be verified or resumed, initialize an eligible context from the saved English handoff or stage artifacts. Carry forward only approvals and evidence whose exact inputs and applicability still match. Run the required checks for the current candidate.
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
