# Checklist handoff — web-login-and-access (Round 2)

**Stage 5** · **Mode** Hard · **Role** `qa-test-engineer` · **Output** `docs/features/web-login-and-access/checklist-report.md`

- **Feature ID**: `web-login-and-access`
- **Checkout**: `D:\LongLe\Code\EYMManagement` (branch `frontend-foundation`, base commit `8120155` + working-tree catalog features)
- **Mode / Profile**: `hard` / `codex`
- **Coordinator chat**: Thread `6a95daf7-48b1-44d4-8c70-320cc68d60af` (Antigravity conversation `d9a9f08b-3914-4df3-9853-1c73ae9f17c0`)
- **Prior Checklist round**: `docs/features/web-login-and-access/checklist-report-round-1.md` (B-01..B-04 addressed below)
- **Checklist chat**: *(record the distinct fresh project chat ID here in `checklist-report.md`)*
- **Acceptance criteria**: `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-07`, `AC-08`, `AC-09`

## Changes since Round 1

- **B-01**: Added all 11 Orval-generated Access files under `src/EYMManagement.Web/src/services/generated/` to `tasks.md` `workflow-scope` and regenerated `before-state.manifest.json`.
- **B-02**: Removed `src/EYMManagement.Web/vite.config.ts` from `workflow.project.json` `testPathsByFeature["web-login-and-access"]` (preserving `frontend-foundation` unchanged).
- **B-03**: Documented production-safe E2E auth/reload/404/production-showcase strategy in `analysis.md` and `tasks.md` (real `/login` flow with stubbed `/api/access/*` responses, zero production backdoors) and added the 5 affected E2E specs to `workflow-scope` and `before-state.manifest.json`.
- **B-04**: Added `DashboardWidgets.tsx` and `dashboardFixtures.ts` to `workflow-scope` and `before-state.manifest.json` for source-tagged mixed activity filtering, and explicitly added all missing behavioral verification checks to `tasks.md` Units 1–5.

## Frozen inputs and SHA-256 fingerprints

- `docs/features/web-login-and-access/spec.business.en.md` — `89DCF56C5980D2A69EE27B7ACDCD3CB602ADFD06AEE02AA988A7713F43470267`
- `docs/features/web-login-and-access/spec.technical.en.md` — `3E0DF40A38418689DF78AC8970F0F99AFBDE7E47F209A95DE400BB28E13724BD`
- `docs/features/web-login-and-access/plan.en.md` — `6CE72EBF242D421F44FCA68727F8600611E7DEDFE5AF4271510757FD1527D4B2`
- `docs/features/web-login-and-access/approval-business.json` — `C913B5C8FC8DF5D98E401BBE8D5C1384BCDDE6D7FAA4DDE521592D7D9805AD68`
- `docs/features/web-login-and-access/approval-plan.json` — `3185754AFB6D81B1214711F481BEED0BD7F8337EB501D3399CBD7E33C65AE4FA`
- `docs/features/web-login-and-access/analysis.md` — `46AA0EBDC8B6DCB520BA53198427ED6ADC18DB57DFF9B661C8CC4FD8F21A2C49`
- `docs/features/web-login-and-access/tasks.md` — `A501B9B05C178128E658EC9421AA24337DFB6FEB5AED0E6D6406D41428B8E129`
- `docs/features/web-login-and-access/workflow.json` — `528D623C7DC92781CDAF1A350C3FC59011B92EDB5B643B8C88D8CD257F141157`
- `docs/features/web-login-and-access/before-state.manifest.json` — `FE48F3C35BCFCB6F695371D0070259AD8115780F0E65DE5DAAACEAD5FA9B2B35`
- `workflow.project.json` — `384368152D791257433E0CFBED8F2DF1914305A188DCFE34D88D80F4924A01A8`
- `docs/features/web-login-and-access/checklist-report-round-1.md` — `F7EC2A0FD89E7384F33ADE5B6B8D539437A702AE431FAAD3811F51CF432488B3`

## Prompt for an independent review

> Open a distinct fresh project chat with this handoff. Review the updated inputs as `qa-test-engineer` in `D:\LongLe\Code\EYMManagement`. Verify all fingerprints above, run `Verify-Workflow.ps1 CheckApprovals web-login-and-access` and `CheckMode web-login-and-access`, confirm all 4 blocking issues from `checklist-report-round-1.md` (B-01..B-04) are resolved without introducing new gaps, and write the updated report to `docs/features/web-login-and-access/checklist-report.md` starting with `Status: PASS` or `Status: FAIL`. Do NOT edit source code or workflow state.