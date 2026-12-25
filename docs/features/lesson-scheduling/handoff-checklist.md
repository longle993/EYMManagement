# Checklist handoff — lesson-scheduling

**Stage 5** · **Mode** Hard · **Profile** Codex · **Role** `qa-test-engineer` · **Output** `docs/features/lesson-scheduling/checklist-report.md`

Checkout `D:/LongLe/Code/EYMManagement`, source baseline `49b0117995018aa88fd7ccf42d583bd6f462d0c9` with the scoped workflow changes fingerprinted below. Coordinator `/root`, specification author `/root/specification`, Plan author `/root/tech_lead_plan`, and independent Plan approver and Analyze/Tasks author `/root/plan_approval`. The coordinator assigns this handoff to a distinct fresh project chat. The Codex CLI reference is recorded in `.artifacts/lesson-scheduling/checklist-chat-ref.txt` at dispatch. Confirm the reference in the report. The receiving chat must be independent of the authors and coordinator.

## Frozen inputs

| English path | SHA-256 |
|---|---|
| `docs/features/lesson-scheduling/spec.business.en.md` | `62A04C6924E4047FCB77F36A61B8477E7943D987F2077324BE047CA7664C7145` |
| `docs/features/lesson-scheduling/spec.technical.en.md` | `FBF31AC753DD7E9677514F1523CB80053F7023134E508A2F5DBD6045B2BE9765` |
| `docs/features/lesson-scheduling/plan.en.md` | `64975681A13071F8944AABA2F27A163DED944164DA832D51506F319ECC202E95` |
| `docs/features/lesson-scheduling/approval-business.json` | `9D866826D4F04BF193822E7A66E7476860FDADB7A2F95EE8266B3D29F69A1D61` |
| `docs/features/lesson-scheduling/approval-plan.json` | `C6C56D482313A82671AAA859621BF45FD2C932C3BCBB2C986E53C55CEBFC4755` |
| `docs/features/lesson-scheduling/analysis.md` | `E5184D1755352D663675B69E0877C03EE49581EF235C31380AAD912620EF44AF` |
| `docs/features/lesson-scheduling/tasks.md` | `D2BC17A8A82ED7692668EA8FC43EC16879F7939C0A9938C3730591EDC5276311` |
| `docs/features/lesson-scheduling/before-state.manifest.json` | `C53830F8DFB0E01BA8D1A0AAA9569EB47A2093A5BA9B419DEBCD0BEC042E73ED` |
| `workflow.project.json` | `3D6FE921E921B1F502D2C396AEB179777EACF1FEB575ADD365E3D7A9FBC141BF` |
| `workflow/scripts/Verify-Workflow.ps1` | `640614B3B1753D32638F91C54993B78670C183ECED91D80C88546A3CFE373F79` |
| `workflow/README.md` | `05C1E680735153322CDC05733834FE8CDE1F288E3EA5171AFCC334F9DFE7D4FA` |
| `AGENTS.md` | `31618AE395262F9DA5A65413127D0C77217A43EF72EF6AF2C9B77AFC8A9EB536` |
| `MAP.md` | `DBFB56A2C42465F7180500C26EA17FB2F77731333F78BBA29A5682F8A28C78B7` |
| `workflow/WORKFLOW.en.md` | `47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E` |
| `workflow/modes/HARD.en.md` | `1A0DA52DCB08AAACC6506839259638A90CE882C53B881AD107F0FA6779999C73` |
| `workflow/ROUTING.en.md` | `43259AC0630085B90E345FCA7E7CF04F21C54D0D3D05FDDFD032D36BF2523FA8` |
| `workflow/PROFILES.md` | `1F8C4480E3858A8F9873CD7A3542733764CBE608734E6DD54CBC2C719AAE3776` |
| `workflow/SKILLS.md` | `2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F` |
| `workflow/templates/handoff-checklist.md` | `AC3A843D3FA5AB71EFD07340948C26088DB9020C6E4187FF60512810E47709B6` |
| `.agents/skills/spec-driven-workflow/SKILL.md` | `189589818DB78AAB75E013F6B643338099477DE5CD34EEEA0FAE418BC71C1040` |
| `docs/context/technical/README.md` | `699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7` |
| `.agents/skills/csharp-api-template/references/eymmanagement.md` | `E33BF6A809B10AEAEDAE4064F99B68B5444D4B8490DFB04E2EBDC5046F20C241` |
| `Directory.Build.props` | `153C033462CECFE3BA1448E9D1968831CF2C0A4F5D7D4EF9191F1A3CE16F0929` |
| `global.json` | `03F3CF557E31930EDED970CB9DB2562C493970255CA800D8C9AA4630F7027BDD` |
| `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs` | `AA81EBEAE1D8624A222183ECA4FCB7542834F2479AE01294C00C16EAE4BA5254` |

Review AC-01, AC-02, AC-03, AC-04, AC-05, AC-06, AC-07, AC-08, AC-09, AC-10, AC-11, AC-12, AC-13 and TC-01, TC-02, TC-03, TC-04, TC-05, TC-06 individually.

The workflow owner reported successful synthetic `PreviewTests`, `LockTests` and `CheckTestLock` regression checks for exact case selection and mismatched-case fallback, complete replacement of the shared scope, directory membership, the shared helper, `obj` exclusions and invalid maps or selected entries. The four existing lock checks for `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export`, and `jwt-identity` passed. Those checks exercised the verifier. No predecessor application test command was run.

## Independent Checklist assignment

Verify the frozen paths and run `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action CheckApprovals -FeatureId lesson-scheduling`. Check clarity of the approved specs, technical feasibility, blast radius, task coverage, and meaningful verification intent for each criterion. Verify the proposed tests can exercise normal API startup, exact grants, recurrence and full precision, tracked updates, rollback, coherent committed reads and independent-host contention. Require direct state evidence where HTTP alone cannot prove the invariant.

The user has authorized only new scheduling test authoring and execution. The reviewed dedicated command is `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts`. Creating the test project is a later Test task. The shared fixture is linked into that project and fingerprinted. The four predecessor lock fingerprints are checked independently of their runner commands; the existing tests are out of scope. Historical migration and vocabulary assumptions that may fail with the changed app are identified in Analyze. This execution decision supersedes broader regression and old test updates described in the frozen Plan.

Write `checklist-report.md` starting with `Status: PASS` or `Status: FAIL`, the actual fresh chat reference, the author references and verified input paths with hashes. Include the criterion table with source, plan/task coverage, meaningful behavior to verify, and result. For blocking issues, record the evidence and the stage to return to. The coordinator advances only after a passing report for the frozen inputs.
