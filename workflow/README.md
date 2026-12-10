# Start and reuse the workflow

[Vietnamese reference](README.vi.md) · [Vietnamese overview](overview.vi.html) · [English stage contract](WORKFLOW.en.md) · [Skill registry](SKILLS.md)

Agents use English documents and templates as workflow inputs. Vietnamese Markdown and HTML are reference copies for people. Use the English handoff and artifact at each agent review or user approval.

For a project with application code, see [optional Graphify setup](../docs/context/technical/README.md#graphify) for Plan and Analyze.

## Start a feature

1. Open a Codex chat for this workspace and send `$spec-driven-workflow Bắt đầu tính năng <tên>. Hãy chạy bước 1 Specify với tôi.`
2. The coordinator chooses a feature ID, copies the feature templates into `docs/features/<feature-id>/`, and reads the business and technical context via `MAP.md`. Before testing, set the real test command and test paths in `workflow.project.json`.
3. When the user approves the English business spec, run `RecordBusiness` with the actual confirmation reference. After the Tech Lead approves both English Plan documents, run `RecordPlan` with that report reference. Reach the two fresh-chat gates using the handoff instructions below.

## Templates

| Use | Files |
|---|---|
| Business spec | [EN](templates/feature/spec.business.en.md) · [VI](templates/feature/spec.business.vi.md) |
| Technical spec | [EN](templates/feature/spec.technical.en.md) · [VI](templates/feature/spec.technical.vi.md) |
| Implementation plan | [EN](templates/feature/plan.en.md) · [VI](templates/feature/plan.vi.md) |
| Business skill | [EN](templates/skills/business/SKILL.md) · [VI](templates/skills/business/references/vi.md) |
| Technical skill | [EN](templates/skills/technical/SKILL.md) · [VI](templates/skills/technical/references/vi.md) |
| Independent review | Checklist [EN](templates/handoff-checklist.md) · [VI](templates/handoff-checklist.vi.md) / Converge [EN](templates/handoff-converge.md) · [VI](templates/handoff-converge.vi.md) |

Copy each handoff to the feature directory as `handoff-checklist.md` or `handoff-converge.md`. Fill in paths and SHA-256 values, then use its prompt in a new chat pointed at the same project folder. The chat returns a file the main chat can use. Keep the review inputs stable while the other chat is reading them. A chat reference helps trace the report when the client exposes one.

## Checks and audit records

Run these examples from the project root using PowerShell 7. Replace `my-feature`, the references, and the evidence path with the actual feature data. `-ProjectRoot` can target another checkout. Command failure blocks the dependent stage. Run each `Preview` before sending the candidate for approval, and attach the digest to the request. Pass that reviewed digest to the record command after approval.

```powershell
$business = ./workflow/scripts/Verify-Workflow.ps1 PreviewBusiness my-feature
./workflow/scripts/Verify-Workflow.ps1 RecordBusiness my-feature -Reference '<user confirmation reference>' -ReviewedDigest $business
$plan = ./workflow/scripts/Verify-Workflow.ps1 PreviewPlan my-feature
./workflow/scripts/Verify-Workflow.ps1 RecordPlan my-feature -Reference '<Tech Lead report reference>' -ReviewedDigest $plan
./workflow/scripts/Verify-Workflow.ps1 CheckApprovals my-feature
$evidence = 'docs/features/my-feature/test-evidence.md'
$tests = ./workflow/scripts/Verify-Workflow.ps1 PreviewTests my-feature -Evidence $evidence
./workflow/scripts/Verify-Workflow.ps1 LockTests my-feature -Reference '<QA approval reference>' -Evidence $evidence -ReviewedDigest $tests
./workflow/scripts/Verify-Workflow.ps1 CheckTests my-feature
```

Record approvals only after the user or assigned role confirms the exact reviewed inputs. The script rejects a changed candidate and tracks previous approval references. When a lock needs replacement, use `LockTests` with a fresh QA reference, updated evidence and `-Reason`. The old lock is saved under the feature's `test-lock-history/`.

`testPaths` accepts project-relative files and directories with `/` separators. A directory locks its file membership and contents, including hidden fixtures. Include test helpers and runner configuration wherever they live. Exclude transient output by placing it outside the locked directories. `testCommand` is the exact command QA reviews and the verifier snapshots. Execute the command separately and record its output. Git and CI are optional.

```powershell
pwsh -NoProfile -File workflow/tests/Test-Workflow.ps1
pwsh -NoProfile -File workflow/scripts/Render-Overview.ps1
```

## Copy to another project

Copy `workflow/`, `workflow.project.json`, `.agents/skills/spec-driven-workflow/`, the relevant `.codex/agents/*.toml`, and both `docs/context/` directories. Merge `AGENTS.md` and `MAP.md` with the destination conventions, and update their Vietnamese reference copies if retained. EYMManagement-specific design links in `MAP.md` can point to the destination's own records. Edit the project name, context, test command, test paths, and skill registry. Copy only the applicable user-supplied skills and their dependencies. Start a fresh chat in the destination and open both review chats in that checkout as each feature reaches its gates.
