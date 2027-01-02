# Browser self-reset teardown Test Lock review

**APPROVE** the exact `PreviewTests` digest `C31AEEDF2F028DBB279E4A01ED043508E4B4716595172F0937F0CE6F6ED2035E` for the Hard Stage 6 replacement Test Lock for `catechist-attendance-report-dashboard`. This decision covers the self-reset teardown in the Standard `attendance-regression-recovery` Build stage.

## Independent QA context

Reviewed on 2027-01-01 in Codex session `01a2d165-1c82-7403-8580-5cee19d81fbb` and T3 context `t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ae74e9da9-f5ea-49dd-b52e-69befdbfd127%3Adelegate-task%3A65364b85-24d3-445d-a468-1452a72f6e81`. The runtime was GPT-6.2 Sol with medium reasoning and the requested Standard service tier. QA used the English Codex `spec-driven-workflow` profile and project-local Pstack at `270c71fa27e0f5128a073424e3e6fe3042606555`. The shared checkout was based on `b29b114c851800834640830bceb2ae64b40c2f16` with local feature changes. This QA context was independent of candidate and submitted evidence authorship.

## Findings

- The prior locked integration passed 865 of 865 general API regressions and 139 of 139 Web unit tests. The sole failure among 122 general browser tests was the replacement-session case at line 379 of `final-integration-retry/integrated-test.log`. Playwright reported `apiRequestContext.get: Test ended` while the proxy callback in `tests/fixtures/browser.ts:602` was handling the logo GET. The exploratory wait run timed out in all three replacement-session repeats.
- The two additions unregister the original page's routes with `ignoreErrors` at teardown. The originating-session case still requires a single write, a redirect to sign-in and a cleared session. The replacement-session case still requires sign-out and sign-in, a distinct replacement session, reset delivery or cancellation, a visible successor account row, the same replacement session after the reload and exactly one write. Its existing `finally` releases the held request and drains the replacement page's handlers with `wait` before closing it. The new cleanup runs after the assertions on successful paths and leaves assertion failures observable.
- PowerShell 7.5.4 passed `CheckTestLock` on the live digest `3B685BF9B5A62842E68ED8A6401BECC09467A78A92229DAEF986C8FACF9DE73C`. The canonical verifier returned the approved digest from `PreviewTests` with the staged `lock-image` and submitted evidence. Independent enumeration and digest recomputation confirmed the same 161 paths across 26 scopes, three approved document fingerprints, exclusions and exact command `node scripts/verify-attendance-reporting.mjs`.
- The sole changed input is `src/EYMManagement.Web/tests/e2e/access-admin.spec.ts`. The live file and preserved original both hash to `99F0560DF2AC9986B3C8AC83661F09C30BC8AD1AF204A344CB52BA1A31B2C2E6`. The standalone candidate and its lock-image copy both hash to `3B6C6806E9CEB5ACF34F91A636AA7AF9AC0271B2E050A2E881D2DBF8BFBEF919`.
- The submitted focused run passed all six cases. Its fingerprint in the evidence file matches `focused-final.log`. The separate file named `focused-candidate.log` is the exploratory timeout run.
- Independent QA ran the command below from `src/EYMManagement.Web` using Node 22.22.2, pnpm 10.32.1, Playwright 1.66.1 and Chromium. It exited 0 with six passes in 19.2 seconds. The ignored test copy differs from the reviewed candidate only by the relative fixture import. The config uses the regular development settings with an isolated port and output directory. Live source and locked inputs remained outside the test-copy edits.

```powershell
node node_modules/@playwright/test/cli.js test --config test-results/reset-teardown-independent-qa/playwright.config.ts --grep 'operations T7: a self reset' --repeat-each 3 --workers 3
```

The exact locked command requires a successful post-integration run for closure.

## Evidence fingerprints

Artifact paths below are relative to `.artifacts/attendance-regression-recovery` unless shown under `docs/`.

| Evidence | SHA-256 |
| --- | --- |
| `docs/features/attendance-regression-recovery/reset-teardown-test-evidence.en.md` | `5F576C4BE7279FBE650577B9D5D1C6EFFA6C5959EAB001FF206E5DF3992F7AA9` |
| `docs/features/catechist-attendance-report-dashboard/test-lock.json` at review | `BB94A8396058D61DD578099EFE73958A14F47CDC7A03CB736796C7D75CB54D17` |
| `final-integration-retry/integrated-test.log` | `159A301360258254B8273EFC560EB101C208841A7BCEE5E0752960886EB6D9AA` |
| `reset-teardown/manifest.json` | `C867D3CE033B155EA929EAC72CA25F2394FCA2F3ECA83B03CBED773E3D7A0641` |
| `reset-teardown/focused-final.log` | `0B44C21238CB526FE0B5C5DDD833582AB75FEBB6035C910D704F08D695DDA4C0` |
| `reset-teardown-independent-qa/compare-lock.cjs` | `1B2F90382FC30EE461C45FA5EECAAB3AE01B831028624AE48164A48A7FCD36AA` |
| `reset-teardown-independent-qa/compare-lock.log` | `11CF5C03FFBF38ACFC5FC24524703E9AF4630F577CB6E7F5BDBBDF5C9B74E6D3` |
| `reset-teardown-independent-qa/focused-candidate.log` | `347AE29277CC9311EB6A86C5E7E164C25696EDAE626A16CC6AE65DD414223D72` |
