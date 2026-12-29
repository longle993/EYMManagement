# Start and reuse the workflow

[Vietnamese quick start](README.vi.md) · [Vietnamese overview](overview.vi.html) · [Stage contract](WORKFLOW.en.md) · [Runtime profiles](PROFILES.md) · [Skill registry](SKILLS.md)

## Start a feature

Set up [Pstack](PROFILES.md#install-pstack) before starting a stage that uses it.

1. Select the wrapper for your runtime in [Runtime profiles](PROFILES.md) and start in the project checkout. Include the ticket ID and the intended outcome in the request. For example, “Bắt đầu tính năng CIR-12345. Hãy hỏi tôi để chốt đặc tả nghiệp vụ.”
2. For Standard and Hard, create the feature documents under `docs/features/<feature-id>/`. Preserve ticket ID casing. Find the business and technical context in [the project map](../MAP.md). Use English artifacts and present the exact English candidate and digest whenever approval applies.
3. Set the actual test command and test paths in `workflow.project.json` before Hard Checklist or when the selected mode needs the configured suite. Record the [routing decision](ROUTING.en.md). Complete the selected mode and its applicable gates. Hard uses distinct fresh project chats for Checklist and Converge.
4. For application projects, use [Graphify](../docs/context/technical/README.md#graphify) during Analyze when a current local graph is available. Inspect source directly when the graph is unavailable.

When continuing the same feature, use the actual context reference to resume the coordinator or a named agent when eligible. Check changed inputs and preserve independent gate contexts. See [Reuse named agents and sessions](WORKFLOW.en.md#reuse-named-agents-and-sessions).

For Standard and Hard, use `CheckMode` to inspect saved mode and phase or identify a legacy Hard feature. This validates routing metadata rather than establishing gate completion. Use `CheckBusiness` when only the business digest approval applies.

## Templates

| Use | Files |
|---|---|
| Business spec | [Canonical English](templates/feature/spec.business.en.md) |
| Technical spec | [English](templates/feature/spec.technical.en.md) |
| Implementation plan | [English](templates/feature/plan.en.md) |
| Project skills | [Business template](templates/skills/business/SKILL.md) · [Technical template](templates/skills/technical/SKILL.md) |
| Independent review | [Checklist handoff](templates/handoff-checklist.md) · [Converge handoff](templates/handoff-converge.md) |

Copy each handoff to the feature directory as `handoff-checklist.md` or `handoff-converge.md`. Fill in checkout, project-relative paths, SHA-256 values, and the requested evidence. Open the appropriate fresh Hard project chat with the handoff prompt and record its actual reference. The participant writes the report to the checkout so the coordinator can verify the result and resume.

## Checks and audit records

Run these examples from the project root using PowerShell 7. `-ProjectRoot` can target another checkout. Replace the examples with the actual references and evidence path. A failed command blocks the dependent stage. Compute the digest with `Preview` before sending the candidate for approval.

```powershell
$business = ./workflow/scripts/Verify-Workflow.ps1 PreviewBusiness CIR-12345
./workflow/scripts/Verify-Workflow.ps1 RecordBusiness CIR-12345 -Reference '<actual user approval>' -ReviewedDigest $business
$plan = ./workflow/scripts/Verify-Workflow.ps1 PreviewPlan CIR-12345
./workflow/scripts/Verify-Workflow.ps1 RecordPlan CIR-12345 -Reference '<actual Tech Lead approval>' -ReviewedDigest $plan
./workflow/scripts/Verify-Workflow.ps1 CheckApprovals CIR-12345
$evidence = 'docs/features/CIR-12345/test-evidence.md'
$tests = ./workflow/scripts/Verify-Workflow.ps1 PreviewTests CIR-12345 -Evidence $evidence
./workflow/scripts/Verify-Workflow.ps1 LockTests CIR-12345 -Reference '<actual QA approval>' -Evidence $evidence -ReviewedDigest $tests
./workflow/scripts/Verify-Workflow.ps1 CheckTestLock CIR-12345
```

Record each gate after its assigned approver explicitly approves the exact candidate with the reviewed digest. References should point to a real decision the coordinator has checked. SHA-256 verifies content consistency. Approval authority comes from the real decision.

EYMManagement sets `businessApprovalLanguage` to `en`. The verifier fingerprints the canonical English business spec for approvals and locks. Vietnamese copies are human references.

QA can approve a test lock replacement with a fresh approval reference, updated evidence, and `-Reason`. The previous lock is archived in `test-lock-history/`. `CheckTests` is a compatibility alias for `CheckTestLock`. Both verify lock integrity. Run the selected test command separately and capture the command, exit code, and relevant output for the tested state.

Use the optional `testCommandsByFeature` object in `workflow.project.json` to set an exact test command for a feature. Keys match feature IDs case-sensitively. A feature without an entry uses `testCommand`. The selected command is captured by its QA lock and must match the reported closure run. Changing or removing the entry requires QA to replace any affected lock when the resulting command differs.

Use the optional `testPathsByFeature` object to supply a complete path list for a feature. Keys match feature IDs case-sensitively. A feature without an entry uses `testPaths`. Changing the selected scopes or their captured files requires QA to approve a replacement lock. Include runner configuration and test helpers wherever they live.

Path lists accept project-relative files and directories with forward slashes, including a trailing slash for directory paths. Directory entries capture file membership and contents, including hidden fixtures. All features use the same exclusions. When `testExclude` is omitted, recursive discovery skips `bin`, `obj`, `TestResults`, `node_modules`, `__pycache__`, and `.pytest_cache`. Set `testExclude` to a list of literal directory basenames or project-relative directories to replace the defaults, or `[]` to disable exclusions. An explicit path in the selected list stays in scope. Existing locks keep their recorded discovery behavior until QA approves a replacement.

```powershell
pwsh -NoProfile -File workflow/tests/Test-Workflow.ps1
pwsh -NoProfile -File workflow/scripts/Render-Overview.ps1
```

## Check state and closure

```powershell
./workflow/scripts/Verify-Workflow.ps1 CheckMode CIR-12345
./workflow/scripts/Verify-Workflow.ps1 CheckClosure CIR-12345
```

`CheckMode` checks saved phase and escalation metadata. For `CheckClosure`, add one fenced block with the info string `json workflow-closure` to `verification.md` in Standard or `converge-report.md` in Hard. Write the authorized test and implementation path list as a JSON array of project-relative strings under a fence with the info string `json workflow-scope`. Put this list in the Standard plan or Hard Tasks before implementation and obtain any required reapproval if the scope changes.

Use `snapshot` for those exact paths and `artifacts` for reviewed feature records. Each entry uses `path` and an uppercase SHA-256 from `Get-FileHash`. Use `null` for confirmed deletions. Include the English business spec and plan in `artifacts`. Hard also includes the English technical spec, Analysis, Tasks, both handoffs, the Checklist report, and implementation evidence. Keep the closure report itself out of the artifact list.

This Standard evidence block uses abbreviated hashes.

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "snapshot": [
    {"path": "src/Search.cs", "sha256": "<SHA-256>"}
  ],
  "artifacts": [
    {"path": "docs/features/CIR-12345/spec.business.en.md", "sha256": "<SHA-256>"},
    {"path": "docs/features/CIR-12345/plan.en.md", "sha256": "<SHA-256>"}
  ],
  "test": {
    "command": "<exact command actually run>",
    "exitCode": 0,
    "evidence": {"path": "docs/features/CIR-12345/test-output.log", "sha256": "<SHA-256>"}
  }
}
```

Before running tests, put the source snapshot in a draft block in the verification or implementation evidence. Obtain its digest with `Verify-Workflow.ps1 PreviewSnapshot CIR-12345 -Evidence '<draft-path>'`. Include the line `Workflow-Snapshot-SHA256: <digest>` in the actual command output record. Verify the same snapshot after the run. Keep that evidence intact and copy the exact snapshot to the final closure block. An independent reviewer records the same line in their own review evidence after checking the tested state.

For Standard, use the configured suite when it covers the change. Document why any scoped or alternate check applies and record all actual commands and outcomes. Standard with an applicable Test Lock and all Hard runs require successful evidence from the exact locked command. Use `acceptance` and `diff-review` to record the manual checks, `tests` for required test evidence, and `business-approval`, `plan-approval`, `test-lock`, or `independent-review` when applicable. Standard's independent `review` block has `status`, `author`, `reviewer`, and an `evidence` object with `path` and `sha256`. Existing approval or lock records must also validate.

For Hard, add `round`, `checklistChat`, `convergeChat`, `coordinatorChat`, and `authorChat` (the implementation author or current fixer). Use the actual context references. Add one `reviewTarget`.

- Use `{"kind":"snapshot","before":{"path":"…","sha256":"…"},"after":{"path":"…","sha256":"…"}}` for protected snapshots, including fixes awaiting publication. Store both manifests in the feature directory. Each manifest has the exact `featureId` and a `paths` array with `path` and `sha256` entries for the full authorized scope. Use `null` for explicit absence. The after manifest must agree with the tested snapshot. The independent reviewer checks the preserved bytes and, for fixes, verifies that the before manifest describes the preceding reviewed state.
- Use `{"kind":"uncommitted","revision":"…"}` for an uncommitted first round or `{"kind":"commit","revision":"…"}` for a later round using an existing fix commit. Check closure in the referenced checkout at the exact base or fix SHA. Use the snapshot target when Git does not contain the required state.

Start new Checklist and Converge reports with `Status: PASS` on success. Save an identical copy of the completed Converge report as `converge-round-<n>.md` before closure. Preserve earlier rounds. Features without mode metadata resume as Hard. Verify existing reports against their original evidence contract. Apply machine closure to new reports and reports that already use the evidence block.

The verifier inspects recorded evidence and file integrity. The coordinator confirms the review contexts, test run, approved scope, affected locks across features, and applicability of required gates from the original sources. Report missing tools or evidence as BLOCKED and failed checks as FAIL.

## Copy to another project

Copy `workflow/`, `workflow.project.json`, and `docs/context/`. Merge `AGENTS.md` and `MAP.md` with destination rules. Install the relevant wrappers, role definitions, and skill dependencies from [Runtime profiles](PROFILES.md). Set the project context, stage skill bindings, test command, and test paths. Keep the [Converge evidence rules](modes/HARD.en.md#converge-review-rules) and follow the destination's worktree and Git authorization rules.
