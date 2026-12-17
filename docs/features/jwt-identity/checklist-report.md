Status: PASS

# Stage 5 Checklist for `jwt-identity`

Hard mode, Mixed profile. Independent `qa-test-engineer` review in the fresh [JWT Identity Checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:c59c3d812efba359e178f8785dd5b19aea12cdde5897bee17d6d6cc11076d8cb) project chat, Codex GPT-6.2 Sol Medium. Its opening assignment was the frozen handoff. The business author was `jwt_spec`, the design author was `jwt_plan`, the independent Plan approver was `jwt_plan_review`, and [Replace Custom Bearer with JWT Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/3ceaf972-fb23-494e-a1d3-8e0ed6b265a2) prepared Analysis and Tasks. This chat is distinct from those contexts. Hard Converge requires its own fresh chat.

## Input and baseline checks

- Checkout `D:/LongLe/Code/EYMManagement` at `4a45370bc2c23119a6cf62f9993ad8bc84384794`. The 16 frozen SHA-256 entries matched. Portable PowerShell 7.6.11 ran `workflow/scripts/Verify-Workflow.ps1 CheckApprovals jwt-identity` and `CheckMode jwt-identity` from the checkout root. Both exited `0`. The mode check returned Hard, phase Checklist.
- The verified business approval binds `2FA040CC12D7CAAA1B6DC6294703FFD6184AEF4C4D081853D7103D32D41AF890`. The verified independent Plan approval binds `52CE9BFB651E80D9C378B9C3DC6ADD153082F571B0D27E3167767287614C924E`. The English business spec still contains draft wording about pending approval. The later approval record binds the exact frozen wording and establishes the decision.
- The T1–T4 scope and before-state manifest have the same 13 distinct paths. All 11 existing paths matched their hashes in both the checkout and `.artifacts/jwt-identity/before`. `src/EYMManagement.Api/Security/AccessJwtSettings.cs` and `tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs` were absent in both. `git status --porcelain --untracked-files=all -- src tests` returned no entries.
- A scoped Graphify query located `CurrentActor` and `CatalogApiFactory`. Direct inspection confirmed the login-to-Identity and session-store flow, the current Administrator and catalog grant readers, the stable audit actor claim, and the pagination project's compile link to `CatalogApiFactory.cs`. `PersonCatalogTests` replaces the application clock, so JWT and session time need to follow the same DI clock as planned.
- The pinned JwtBearer package targets .NET 10 and matches the existing ASP.NET Core package version. Its handler invokes the session integration point after token validation. The pinned post-configuration explains why the named scheme must discard external metadata settings. These are design-feasibility checks. Runtime behavior belongs to later gates. [Package](https://www.nuget.org/packages/Microsoft.AspNetCore.Authentication.JwtBearer/10.0.16) · [Handler source](https://raw.githubusercontent.com/dotnet/aspnetcore/v10.0.16/src/Security/Authentication/JwtBearer/src/JwtBearerHandler.cs) · [Post-configuration source](https://raw.githubusercontent.com/dotnet/aspnetcore/v10.0.16/src/Security/Authentication/JwtBearer/src/JwtBearerPostConfigureOptions.cs)

## Criterion review

AC rows refer to `spec.business.en.md` and TC rows to `spec.technical.en.md`. Results assess the planned coverage. T1 owns executable coverage for each row. T2 owns configuration, issuance and authentication, T3 owns deployment notes and OpenAPI, and T4 owns locked execution, companion-suite verification and evidence for Converge.

| Source | Plan and tasks | Behavior to verify | Checklist |
| --- | --- | --- | --- |
| AC-01 | TC-01/02/04 · issue and authenticate · T1/T2/T4 | Existing account signs in, gets `200` and the three response fields with `Bearer`, `900` and `no-store`. Its issued credential authorizes a real permitted operation. | Pass |
| AC-02 | TC-01 · executable baseline · T1/T2/T4 | Compare generic failures for unknown, inactive, incorrect and locked accounts. Preserve lockout transition, recovery and absence of a returned credential. | Pass |
| AC-03 | TC-01/04 · issue and authenticate · T1/T2/T4 | Force session persistence failure and observe the existing safe service error, no credential and no committed session. | Pass |
| AC-04 | TC-02/03/07 · JWT validation · T1/T2/T4 | Exercise the header and rejection boundaries with an accepted control. Assert the generic `401`, bare Bearer challenge and absence of protected read or write effects. | Pass |
| AC-05 | TC-03/04 · session validation · T1/T2/T4 | Check session expiry, inactive session, inactive account and changed stamp separately, while the JWT remains within its lifetime. | Pass |
| AC-06 | TC-04/05 · preserve policy and audit · T1/T2/T4 | Check current Administrator membership and exact grants with the same credential after a committed change. Exercise overlapping grants, `403` and denied-state preservation, and stable account attribution on a real write. | Pass |
| AC-07 | TC-02/03/04/06/07 · cutover and rollout · T1/T2/T3/T4 | Retired opaque and external credentials are rejected. Existing sign-in restores permitted access. Restart or cross-host coverage and persisted-state checks protect existing accounts, roles, memberships, grants, catalog and audit data. | Pass |
| AC-08 | TC-01/02/04/06/07 · safe responses and diagnostics · T1/T2/T3/T4 | Inspect actual response, challenge and captured diagnostics across successful and failed paths. Verify the token claim contract and omission of sensitive data. | Pass |
| TC-01 | Login and committed issuance · T1/T2/T4 | Use the existing anonymous endpoint and Identity adapter. Check validation, lockout, response headers and fields, and the observable save-before-return failure path. | Pass |
| TC-02 | Credential format and lifetime · T1/T2/T4 | Confirm compact signed JWT, approved type, issuer, audience and canonical subject. Check distinct credentials from same-second sign-ins, exact NumericDate timing and expiry, and omitted claims. | Pass |
| TC-03 | Runtime registration and trust · T1/T2/T4 | Confirm exact trust and single-header policy through HTTP. Distinguish each JWT rejection from session rejection and verify exact `nbf` and `exp` boundaries with the shared clock. | Pass |
| TC-04 | Post-validation store and verified actor · T1/T2/T4 | Check byte-for-byte transport digest and expiry, active row and account requirements, required subject binding, storage failure mapping and the stable actor consumed by policies and writes. | Pass |
| TC-05 | Request-time authorization · T1/T2/T4 | Check committed membership and grant changes, exact keys, combined grants and safe `403` before protected operations. Verify stored audit attribution. | Pass |
| TC-06 | Startup trust and rollout · T1/T2/T3/T4 | Check host startup with valid and invalid settings, failure ahead of database initialization, ignored legacy trust and routing settings, and cross-host interoperability with one database and matching settings. Review runbook setup and cutover. | Pass |
| TC-07 | OpenAPI and diagnostics · T1/T2/T3/T4 | Verify the served Development document advertises HTTP Bearer with JWT and keeps login anonymous. Check clean startup and request diagnostics and fixed errors across representative outcomes. | Pass |

## Test intent and return stages

Blocking findings are absent for the frozen Checklist inputs. Stage 6 QA should check that TC-03's exact issuer and audience, including the trailing-slash case, token type, single-header rule and time boundaries are observable in the executable evidence. TC-04 needs independent session rejection checks and evidence for safe unexpected storage failure handling. TC-05 needs a same-session Administrator membership decision in addition to catalog grant cases, and TC-06 needs evidence that invalid configuration stops startup before the database is touched. These checks give specific effect to the approved criteria. Assertions about handler presence and duplicated format checks would add little evidence beside the HTTP, stored-state, and diagnostic results.

Review the actual baseline failure reasons and existing behavior passes, the exact test inputs, and the full configured API suite command from `workflow.project.json`. Keep the pagination suite as companion verification in T4 because the fixture is linked. Stage 6 may use tests that run against the existing application before the production package is added. The Stage 5 review used static inspection and read-only workflow checks.

## Independent disposition of shared test locks

**`identity-role-permissions` is historical for this change.** `CheckTestLock identity-role-permissions` exited `0` at the JWT baseline. Its reviewed digest is `EC3001BA7BADAAE9872D694FE51D8C6A9F43DAF9086104803368AE4A0232669D`. The prior round-3 Converge PASS closed that feature for its exact earlier snapshot, whose 55 stored file hashes and two explicit absences were independently verified. The matching shared test files establish the starting point for this gate. The approved JWT cutover explicitly supersedes the opaque issuance, digest and authentication-handler expectations. The prior lock belongs to the closed Identity snapshot, so this change needs no replacement under the old feature ID.

Stage 6 may now edit the four authorized acceptance files and add `JwtAuthenticationTests.cs` under the verified scope. Replace the superseded opaque-specific assertions and retain the existing Identity, authorization, persistence, privacy, migration and audit behavior protections. Preserve the old lock, its snapshots and its approval evidence as historical records. When the executable JWT candidate and baseline evidence are ready, independent QA must review the exact `PreviewTests jwt-identity` candidate and approve that digest before the coordinator records `LockTests jwt-identity`. This Checklist approves the coverage intent for Stage 6. Executable candidate and digest approval belong to the subsequent QA decision.

| Earlier catalog feature | Independent check before JWT edits | Disposition |
| --- | --- | --- |
| `academic-years-classrooms` | `CheckTestLock` exited `1` with `Locked test scope or content changed. Return to Test.` Seven recorded files already differed or were absent. | Pre-existing drift in its shared acceptance scope. Preserve the existing record. |
| `children-and-catechists` | `CheckTestLock` exited `1` with the same verifier result. Eight recorded files already differed or were absent. | Pre-existing drift in its shared acceptance scope. Preserve the existing record. |

## Verified input fingerprints

| Project-relative input | SHA-256 |
| --- | --- |
| `docs/features/jwt-identity/spec.business.en.md` | `54600B8AA6EAEAE0BC47B9C291BDB36ABA7BB32B69326314D5DCDF951C3EEFD8` |
| `docs/features/jwt-identity/spec.technical.en.md` | `721594845D0EA9D7087E8ADE6C90EE06C9486497FFC1488C0A566A59F4464E67` |
| `docs/features/jwt-identity/plan.en.md` | `54FCFD921387F52C1AE4955DF3D0744361C846E294CDDAA0ED5865A1CB3E644B` |
| `docs/features/jwt-identity/approval-business.json` | `CDB56E8F9DDB61D291623C3185750EFC3E6EBE3CDBD2F6CCE986891B8F236079` |
| `docs/features/jwt-identity/approval-plan.json` | `DD23D572DF1318568C7CEA5E7525E141ED53ECEB9658F745079FBAA745C1CC92` |
| `docs/features/jwt-identity/analysis.md` | `2A65268FDA15FB89D865A11F28FC3911665570B12647978C9281DDFA29598A95` |
| `docs/features/jwt-identity/tasks.md` | `094B5BAAF83AA98C16FBF8C8CC5ABA1D7D6C33A964EA236DF478B82088279A80` |
| `docs/features/jwt-identity/before-state.manifest.json` | `12B3460A05BA875DD019155AF92448CBE737034E9C9799740C0AC1DCA0DCD973` |
| `AGENTS.md` | `221B957665EDA1147AC56E907CA52244AC1205A9C5B84007ACEAE5497139E1FA` |
| `workflow/modes/HARD.en.md` | `BAF0B82F82B6D8242B6CDC07327B922F6B73A0893B60182CCCD05508FC58C9ED` |
| `workflow/PROFILES.md` | `F76CCEE73B03B9D29B52F512DB91CDD27232D519E6E11C5EAC35E1EF215E741C` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `.agents/skills/csharp-api-template/SKILL.md` | `B3777DC85FB6FE4B6532B5C0395CDE0234811A9FADB93ADCEB910C85290EB2DA` |
| `workflow.project.json` | `4B2B269BEFF249CA724DB8C79840B6D3111B5D253AF0FB10EA9E75510061FE76` |
| `docs/features/identity-role-permissions/test-lock.json` | `CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431` |
| `docs/features/identity-role-permissions/converge-report.md` | `B78FFACACDD0F390EDC5A606506F4676D188A42E97F88C2E5490FC27F28EAB6B` |
| `docs/features/jwt-identity/handoff-checklist.md` | `4E7CD499C525E7659D42F7E2DCBB059421DD3BCFA1D427B255EC637915F8ACA5` |
| `docs/features/jwt-identity/workflow.json` | `EA9116113C36E75672B5E982D7F2B1409604ABB255C38385EB1209A483756C6F` |
| `docs/features/jwt-identity/routing.md` | `E41F624377FBAC2888333D9E7BDEEA74718398685072EB004F14C4B376C12287` |
| `docs/features/identity-role-permissions/after-state-round-3.manifest.json` | `61123FC2D9C4960322864F1D595A341E8097F3F13A514C07A9EB7E3043A559EB` |
| `docs/features/academic-years-classrooms/test-lock.json` | `3C88A8417962A9C4851237C54476F1FCC664BBF5A65260C7DF2EF7407DCA296A` |
| `docs/features/children-and-catechists/test-lock.json` | `8B9E02B5FAE16C75A232AAE97B065468946D5C2041E5E19C0D68C566148F58C7` |
| `.codex/agents/qa-test-engineer.toml` | `BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689` |
| `.agents/skills/spec-driven-workflow-mixed/SKILL.md` | `1D51D1324E4BDC16DA880AE4A3F3F2ED32FB24086E262DC1B3AF8A84FF9E3DF0` |
| `.agents/skills/csharp-api-template/PLAN.md` | `CD6F3646259EA9DDC3ED4996804ECE89AFE1943B607B35F214BD329ADBA7C5C5` |
| `.agents/skills/csharp-api-template/references/eymmanagement.md` | `B805C54F71207135363D7851950D6F2EC258E9DF1FB8F91E10BF3882F7F5C30F` |
| `MAP.md` | `DBFB56A2C42465F7180500C26EA17FB2F77731333F78BBA29A5682F8A28C78B7` |
| `workflow/WORKFLOW.en.md` | `AA03AD6C127B7376B610CADC62D33608BE9F1AE057976D177890228BC0F6BAEE` |
| `workflow/SKILLS.md` | `2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F` |
| `workflow/scripts/Verify-Workflow.ps1` | `49A8DC54DA699C97AEC776ACC55E64FEA3286BB1C10FC2DBDE3BEEA2BAAD3776` |
| `docs/context/technical/README.md` | `AC9D55FD7C892129BEDD5B2748B3A89BEB7EC76B5766BFEB8D58FC46A496ED9D` |
