# Stage 8 Converge — Identity and role permissions, round 2

**Verdict** `FAIL`. CONV-01, CONV-02 and CONV-03 are resolved. CONV-04 blocks Converge because the newly effective registration guard can emit a stack trace to startup logs.

## Review scope

Independent Codex GPT-6.2 Sol Medium review in a fresh context using `spec-driven-workflow-mixed` and `thermo-nuclear-review`. The reviewer had no role in authoring the implementation or its corrections. [Implement Identity and role permissions](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A1fddd9a8-c4a6-40ea-9dc5-a2425d2dbdf0%3Adelegate-task%3A321bc847-b567-4fd5-ba43-cc24b48fbcb9) · [Fix Identity Converge findings](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A83fec79c-1f1c-479a-9738-93fc6fe4d7d3%3Adelegate-task%3Ac0581cbb-2bf3-4b57-881a-c7fc45de43f7).

Compared four paths with `git diff --no-index` between the frozen round 1 and round 2 snapshots under `.artifacts/identity-role-permissions/`. Both snapshots validated against their respective 57-entry manifests at base revision `6a6369124625cf52ec6993b0f51e0885b71cba69`. Each has 55 present files and two explicit absences. The full round 2 manifest matched the checkout and the tracked and unignored change inventory under `src` and `tests`. A scoped Graphify query returned retired catalog authorization symbols, so current call chains were checked directly against source. [Round 1 review](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/converge-round-1.md).

| Reviewed path | Round 1 SHA-256 | Round 2 SHA-256 |
| --- | --- | --- |
| [Program.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Program.cs) | `28D3B3705F3D80ED83731D4A47D5548F3F112D22DACB9A82602574DEAD8EFF57` | `A5979EBDB433384887E74F361EFABB48F334BD97FDEE9CDA999B72DA8C27F818` |
| [AccessAuthorization.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Security/AccessAuthorization.cs) | `57844EA23D2F26A38AD5AA8EAAC6A51C990F3EBAA976F503C287018BD76C6D50` | `BC56CDE5582B2A9643F82B784F2BB88DCFFF822A1B7615047830182BCB78D37E` |
| [AccessUseCases.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Application/Access/AccessUseCases.cs) | `F75611FF1D8618F249A04D232B5FE458DEC7A3B9B912101DD64EB4CB13CA2D50` | `3136C5C1D2AD0F8B8BC70DAAF575605108DEFF2ABE5500E6DF96E992309CB927` |
| [AccessSessionStore.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs) | `0C3BB0DC8C1AE6BA24181AD3BFA7B2E0F8647FF66D02CF9FF02F38F42825CF98` | `63412FB49EC110B329A3A866B318B8DD10D221C6207C8BF33DF5FB2EB4C0EE42` |

## Approvals, QA lock and test evidence

Portable PowerShell 7.6.11 ran `CheckApprovals` and `CheckTestLock` before and after verification. All four invocations exited 0. The records bind the English business approval digest `E073C4DCF24349F7F01CD53AD5C11A908B6034ECB78FFF02EAA437EAC09A6B02`, independent Tech Lead plan digest `23D124E6D9AB135A3D0B27FC43328FC3F671E6439C815F709D894C3B0B963AEC`, and independent QA candidate digest `EC3001BA7BADAAE9872D694FE51D8C6A9F43DAF9086104803368AE4A0232669D`. The coordinator conversation shows the English candidate digest and subsequent user approval at positions 38 and 43, the independent plan approval confirmation at 57, and the QA lock creation and confirmation at 101–102. [Check ASP.NET Core Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/a96f8698-2546-49df-85a7-520651b4eeb5).

Independently ran the locked command from the project root on .NET SDK 10.0.405. The complete round 2 snapshot and checkout matched the manifest before and after the run.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

Exit **0**. **465 passed, 0 failed, 0 skipped** for `EYMManagement.Api.Tests.dll` on net10.0, duration **3 m 40 s**. The counts match Stage 7's recorded result. [Stage 7 round 2 evidence](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/implementation-evidence-round-2.md).

Rebuilt and ran the existing focused defensive host in Release against the round 2 checkout. It exited **0** and matched the recorded outcomes. Its route-guard checks use synthetic, inert route metadata without serving those routes. HTTP checks ran against the corrected host with a dedicated local SQL fixture. The harness reported fixture cleanup. Relevant output appears below as behavior summaries.

