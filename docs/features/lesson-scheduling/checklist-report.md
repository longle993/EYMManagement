Status: PASS

# Independent Checklist — Lesson scheduling

- Stage 5 · Hard · Codex · `qa-test-engineer`
- Fresh Checklist project chat `01a2994d-1e4f-7ad3-80a0-3e14d902d6e7`, from `.artifacts/lesson-scheduling/checklist-chat-ref.txt`. Coordinator chat `01a29930-20c1-74e0-aadf-7ec210615553` (`/root`). This Checklist chat is distinct from the coordinator and author contexts.
- Specification author `/root/specification`, Plan author `/root/tech_lead_plan`, independent Plan approver and Analyze/Tasks author `/root/plan_approval`, verifier change author `/root/scope_implementation`.
- Checkout `D:/LongLe/Code/EYMManagement`, Git HEAD `49b0117995018aa88fd7ccf42d583bd6f462d0c9`. [Frozen handoff](handoff-checklist.md) SHA-256 `063A3D3D87960AD8F2CF9788A07AB90B99358071AB3B03606ECC3BAFAB0D9827`.

## Verified frozen inputs

| Project-relative path | SHA-256 |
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

All 25 fingerprints match. The 32-path before-state inventory has the recorded saved bytes for existing files and the planned additions are absent. The seven existing application source files in that inventory have LF in the checkout and CRLF in the saved copies, with matching normalized text. Git reports a clean application and test diff. Use the recorded saved bytes when verifying the before-state manifest.

`pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action CheckApprovals -FeatureId lesson-scheduling` passed against the English business and Plan records. The same verifier's `CheckTestLock` action passed independently for `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export`, and `jwt-identity`.

## Criterion review

