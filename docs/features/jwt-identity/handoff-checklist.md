# Checklist handoff for jwt-identity

Stage 5, Hard, Mixed profile, independent `qa-test-engineer`. Work in `D:/LongLe/Code/EYMManagement` at Git `4a45370bc2c23119a6cf62f9993ad8bc84384794`. Write only `docs/features/jwt-identity/checklist-report.md`.

Author contexts were `jwt_spec` (business), `jwt_plan` (design), and the coordinator (analysis and tasks). `jwt_plan_review` was the independent Plan approver. This QA context must be a distinct fresh project chat. Record the actual fresh chat reference in the report.

Review AC-01 through AC-08 and TC-01 through TC-07 against all tasks. Verify fingerprints, the scope and baseline manifest, and the repository's `CheckApprovals` command. Use PowerShell 7.6.11 at `C:/Users/Admin/AppData/Local/Temp/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe` if `pwsh` is not on PATH.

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

Apply the Checklist template. In addition to coverage, give an independent QA disposition of the existing Identity lock before shared test edits. The prior feature has a Converge PASS for its exact earlier state, and its lock currently verifies in this checkout. Its old opaque-specific assertions are explicitly superseded by the newly approved request. Decide whether the previous lock is historical for this change or remains active and needs a QA replacement at Test; give a reason and precise permitted next step. Verify the two pre-existing stale locks separately as appropriate and preserve their evidence. This Checklist does not approve the new executable candidate or any lock digest.
