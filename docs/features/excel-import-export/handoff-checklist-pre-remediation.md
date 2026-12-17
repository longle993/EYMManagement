# Checklist handoff â€” Excel Import and Export

Stage 5, Hard mode, mixed profile. Use independent qa-test-engineer with GPT-6.2 Sol Medium in a fresh project chat. Write only docs/features/excel-import-export/checklist-report.md.

Checkout: D:/LongLe/Code/EYMManagement. Base Git revision: 4a45370bc2c23119a6cf62f9993ad8bc84384794. Use the before-state manifest's exact byte baseline for all 67 paths; it includes unrelated working-tree edits on overlapping paths. The fresh QA chat must record its own identity. The coordination thread is 21bc8cb0-47be-4370-bb5b-117f3110dbb3. The business specification, technical plan, and analysis/tasks were authored under separate delegate contexts whose assignments are described in routing.md; see approval-plan.json for independent Stage 2 decision provenance. No Excel tests or production code have been written.

Verify the following frozen input hashes, verify manifest contents and archived originals, and run CheckApprovals. If pwsh is absent from PATH, use PowerShell 7.6.11 at C:/Users/Admin/AppData/Local/Temp/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe.

| Input | SHA-256 |
| --- | --- |
| `docs/features/excel-import-export/spec.business.en.md` | `641173BD507F553CBAED396FB7E52BF4448633253B21B5A95C90F96B001A94CA` |
| `docs/features/excel-import-export/spec.technical.en.md` | `AF664BC3CCF607794E753B85D9A3CAFC518622449DBA95098E3ABC0810B07AEC` |
| `docs/features/excel-import-export/plan.en.md` | `EFD2600BC71760C724750CDF05F64CE39369C8173990B17EF40D2731F9288BAF` |
| `docs/features/excel-import-export/approval-business.json` | `D5AC8D7DBCD12DA6B22F1665253BDEABDD69472713BE3376FCD9F8CB1643BD20` |
| `docs/features/excel-import-export/approval-plan.json` | `DD0EECDD3AAFC875291E7F680B8C22F1B46124766C938E72CD95234E96155137` |
| `docs/features/excel-import-export/analysis.md` | `F8D39D42D4D03B75A7FDD38F9F2852687175B9481C44E7DEC2A9B4F1ECD765D6` |
| `docs/features/excel-import-export/tasks.md` | `6149F5DF0E1011734A524E5E2C57420178692AFB7B36B1F9A97C8C0A60518913` |
| `docs/features/excel-import-export/before-state.manifest.json` | `AEBF805A481F9EA45991BDF6F8A44E790996D0C9ECBDE623BD6A15FBF7C23466` |
| `docs/features/excel-import-export/routing.md` | `E4ADD03E21C84809690F9AB83E1AD08DB0BE30C32FA41B8302B4B3C117906DAD` |
| `AGENTS.md` | `221B957665EDA1147AC56E907CA52244AC1205A9C5B84007ACEAE5497139E1FA` |
| `workflow.project.json` | `4B2B269BEFF249CA724DB8C79840B6D3111B5D253AF0FB10EA9E75510061FE76` |
| `workflow/modes/HARD.en.md` | `BAF0B82F82B6D8242B6CDC07327B922F6B73A0893B60182CCCD05508FC58C9ED` |
| `workflow/PROFILES.md` | `F76CCEE73B03B9D29B52F512DB91CDD27232D519E6E11C5EAC35E1EF215E741C` |
| `workflow/SKILLS.md` | `2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `docs/context/technical/README.md` | `AC9D55FD7C892129BEDD5B2748B3A89BEB7EC76B5766BFEB8D58FC46A496ED9D` |
| `.agents/skills/spec-driven-workflow-mixed/SKILL.md` | `1D51D1324E4BDC16DA880AE4A3F3F2ED32FB24086E262DC1B3AF8A84FF9E3DF0` |
| `.agents/skills/csharp-api-template/SKILL.md` | `B3777DC85FB6FE4B6532B5C0395CDE0234811A9FADB93ADCEB910C85290EB2DA` |
| `.codex/agents/qa-test-engineer.toml` | `BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689` |
| `docs/features/jwt-identity/workflow.json` | `B59E21C7C0603CA3EA13EDFDF062B60A450AB6B4E26900BC21C503ED02B84824` |
| `docs/features/jwt-identity/test-lock.json` | `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9` |
| `docs/features/jwt-identity/converge-report.md` | `424E77AAD3970D9D0BE2F3B4AE4D15E6D648F413733D34DBE714017E947F85BB` |

| `docs/features/excel-import-export/checklist-report-round-1.md` | `F76F80F7D666A47F96CEBE0A6D50F1E67BEB52589B71E28C4F2380BA42060A18` |

| `docs/features/excel-import-export/checklist-report-round-2.md` | `D3402084807FA7E0F496320255D272F0678AD245F7326D5A54BFACC643216935` |

Apply the Checklist template. Review AC-01 through AC-16 and TC-01 through TC-09, including the latest-migration versus historical-target regression tests, red test intent, CLI/fixture feasibility, Excel compatibility evidence, file ownership, and protected baseline. Independently determine whether the currently valid jwt-identity lock is historical for this feature or remains active. It covers the Acceptance directory and test project and will be affected even by additions. If it remains active, state how its owning QA/Test gate must approve a replacement before shared inputs change. Preserve the prior snapshot and lock record. The academic-years-classrooms, children-and-catechists and identity-role-permissions lock checks already reported scope/content drift before this feature began. Do not change those records. This Checklist does not approve a new executable test candidate or new lock. Write the exact PASS or FAIL verdict and concrete next step in the report.

## Round 2 focus

Verify the EXCEL-CL-01 correction only, retain the earlier coverage findings, and confirm whether isolated Test authoring can proceed while the owning JWT QA successor remains required before shared promotion. The coordinator's isolated checkout is C:/Users/Admin/AppData/Local/EYMManagement/excel-import-export-worktree. Verify the prior JWT lock in both checkouts using the workflow verifier and verify the same scoped baseline in staging. Do not approve any replacement candidate in this Checklist.

## Round 3 evidence correction

Round 2 accepted the staging correction in substance and returned EXCEL-CL-02 solely because two input hashes were stale. Verify the corrected table and confirm the prior independent coverage and isolation conclusions. This handoff authorizes no implementation or replacement lock.