## Prior findings

| Finding | Status | Verification |
| --- | --- | --- |
| CONV-01 | Resolved | `Program` passes the route builder's data sources after both feature groups are mapped. The focused run found 34 mapped feature routes (28 catalog and six access) and zero feature routes in the early DI composite. The validator accepted the mapped sources and refused the empty composite, synthetic anonymous catalog metadata, missing catalog permission metadata, and login without anonymous metadata. The production validator uses the same rejection branch for protected administration metadata. [Program.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Program.cs:83) · [AccessAuthorization.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Security/AccessAuthorization.cs:34) |
| CONV-02 | Resolved | Authentication's session lookup now requires an active session row in addition to the active account, expiry and security stamp checks. The focused run confirmed 200 with the current session, 401 `unauthenticated` when only that session became inactive, then 200 with the same session after restoration. [AccessSessionStore.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs:31) |
| CONV-03 | Resolved | The null-safe property patterns reject absent and null fields before format checks or persistence. Focused login, registration and role creation cases returned 400 `validation_failed`. A mismatched JSON property returned 400 `binding_failed`. The catalog still deserialized empty and null-field JSON and classified an invalid bound body as 400 `validation_failed`. [AccessUseCases.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Application/Access/AccessUseCases.cs:38) |

The focused cases for rejected access fields, a separately inactive session and invalid registration metadata run outside the QA lock. The locked suite exercises successful host startup with the registration guard enabled.

## Criteria

Round 1 evidence supplies the original path and test mapping. The full locked rerun confirms those cases on round 2. The rows below call out the additional focused checks and the remaining gap.

| Criterion | Result and evidence |
| --- | --- |
| AC-01 | Pass. Fresh migration, bootstrap, 23 grants and working administrator sign-in and access. |
| AC-02 | Pass. Restart preserves credentials, memberships and grants. |
| AC-03 | Pass. Registration yields a sign-in-capable account with empty membership and denied catalog access. |
| AC-04 | Pass. Locked invalid, duplicate and unexpected-field cases plus focused missing/null registration fields. |
| AC-05 | Pass. Committed digest, usable bearer, expiry, no-store and failed-commit cases. |
| AC-06 | Pass. Locked generic credential rejection and lockout cases plus focused missing/null credential validation. |
| AC-07 | Pass. Locked authorization cases across all five administration operations and focused inactive-session rejection through the shared authentication handler. |
| AC-08 | Pass. Locked creation, case-insensitive uniqueness and explicit assignment plus focused role input validation. |
| AC-09 | Pass. Idempotent and concurrent assignments and grants, and repeated revocation. |
| AC-10 | Pass. Generic rejection of unknown targets and keys with persisted state preserved. |
| AC-11 | Pass. Exact-key isolation across 28 catalog operations. |
| AC-12 | Pass. Locked missing, duplicate and unrecognized permission checks, plus focused registration guard verification. |
| AC-13 | Pass. Protected requests challenge anonymous callers and retired external credentials. |
| AC-14 | Pass. The current session observes grant removal and restoration. |
| AC-15 | Pass. Overlapping grants hold across hosts until the last grant is revoked. |
| AC-16 | Pass. Administrator catalog grants are evaluated independently of administration membership. |
| AC-17 | Pass. Legacy audit attribution and authenticated write attribution. |
| AC-18 | Pass for request errors. Locked cases check fixed problem messages, correlation and sanitized logs. Startup diagnostics are tracked under TC-06. |
| TC-01 | Pass. Locked additive migration, populated upgrade, bootstrap concurrency, rollback and retry. |
| TC-02 | Pass. Locked Identity, lockout and committed issuance cases plus focused missing/null field validation and binding classification. |
| TC-03 | Pass. Locked administration route policies, exact targets and idempotent writes plus the focused active-session and field checks. |
| TC-04 | Pass. Locked catalog authorization cases and verified startup validation over the actual mapped sources. |
| TC-05 | Pass. Locked current committed grant behavior across hosts, roles and revocation. |
| TC-06 | Gap. Request diagnostics and audit checks pass. The startup registration guard escapes the fixed-message exit path. See CONV-04. |

## New blocking finding

