# Converge handoff — web-login-and-access (Round 1)

**Stage 8** · **Mode** Hard · **Role** `reviewer` · **Output** `docs/features/web-login-and-access/converge-report.md` (and archive copy `docs/features/web-login-and-access/converge-round-1.md`)

- **Feature ID**: `web-login-and-access`
- **Round**: `1` (of max 3)
- **Checkout**: `D:\LongLe\Code\EYMManagement` (branch `frontend-foundation`)
- **Mode / Profile**: `hard` / `codex`
- **Selected review skill**: `thermo-nuclear-review` / security-focused `code-review` (authentication, authorization, session boundary, and public Access API additions)
- **Coordinator chat**: `6a95daf7-48b1-44d4-8c70-320cc68d60af` (Antigravity `d9a9f08b-3914-4df3-9853-1c73ae9f17c0`)
- **Checklist chat (Round 2 PASS)**: `44e1e0ea-38e4-4ac8-91ea-d952c5b23c7a`
- **Author / fixing context**: `504427f5-c921-4cf3-9b13-a3a212e1d300` (plus coordinator `d9a9f08b-3914-4df3-9853-1c73ae9f17c0`)
- **Converge chat**: *(record this distinct fresh project chat ID in `converge-report.md`)*
- **Acceptance criteria**: `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-07`, `AC-08`, `AC-09`

## Review target (protected file snapshot manifests)

- **reviewTarget**: `{"kind":"snapshot","before":{"path":"docs/features/web-login-and-access/before-state.manifest.json","sha256":"FE48F3C35BCFCB6F695371D0070259AD8115780F0E65DE5DAAACEAD5FA9B2B35"},"after":{"path":"docs/features/web-login-and-access/after-state.manifest.json","sha256":"F85F5C76B1C98F039F18286BFEE3B265E761DB61BB36D9A1599C18B876C04D39"}}`
- **Tested snapshot digest**: `Workflow-Snapshot-SHA256: D91C20A8A49CEEDCCCB0EC1426E69F98B86F35EAAA18FD5ABC7E00B8857494A9`
- **Locked test command**: `node -e "const {spawnSync}=require('node:child_process'); const r=(c,a)=>spawnSync(c,a,{stdio:'inherit',shell:process.platform==='win32'}).status; const api=r('dotnet',['test','tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj','--artifacts-path','.artifacts','--filter','FullyQualifiedName~EYMManagement.Api.Tests.WebAccess.']); const web=api===0?r('pnpm',['--dir','src/EYMManagement.Web','test:acceptance']):1; process.exitCode=api===0&&web===0?0:1"`
- **Test output log**: `docs/features/web-login-and-access/test-output.log` (`6386E9B6F7273932A1536141E624D037ECFB3C3ECE63A27D6785068A56E3360A`)

## Workflow artifacts and SHA-256 fingerprints

- `docs/features/web-login-and-access/spec.business.en.md` — `89DCF56C5980D2A69EE27B7ACDCD3CB602ADFD06AEE02AA988A7713F43470267`
- `docs/features/web-login-and-access/spec.technical.en.md` — `3E0DF40A38418689DF78AC8970F0F99AFBDE7E47F209A95DE400BB28E13724BD`
- `docs/features/web-login-and-access/plan.en.md` — `6CE72EBF242D421F44FCA68727F8600611E7DEDFE5AF4271510757FD1527D4B2`
- `docs/features/web-login-and-access/analysis.md` — `46AA0EBDC8B6DCB520BA53198427ED6ADC18DB57DFF9B661C8CC4FD8F21A2C49`
- `docs/features/web-login-and-access/tasks.md` — `A501B9B05C178128E658EC9421AA24337DFB6FEB5AED0E6D6406D41428B8E129`
- `docs/features/web-login-and-access/approval-business.json` — `C913B5C8FC8DF5D98E401BBE8D5C1384BCDDE6D7FAA4DDE521592D7D9805AD68`
- `docs/features/web-login-and-access/approval-plan.json` — `3185754AFB6D81B1214711F481BEED0BD7F8337EB501D3399CBD7E33C65AE4FA`
- `docs/features/web-login-and-access/handoff-checklist.md` — `3A5EBE711DE4616F75712C53B66123C3ACA9363233A37E6286AC9B448CD335D0`
- `docs/features/web-login-and-access/checklist-report.md` — `D464B4B34D313A358974C3530AD3271A29ECA302AB51518627BFDDD10FDADE4C`
- `docs/features/web-login-and-access/test-evidence.md` — `F9BC1455D46E6D8248C3CA66A97618A628038D690A3E117F2F4E11AD2499B9A3`
- `docs/features/web-login-and-access/test-lock.json` — `ACAE0D7324F4689ED85303D3E7A35F836850B4B590E0FE594F9A5D8B4F0709BA`
- `docs/features/web-login-and-access/implementation-evidence.md` — `1C51FC211159B404A3C06618D0DA9613440172F6DE2C5427B80417D4AD973CAB`
- `docs/features/web-login-and-access/before-state.manifest.json` — `FE48F3C35BCFCB6F695371D0070259AD8115780F0E65DE5DAAACEAD5FA9B2B35`
- `docs/features/web-login-and-access/after-state.manifest.json` — `F85F5C76B1C98F039F18286BFEE3B265E761DB61BB36D9A1599C18B876C04D39`
- `docs/features/web-login-and-access/test-output.log` — `6386E9B6F7273932A1536141E624D037ECFB3C3ECE63A27D6785068A56E3360A`
- `docs/features/web-login-and-access/workflow.json` — `ACB7A0CD0C39073A02275CB6B0303CEC52B3936253BB8CAC62757CABD6EED7A2`

## Prompt for an independent review

> Open a separate fresh project chat with this handoff. Act as independent `reviewer` for Hard Stage 8 (Converge — Round 1) of `web-login-and-access` in `D:\LongLe\Code\EYMManagement`.
> 1. Verify all workflow artifact fingerprints, `before-state.manifest.json` and `after-state.manifest.json` (confirming current working-tree files match `after-state.manifest.json`), and run `Verify-Workflow.ps1 CheckApprovals web-login-and-access`, `CheckMode web-login-and-access`, and `CheckTestLock` on `web-login-and-access` and all 5 prior locks (using portable `pwsh.exe` under `C:\Users\Admin\AppData\Local\Temp\eym-dropdown-verifier-*`).
> 2. Independently inspect the authorized implementation diff (comparing against approved `spec.business.en.md`, `spec.technical.en.md`, `plan.en.md`, and security red-flag rules in `workflow/modes/HARD.en.md`) and verify the recorded test evidence in `docs/features/web-login-and-access/test-output.log` (including `Workflow-Snapshot-SHA256: D91C20A8A49CEEDCCCB0EC1426E69F98B86F35EAAA18FD5ABC7E00B8857494A9`).
> 3. Do NOT edit any source, test, or Git files. Leave source/test fixes to the coordinator.
> 4. Write `docs/features/web-login-and-access/converge-report.md` starting with `Status: PASS` or `Status: FAIL` (and copy identically to `docs/features/web-login-and-access/converge-round-1.md`). Include the machine-readable `json workflow-closure` block per `workflow/README.md` (with `round: 1`, `checklistChat`, `convergeChat`, `coordinatorChat`, `authorChat`, `reviewTarget`, `snapshot`, `artifacts`, and `test`) so `Verify-Workflow.ps1 CheckClosure web-login-and-access` can validate it on PASS.