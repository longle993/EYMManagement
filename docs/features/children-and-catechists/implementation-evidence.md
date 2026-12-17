# Implementation evidence — Children and catechists (Stage 7, Converge Round 3 candidate)

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Converge Round 2](converge-round-2.md) · [Round 3 test evidence](test-converge-round-3-evidence.md) · [Round 3 QA decision](test-converge-round-3-qa-report.md) · [Test lock](test-lock.json) · [Round 2 manifest](after-state-round-2.manifest.json) · [Round 2 implementation evidence](implementation-evidence-converge-round-2.md)

**Status: green, Round 3 candidate.** Resolves CAC-R1-001 and CAC-R2-001. The exact configured full command exits `0` with 471 passed, 0 failed, 0 skipped. Prior comparison: Round 2 final was 462 passed of 462; the Round 3 RED run against the Round 2 mapper was 462 passed and 9 failed of 471.

## Change

One production file: `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs`.

**CAC-R2-001 (session language).** Every catalog write enters `BeginWriteAsync`. The writer-gate command is now one parameter-free batch with a fixed compile-time literal (no interpolation, no external input) that runs `SET LANGUAGE us_english` before the application lock and before any lookup, inside the write transaction. The former `@resource` parameter was removed because a parameterized command runs through `sp_executesql`, which restores SET options on return. The connection's initial language is untouched, so the French fixture still validates a French initial connection and the write session is normalized. Connection pooling resets the language on reuse.

**CAC-R1-001 (exact identity).** The regex is gone. Classification uses each `SqlError` own number and own message (not the concatenated `SqlException.Message`), and keeps the existing deadlock, lock-timeout, custom 51001/51002, cancellation and disappeared-row handling.

- 2627: after the fixed prefix `Violation of PRIMARY KEY constraint '` or `Violation of UNIQUE KEY constraint '`, the identifier is the text before the full boundary `'. Cannot insert duplicate key in object '`. The boundary must occur exactly once at a start offset of at most 128 UTF-16 characters (the legal identifier maximum).
- 547: after the fixed prefix `The DELETE statement conflicted with the REFERENCE constraint "` (parent delete) or `The INSERT statement conflicted with the FOREIGN KEY constraint "` (assignment insert), the identifier is the text before the full boundary `". The conflict occurred in database "{current database}", table "`, with the same exactly-once and 128-character bounds. The database name is the connection's current database, so no schema name is hard-coded.
- Zero or multiple candidate boundaries, a wrong prefix, or an unknown database yield no name, and the failure stays the generic `500 server_error`. No candidate is chosen because it follows punctuation or appears in a later field.
- Names are compared ordinally and exactly. Mappings are unchanged in meaning: `PK_CatechistAssignments` with an Added assignment gives `duplicate_assignment`; each assignment FK and the year/division FKs on a DELETE statement require their own Deleted parent type for `resource_in_use`; the two assignment FKs on an INSERT statement with an Added assignment give the `classroomId` or `catechistId` field error. The legacy year and division mappings are preserved.

**Grammar evidence.** A disposable LocalDB probe (database created and dropped, nothing persisted, no raw text recorded here) confirmed on the real server: native `us_english` 2627, 547 INSERT and 547 DELETE text follows the grammar above; identifiers are not escaped, so a legal name embedding quotes, punctuation or the full boundary appears verbatim; and under `SET LANGUAGE French` the same errors use localized wording and guillemets, which is why the session is normalized rather than parsed per language. An FK whose name embeds the full 547 boundary produced two candidate boundaries and is classified as unknown by the exactly-once rule.

## Tested state and lock

- Lock `test-lock.json` SHA-256 `8B9E02B5FAE16C75A232AAE97B065468946D5C2041E5E19C0D68C566148F58C7`, identical before and after the run. `CheckApprovals` and `CheckTestLock` (portable PowerShell 7.6.11, `$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe`) passed with exit `0` before editing and after the full run.
- All 45 manifest paths were hashed against `after-state-round-2.manifest.json`. Exactly two differ, both expected:
  - `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs`: `E816EE1F2B0DCDEBB851E99B469C44D5A4FF7D0E45ED6A3CDF6DE93B4D75D292` (was `58B9F3A7C6CAA2A4ECA4A6D4476C1607CB426546B2864B629C62C177505DAAAD`)
  - `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs`: `5ABC67C24E3CCE12A209BA352261F4275E9562E0EFCDA93D19C9D35F870529C5` (the QA-approved Round 3 candidate, unchanged by Stage 7)
- Aggregate of the 45 `path hash` lines (UTF-8, LF-joined, manifest order): `8781EFBD87B6408490FC8BEAC94DD43F1545430E2545CEFD86997882CD1CF34E`.
- Round 3 test evidence file SHA-256 `98BEBF46364F175BB4F473882A415CFD94F14F5B5E96D368CE6FCED0A84980E1`, unchanged.
- No test, config, lock, Git state or other source was changed; no commit or push. `git status --short` reports 63 entries, as before.

## Exact full command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`

Result: exit `0`; `Passed!  - Failed: 0, Passed: 471, Skipped: 0, Total: 471, Duration: 1 m 45 s - EYMManagement.Api.Tests.dll (net10.0)`. Wall time including build 2 m 0 s. The only build warning is the pre-existing `CS8631` at `HttpContractTests.cs(358,13)` in unchanged locked code.

| Run | Result |
| --- | --- |
| Round 2 final | exit `0`, 462 passed of 462 |
| Round 3 RED, Round 2 mapper | exit `1`, 462 passed, 9 failed of 471 |
| **This run, Round 3 mapper** | exit `0`, 471 passed, 0 failed |

## Blocker evidence

| Blocker | Locked tests that were RED and are now green |
| --- | --- |
| CAC-R1-001 | Unique constraint whose name embeds the pair key and quote framing returns the generic 500 (was 409); foreign key embedding the classroom key and quote framing returns the generic 500 (was 400). Both still assert the provider signal (2627 or 547), no diagnostic or ID leakage and unchanged durable state. The earlier suffix near-match cases and positive mappings still pass. |
| CAC-R2-001 | All seven French configured-session cases (duplicate pair 409; both assignment insert FKs 400 with field; both assignment parent deletes 409; legacy year and division deletes 409) now return their catalog outcome instead of 500. |

Limit: the locked tests cover embedded-quote framing; the full-boundary-inside-identifier and multiple-candidate scenarios were verified by the scratch probe and the exactly-once rule, not by a locked test. QA may wish to add one in a later round.