AC sources are the [English business spec](spec.business.en.md#acceptance-criteria). TC sources are the [English technical spec](spec.technical.en.md#contracts-and-verification). Coverage refers to the [Plan](plan.en.md) and numbered units in [Tasks](tasks.md). PASS below records acceptance of the verification intent at Checklist.

| Source | Plan and task coverage | Behavior and evidence to verify at Test and Implement | Result |
|---|---|---|---|
| AC-01 | Grant vocabulary and bootstrap, units 2–3 | Run all five routes with anonymous, Administrator-only, unrelated or sibling grant, and exact-grant callers on another account's record. Exercise explicit grants and revocation through Access. A write-only grant permits its own response while GET remains forbidden. | PASS |
| AC-02 | API and recurrence, storage, units 2–4 | POST trims a valid name, accepts an omitted note, assigns a nonempty UUID and resolves the Location. Verify the matching committed parent and the exact lesson set. Invalid or blank name leaves no rows. | PASS |
| AC-03 | Recurrence rule and persistence, units 2–4 | Assert the December example, inclusive matching endpoints, a matching single date, canonical duplicate weekday handling, and exact exclusion of unselected dates. Reject reversed range, empty weekdays and no match. Exercise maximum date and a recurrence exceeding 2,100 occurrences. | PASS |
| AC-04 | Binding, validation and storage, units 2–4 | Reject equal times and overnight intervals on POST and PUT. Accept strictly ordered times a tick apart and verify the full fractional values round-trip through SQL. | PASS |
| AC-05 | Allowance binding and persistence, units 2–4 | POST omission gives zero. PUT omission preserves, zero resets, and bigint maximum round-trips. Reject explicit null, negative, fractional and overflowing values. Verify the stored settings after accepted and failed writes. | PASS |
| AC-06 | Coherent reads and paging, units 2–4 | List both statuses in date, time and UUID order, with paging bounds and beyond-end count. Read the complete ordered detail for both statuses. During an uncommitted replacement observe a whole old header/detail version, then a whole new version after commit. | PASS |
| AC-07 | Eligibility and serialized writes, units 2–4 | PUT and cancel before the original first start, including after the early allowance begins. Deny at and after the original start even with future later lessons. Advance a controlled clock while a writer waits and after writes before the final sample. Verify complete committed state on refusal. | PASS |
| AC-08 | Recurrence and eligibility, units 2–4 | POST and eligible PUT reject a proposed first lesson equal to or earlier than the Vietnam instant, including a date rollover and fractional boundary. Accept a proposed first start one tick ahead. Recheck proposed eligibility before commit and verify rollback if crossed. | PASS |
| AC-09 | SQL overlap query and write serialization, units 2–4 | Use cross-account schedules and exercise identical intervals, both containment and partial-overlap directions, adjacency, different active weekdays, allowance-only intersections and PUT self-exclusion. Verify that cancelled lessons do not reserve time. | PASS |
| AC-10 | Conflict and rollback, units 2 and 4 | Place a conflict late in a multi-date rule. Verify the sanitized 409 problem and the earliest matching stored lesson date and interval. Compare committed parent and lesson rows on a fresh connection for both failed create and failed update. Also induce a failure after a write to prove rollback, since rejection before writing does not exercise it. | PASS |
| AC-11 | Independent-host concurrency, units 2 and 4 | Pause a winner in a real transaction and observe another SQL session waiting from a separate API host sharing the database. Release and assert one independent commit, a loser with the overlap problem, and no partial loser state. Exercise create/create and a competing update, with preserved original update state. | PASS |
| AC-12 | Lifecycle, tracked persistence and replacement, units 2–4 | Confirm stable UUID, audited parent updates and full replacement of the old occurrence set on recurrence change. Check metadata changes including note omission and allowance preservation. Use DML observation on lesson rows to prove metadata-only preservation, since matching before/after field values also result from deleting and reinserting identical data. | PASS |
| AC-13 | Cancellation and retained state, units 2–4 | Assert 204, retained committed parent/detail, cancelled status in list and detail, and immediate successful reuse after commit. Reject later updates and repeat cancellations with the cancelled problem, including after the original first start. | PASS |
| TC-01 | Route grants and startup, units 2–4 | Start the API normally against empty and predecessor databases. Check exactly the four scheduling pairs and absence of seeded scheduling grants. Prove exact grants independently, including authorization before binding and resource disclosure. Preserve pre-existing records and grants through upgrade and restart. | PASS |
| TC-02 | API contract, recurrence and SQL mapping, units 2–4 | Exercise ISO date and time inputs, weekday normalization, allowance presence and limits, media and validation problems, SQL `date`/`time(7)`/`bigint` values, composite identity and foreign key, and meaningful invalid-data constraint cases. | PASS |
| TC-03 | Single-statement reads and retained states, units 2–4 | Verify read-committed snapshot at startup, deterministic counts and list pages, and exact committed versions from an independent host during replacement. The paused-write test proves reader progress and committed visibility. Verify the emitted read shape separately to establish that detail and count/page each use one statement. | PASS |
| TC-04 | Vietnam clock and serialized writer, units 2–4 | Hold the real writer gate across a strict eligibility boundary, then separately advance time after SQL writes and before the final sample. Assert rejection and the complete committed snapshot. Keep real JWT login and authentication valid while controlling scheduling time. | PASS |
| TC-05 | Global conflict, transactional writes and competing hosts, units 2 and 4 | Verify half-open interval semantics, deterministic reported conflict, independent-host lock waiting and winner/loser outcomes. Inject a known failure after partial persistence and inspect independent committed SQL state. Distinguish ordinary overlap 409 from recoverable SQL contention 503. | PASS |
| TC-06 | Update and cancellation lifecycle, units 2–4 | Verify recurrence replacement, preserved details for a metadata-only update and cancellation, original UUID, correct retained status and released times. Queue same-UUID work behind a competing write to demonstrate lifecycle decisions use the newly committed state. | PASS |

## Feasibility and scope

- Normal startup calls database initialization and Access reconciliation. The linked factory can boot the API with fresh or externally owned LocalDB databases and can configure independent hosts and EF interceptors. Its registration, login, membership and grant helpers can set up distinct callers. The fixture helper that creates an authorized second account also assigns Administrator, so exact-grant tests need callers explicitly provisioned with isolated roles. The dedicated project must carry its own framework, packages, API reference and xUnit import for the linked factory. [API startup](../../../src/EYMManagement.Api/Program.cs) · [Linked factory](../../../tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs)
- The scoped Graphify query located the Catalog SQL unit of work and the SQL-session wait observer. Source confirms the existing transaction enlists the application-lock command and the observer can prove an actual SQL wait. Existing acceptance source shows how to configure added hosts, control the waiter and pause an EF commit. The proposed scheduling resource can isolate unrelated Catalog work while serializing cross-host writes. Verify the new SQL and transaction boundary at Implement. If the schedule store uses raw ADO.NET for a statement, an EF command interceptor alone cannot observe that statement. Use an observable SQL-side gate or other fixture observation for the actual path. [SQL unit of work](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs) · [SQL wait observer](../../../tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs#L760) · [Concurrency fixture patterns](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs)
- The shared impact is endpoint composition, permission reconciliation, problem handling, Vietnam time conversion and SQL transaction reuse. The Plan identifies a feature-specific lock and preserves the existing Catalog entry point. The additive migration and precise column mapping, repeatable bootstrap, and preservation of existing grants and data have meaningful verification paths in the new suite. Long series exercise bounded conflict parameters and batched writes. Exact old migration-head and vocabulary-count assertions remain disclosed in [Analyze](analysis.md#existing-assertions-affected-by-the-additive-migration-and-vocabulary) as legacy-suite compatibility gaps.
- Analyze and Tasks supersede the Plan's predecessor runner and test-edit instructions for this execution. The dedicated project sits outside the old project's compile glob. The selected lock covers its directory, the linked read-only helper, `Directory.Build.props`, and `global.json`. All four original locks retain their fingerprints. Recheck them after Test authoring. The project and exact runnable test inventory are evidence for the independent Test gate. [Workflow configuration](../../../workflow.project.json) · [Task sequence](tasks.md#sequence-and-checks)

The later authorized application test command is:

```powershell
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
```

## Blocking findings

None. The frozen inputs pass Checklist. Test authoring and execution remain at Stage 6, where QA reviews the observed red result and exact candidate lock. This Checklist ran approval and lock verifiers only.