### Security

- **CONV-04 · Medium · RED FLAG · Return to Stage 7.** A route registration rejection throws `InvalidOperationException` out of the application's entry point. The newly effective call in `Program.cs` runs outside the guarded startup block and before `app.Run()`. The request problem middleware has no opportunity to handle it. The .NET host writes the unhandled exception and stack trace to standard error, which deployment hosts can collect as startup logs. The focused output verifies the validator throws on rejected metadata. The startup diagnostic finding is based on static control-flow inspection. Handle the registration failure with a fixed startup diagnostic and a nonzero exit before listening. Verify failure handling without publishing exception text or stack frames. [Program.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Program.cs:83) · [Guarded startup block](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Program.cs:40) · [AccessAuthorization.cs](/D:/LongLe/Code/EYMManagement/src/EYMManagement.Api/Security/AccessAuthorization.cs:57) · [Converge red-flag rule](/D:/LongLe/Code/EYMManagement/workflow/WORKFLOW.en.md:76).

## Verified fingerprints

| Input | SHA-256 |
| --- | --- |
| [handoff-converge.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/handoff-converge.md) | `3D5FE4910249D6C0AD9571D949B62B20369D1B8A1CDA52EE51D7FF22A0D8B9A6` |
| [spec.business.en.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/spec.business.en.md) | `79E3C98CDAA6429C25350F105C09869B4F88183A7DF413BA20D7E8241F09652E` |
| [spec.technical.en.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/spec.technical.en.md) | `869E1763BC586AD4FFC03A7791C7D75A9D3F286E3EDD2D7DC47D070F1DA24027` |
| [plan.en.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/plan.en.md) | `9394EB8AD7BA7F618DBC1584492DE00B7E59AE17358C1304D9601FC3E807D2F6` |
| [analysis.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/analysis.md) | `158AF629D9520D5FBA2646BDDEBDFE520D9058F93EB8BEE1B3D94BEA17572470` |
| [tasks.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/tasks.md) | `A11859B152C6F711F9A66814B5C9E7447EF8737C78F01CCC0582370170F37909` |
| [approval-business.json](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/approval-business.json) | `04558A14309EE79993745FAD4044F43A3AC9D6245A8039A471F3B49F30AD6D7C` |
| [approval-plan.json](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/approval-plan.json) | `C9A8211A0DADF99C8E0D5CC54BCCA46BFED3860F0C2632205E26E324D6B37BD9` |
| [checklist-report.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/checklist-report.md) | `6426AC007B6C590E25021AE947E8FF54FAC28038CC3B3747EB255A9F82B85FB6` |
| [test-lock.json](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/test-lock.json) | `CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431` |
| [test-evidence.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/test-evidence.md) | `FDD3A87AFD3E7AE22BE928AE607756C6D4C86785B8833B12E0E37AAE1096E959` |
| [implementation-evidence.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/implementation-evidence.md) | `F554D91516D3F3951FB5751A3FB6B64BB006A96C7EFC95F4E239D3D8899DD972` |
| [before-state.manifest.json](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/before-state.manifest.json) | `B3A0A4ECED46BF50A0DEF100510F825C026F11C90E795E8935152782B839B637` |
| [after-state-round-1.manifest.json](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/after-state-round-1.manifest.json) | `6B45A4B353ABF4C0B2F1B8EE8BF29D1291F9C08C371B38210614C0091D062327` |
| [thermo-nuclear-review/SKILL.md](/C:/Users/Admin/.codex/skills/thermo-nuclear-review/SKILL.md) | `5091011C4490932D40658AE958FB55B9AACA8E2BBA5196860295AB945180E434` |
| [converge-round-1.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/converge-round-1.md) | `F370088B4D3008BD558A988ADBF1ED500BBC982C616D42500974D0CBC41780D5` |
| [after-state-round-2.manifest.json](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/after-state-round-2.manifest.json) | `1A658643CE1984EC56E25C25F5702D82243A8AACE14B4275D09043D90070C9F7` |
| [implementation-evidence-round-2.md](/D:/LongLe/Code/EYMManagement/docs/features/identity-role-permissions/implementation-evidence-round-2.md) | `22780FE257EF03A02DA22EFB13F5792A09E2AC8C53256F96F72984AD46151E41` |