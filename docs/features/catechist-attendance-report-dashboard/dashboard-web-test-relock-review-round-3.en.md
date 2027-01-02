# Dashboard Web replacement test lock review, round 3

**APPROVE** the Stage 6 replacement candidate with PreviewTests digest `68EC10FE7D6CC23B08D4CD6069D4416008588F92EFA1FC404E39634AC1537121`. The full live Web suite passed 5/5 with trace enabled. The Overview test passed its final stale-paint assertion and completed fixture shutdown. QA-02 is resolved for this candidate.

## Independent QA context

Reviewed on 2027-01-01 as independent `qa-test-engineer`, Hard Stage 6, Codex profile, Standard service tier, GPT-6.2 Sol with medium reasoning. Applied project-local `pstack:tdd` at `270c71fa27e0f5128a073424e3e6fe3042606555` and the project's frontend review guidance. Shared checkout at base `b29b114c851800834640830bceb2ae64b40c2f16` with the feature changes present locally.

- QA used Codex session `01a2d0c9-aa96-7a31-b7c4-2ebd5e6330c4` and had no role in authoring the tests or candidate evidence. [Independent QA round 3 for Dashboard Web test lock](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ab7a2e908-1bcd-42c0-9f16-cc05cd63ffb0%3Adelegate-task%3A709d6025-8c7e-4ade-bf48-9926efd93fb2)
- The Web fixing context used Gemini 4 Neon Medium, as recorded in the round 2 review and feature state. [Implement Attendance Report Web workflow](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Aa40351d1-cb40-440a-8261-96683607beab%3Adelegate-task%3A4738a4ec-f461-4692-b18f-ff7cd8dcb842)

## Candidate integrity

The workflow verifier returned the exact approved candidate digest before and after the run using PowerShell 7.5.4. QA checked all 161 saved file entries and the three approved document fingerprints. The browser spec was the sole file mismatch against the active Report lock. Recomputing the canonical candidate from the active lock with the current file hashes and submitted evidence yielded the same digest, confirming the saved command and 26 scopes. The recorded feature command is `node scripts/verify-attendance-reporting.mjs`. This recheck exercised its Web slice against the existing built Web bundle and live HTTPS LocalDB fixture.

| Reviewed input | SHA-256 |
| --- | --- |
| `dashboard-web-test-relock-evidence.en.md` | `4C911385AB39EA9443A04E95C6FD17E79AAE0DB62765D92D170790393F17EAAC` |
| `dashboard-web-test-relock-review-round-2.en.md` | `E88C9C81583E7D124076387B147EC7AFC4DD00B557B41C7E9B6BC6BFD02D1EF8` |
| `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` | `CBCA44476367FB5F627FEA4B7D0945CB18510DB169B5CD98C5D87EFA9C5131DB` |
| `.artifacts/attendance-reporting-test-evidence/attendance-reporting.spec.dashboard-qa-2.ts` | `988EA935E108204C16E2333940320A97C1940D4E5F538B82AF7072C4C62B86CF` |
| `.artifacts/attendance-reporting-test-evidence/attendance-reporting.spec.report-lock.ts` | `4C120F5B55233C77D2AC722F14721ED2454AB0208C0094D60778211F1B9B2FCB` |
| `test-lock.json` | `930F0E7DF0D1E9398068AAB5C31FA8F317F8CBCBC7779311AD54B7185067117C` |
| `src/EYMManagement.Web/tests-attendance-reporting/playwright.config.ts` | `A7CE4E5725649B159D26105D9AC2104D22C1083FC65B6FE8D0413AC71559E914` |
| `src/EYMManagement.Web/tests-cutover/https-fixture.mjs` | `D13387015206D0157F6A0298B026BC51B1FEECFB4465C0C4D2F195507BCCDADC` |
| `src/EYMManagement.Web/dist/index.html` | `FACEDAA926B63E0BBBE435CB1C966A56BBDA6E6C695688DDD623E05402F2893C` |

## Diff and observed behavior

- **QA-02.** Against the rejected round 2 snapshot, the spec adds `closeFixtureWithContext` and calls it from all five outer cleanup blocks. The helper closes the live page's context before awaiting fixture shutdown and uses `finally` to run fixture cleanup if context close throws. Held-route disposal and the secondary reader-context cleanup still occur first. The shared fixture then closes HTTPS ingress and both redirect servers, awaits API process exit, attempts the scoped LocalDB drop, and removes its temp directory.
- **AC-12–AC-13 / TC-10.** The Admin test still seeds a valid role, assigns it and adds a second widget through the UI, then verifies the persisted role, widget count, exact order, and default layout through API readback.
- **AC-11–AC-13 / TC-11–TC-12.** The Overview test retains the 150-second ceiling. It verifies fallback, multiple widgets, drill-down, persisted selection, and same-session revocation while a real upstream `200` containing the protected marker is held. Round 3 observed a fresh `403` followed by `GET /api/access/me` and eligibility refresh returning `200`. The original held browser request settled by cancellation, which the test explicitly permits. The trace records the held-route helper catching `Route is already handled!` during fulfillment after cancellation. The marker observer remained active across release and the original-layout revisit, and the final empty-hit assertion at line 1333 passed.
- **Turnover after the Overview assertions.** The final assertion ended at trace monotonic time `166154.047 ms`. Browser context close finished at `166621.797 ms` and After Hooks started at `166746.874 ms`, about 125 ms later. The After Hooks finished successfully. During the case, QA observed fixture API PID `21236`, temp directory `eym-cutover-tls-kVAhO1`, and database `EYMCatalogTest_2991db0cbfbb48739deb819b113f01d3`. After the run, the process and directory were absent and a read-only LocalDB query returned zero matching databases.
- The schedule current-year roster, leave and reason protection, and Report filtering, export and revocation cases retained their assertions and passed.

## Reproduction and results

Run the verifier from the repository root with PowerShell 7.5.4. The available 7.4.13 installation failed to validate the prior business approval digest. The same verifier with 7.5.4, the version used in round 2, exited 0 before and after Playwright.

```powershell
$evidence = 'docs/features/catechist-attendance-report-dashboard/dashboard-web-test-relock-evidence.en.md'
& (Join-Path $env:TEMP 'eym-integration-pwsh75/pwsh.exe') -NoProfile -File workflow/scripts/Verify-Workflow.ps1 PreviewTests catechist-attendance-report-dashboard -Evidence $evidence

$output = Join-Path (Get-Location).Path '.artifacts/dashboard-web-relock-qa-round-3-01a2d0c9'
New-Item -ItemType Directory -Path $output | Out-Null
Push-Location src/EYMManagement.Web
node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --output "$output/traces" --trace on 2>&1 | Tee-Object -FilePath "$output/playwright.log"
$webExit = $LASTEXITCODE
Pop-Location
```

Use a fresh output directory for a repeat. Node `v24.22.1` and the installed Chromium ran the five cases with one worker. Playwright exited `0` with `5 passed (2.8m)` and produced five trace archives. The fixture built the live API successfully.

Evidence is under `.artifacts/dashboard-web-relock-qa-round-3-01a2d0c9/`: `playwright.log`, `overview-trace-summary.txt`, `overview-fixture-live.txt`, and `overview-fixture-after.txt`. The Overview archive is `traces/attendance-reporting-AC-11-99da8-ession-in-flight-revocation/trace.zip`, SHA-256 `5C457300218100AD36245264F38F8934B8018E109D613BF4A6752A8CED924D84`. The coordinator owns recording this approval and running integrated feature verification.
