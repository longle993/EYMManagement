# Child workbook export retry Test Lock review

**APPROVE** the exact `PreviewTests` digest `3B685BF9B5A62842E68ED8A6401BECC09467A78A92229DAEF986C8FACF9DE73C` for the Hard Stage 6 replacement Test Lock for `catechist-attendance-report-dashboard`. This decision covers the single test replacement in the Standard `attendance-regression-recovery` Build stage.

## Independent QA context

Reviewed on 2027-01-01 in Codex session `01a2d144-5153-78c3-a23c-350c90fc5f91`, T3 context `t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ae74e9da9-f5ea-49dd-b52e-69befdbfd127%3Adelegate-task%3Aaf587778-b852-4192-9ab4-258842b4dd87`. The runtime was GPT-6.2 Sol with medium reasoning and the requested Standard service tier. QA used the English Codex `spec-driven-workflow` profile and project-local Pstack at `270c71fa27e0f5128a073424e3e6fe3042606555`. The shared checkout was based on `b29b114c851800834640830bceb2ae64b40c2f16` with local feature changes. This context was independent of candidate and submitted evidence authorship.

## Failure and assertions

- The full locked integration log at `.artifacts/attendance-regression-recovery/final-integration/integrated-test.log:230` shows the export regression failing. The stack points to `WorkspaceProbe.AssertDrained` line 975 and original `ChildExportHttpTests.cs` line 769. The failed `Assert.Empty(Files())` ran after the retry download and its literal cell assertion had passed. The abort cleanup uses the separate assertion at original line 765 and had already passed.
- The download helper can finish reading the declared response body while the server still owns the stage. On the successful path, `WorkbookRelease.ExecuteAsync` awaits the response copy and then awaits disposal of the stage and the operation in `finally`. Workspace release closes and attempts to delete the stage and reconciles accounting. Operation disposal returns the admission slot. The existing `RequestBodyProbes` middleware sets its request-specific `Completed` signal after the downstream pipeline unwinds. The candidate registers `generation-retry` before sending the request and awaits that signal using the existing deadline before checking the workspace. A cleanup defect at that point still fails the same assertions.
- The candidate adds three lines to one test. It retains the live-stage and usage checks during blocked generation, client cancellation, producer unwind, server completion and abort drain. The retry still sends the same workbook request with the existing Range probe, checks HTTP 200, no-store, media type, attachment filename and absence of a partial-content header, and asserts literal `Synthetic` at `C4` in the downloaded workbook. The final drain still checks zero files, zero charged bytes and artifacts, and the existing admission-slot capacity assertions. The new request header is a label consumed by test middleware.

## Lock integrity and execution

- PowerShell 7.5.4 passed `CheckTestLock` on the live browser-approved digest `294C6C31C68349C296F8CB24128BC44966A2BFDD7CEA520AAAB1008C40770D7C`. The canonical verifier returned the approved replacement digest from `PreviewTests` using the staged `lock-image` and the submitted evidence path.
- Independent enumeration and digest recomputation verified all 161 inputs across the same 26 scopes, three approved document fingerprints, the same exclusions and the exact command `node scripts/verify-attendance-reporting.mjs`. The five approved browser and three approved workbook test hashes match their prior manifests in both the live baseline and the candidate image. The workbook approval digest is `1F38EEE0086E230A59CFBC4C8F08D292F2644E4412E88F39585AD74816720EB9`.
- The only changed locked path is `tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs`. The live and archived originals match `F0CEBE98437CF2ACC548CF2259ECDD99BFD14ED84234AA6772F852996B2F8ADA`. The candidate and its lock-image copy match `4AD44106E7BAE7ECFACF6802D39F95AFB223922BE63E2A8A4D30771307D13B2B`. The submitted target removes the live compile item and includes only the exact candidate in the API test project. Independent MSBuild compile-item inspection confirmed that substitution.
- On .NET SDK 10.0.405, independent QA ran `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj` with `--filter FullyQualifiedName=EYMManagement.Api.Tests.Acceptance.ChildExportHttpTests.Disconnect_during_generation_releases_a_live_stage_and_the_producer` and `-p:CustomAfterMicrosoftCommonTargets=<absolute path to export-retry/candidate.targets>`. Build and TRX output went to separate `export-retry-independent-qa` directories. The run exited 0 with 1 passed in 14 seconds. The submitted focused run also passed 1 of 1.

The exact locked command still requires a post-integration run for closure. This approval covers the staged candidate digest.

## Evidence fingerprints

Artifact paths in the table are relative to `.artifacts/attendance-regression-recovery` unless shown under `docs/`.

| Evidence | SHA-256 |
| --- | --- |
| `docs/features/attendance-regression-recovery/plan.en.md` | `D2AD3E58F06EE39F07CE2FEDFEBFC542A80AE9A25A0E74C6552273429F3B9069` |
| `docs/features/attendance-regression-recovery/export-retry-test-evidence.en.md` | `4D39D7A5C0E316ACFA1024960D3EF8D7C51811D7211558F3C484B0F321325162` |
| `docs/features/attendance-regression-recovery/browser-test-qa.en.md` | `C06C3F9D65788351709E6706B6D1054F7C6A2D0E13A1C59285809BA8488DF4B9` |
| `docs/features/attendance-regression-recovery/workbook-test-qa.en.md` | `FFA50B3199220447D06F805CE3991F3BAD4B24F9FD8CCE7192DEB863D97179DE` |
| `docs/features/catechist-attendance-report-dashboard/test-lock.json` at review | `A78F81F19621E75FDEED6E572E7C685B70DB823D5041233846A12FCDACE9FA1A` |
| `export-retry/manifest.json` | `645B863E939B6A4759CF4406D646EB701E66A10A1FFA620D499608FC325373E2` |
| `export-retry/candidate.targets` | `770AE1628A0D464F9AB04E2C254B60FF8BAB60BD02BD0EB696516497829963C2` |
| `export-retry/focused-candidate.log` | `13AC0C27B1B208AD3A33F36E26E2CE00F623C5BC62F33C82107810D044DF6CED` |
| `final-integration/integrated-test.log` as read during the old-lock run | `632BAE8D1D36AE953342EF193DE9F63133696CDFD11B6F5D6769E444D9EF8981` |
| `export-retry-independent-qa/old-lock-failure-excerpt.log` | `3AD4C78E8287D48E1CABA6DB5C3FEBC4B42F186245B23BF06CBF4F1C029DA6` |
| `export-retry-independent-qa/compare-lock.cjs` | `7783822B98F124B3D2EBA474D30D36C6DC22E49B8344F4C88304D58516ABE17C` |
| `export-retry-independent-qa/compare-lock.log` | `E801F754181A6E3DF7AE4E21244F010021962EFFC0CB56D3B85680BBA6599D25` |
| `export-retry-independent-qa/focused-candidate.log` | `5EDB32940604FCE3E957C3A40DF5676E119AD98E9A7FE2E84661FF0F0550D8F1` |
| `export-retry-independent-qa/results/focused-candidate.trx` | `06B21E79E14D90883CF06D9CE0C3AF0DCC0432A13802362DFA31358E5E915DD5` |
