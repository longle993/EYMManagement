# Stage 6 Checklist — Academic years, classrooms, and divisions

**Status** FAIL  
**Feature** `academic-years-classrooms`  
**Reviewer** Codex `qa-test-engineer`, with independent QA review in this fresh EYMManagement project chat  
**Chat reference** Fresh Stage 6 project chat. A shareable identifier was unavailable.

## Workflow verification

The `checklist_evidence` tools verified the live English handoff and all 21 SHA-256 fingerprints against the checkout. Each allowlisted read reported the expected fingerprint. A second verification confirmed that the handoff and all 21 fingerprints were unchanged.

The fixed workflow action returned exit code `0` and empty stderr.

```text
pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckApprovals academic-years-classrooms
CheckApprovals passed for academic-years-classrooms.
```

| Approval record | Approver | Verified reviewed digest |
| --- | --- | --- |
| `approval-business.json` | User | `BBB7FEDB2193D919DBC2C26693C016D2E2F823E46817DBFA8F8F8A57336C2475` |
| `approval-plan.json` | Tech Lead | `6DEA9B4CA4922AE72933C99D58506EBB5482B100A81F7829313BFE90607E1AD6` |

The review used the verified English workflow, live handoff, and allowlisted artifacts. The evidence tool excluded the standalone `spec-driven-workflow` and `using-superpowers` skill files. Stage 7 test discovery and behavioral RED evidence remain pending.

## Criterion coverage

T02 owns the planned acceptance tests below. T04 owns the API behavior for all criteria, and T05 owns verification evidence. `PersistenceTests` provides additional coverage for concurrent writes and restrictive foreign keys.

| Criterion | Technical contract | Planned test and evidence | Coverage |
| --- | --- | --- | --- |
| AC-01 | TC-01, TC-08 | `AuthorizationTests` exercises all year and classroom operations across credential and grant states. Verify denials disclose no data and preserve stored rows. | Mapped |
| AC-02 | TC-02 | `AcademicYearTests` creates a year and follows `Location` to verify its ID, name, and dates. | Mapped |
| AC-03 | TC-02 | `AcademicYearTests` verifies the year list and selected detail fields. | Mapped |
| AC-04 | TC-02 | `AcademicYearTests` updates the name or dates and verifies the fields under the same ID. | Mapped |
| AC-05 | TC-03 | `AcademicYearTests` rejects blank and normalized duplicate names on create and update. | Mapped |
| AC-06 | TC-03 | `AcademicYearTests` rejects missing and reversed dates on create and update. | Mapped |
| AC-07 | TC-03, TC-08 | `AcademicYearTests` covers partial overlap, shared endpoints, identical ranges, and both containments on both write paths. `PersistenceTests` checks competing writes. | Mapped |
| AC-08 | TC-03 | `AcademicYearTests` accepts one-day and next-day ranges on both write paths. | Mapped |
| AC-09 | TC-04 | `ClassroomTests` verifies a classroom round trip with its year, code, name, and division, including code reuse across years. | Mapped |
| AC-10 | TC-04 | `ClassroomTests` rejects a duplicate code in the same year, a missing or blank code, and a blank name. | Mapped |
| AC-11 | TC-04 | `ClassroomTests` rejects a missing or nonexistent academic year on create. | Mapped |
| AC-12 | TC-04 | `ClassroomTests` verifies detail, the unfiltered list, and the selected year's list across divisions with other years excluded. | Mapped |
| AC-13 | TC-05 | `ClassroomTests` verifies a rename under the original year and code. | Mapped |
| AC-14 | TC-06 | `ClassroomTests` verifies classroom removal and preserves the academic year. TC-06 requires the deleted classroom to be absent on lookup. | Mapped |
| AC-15 | TC-06, TC-08 | `AcademicYearTests` verifies refused deletion and preserved classrooms. `PersistenceTests` checks a concurrent classroom create and year delete. | Mapped |
| AC-16 | TC-06 | `AcademicYearTests` verifies permanent deletion of an unused year. TC-06 requires it to be absent on lookup. | Mapped |
| AC-17 | TC-06 | `AcademicYearTests` and `ClassroomTests` cover detail, update, and delete for unknown IDs. | Mapped |
| AC-18 | TC-05 | `ClassroomTests` rejects a class code change and compares the complete original row. | Mapped |
| AC-19 | TC-05 | `ClassroomTests` rejects an academic year change and compares the complete original row. | Mapped |
| AC-20 | TC-04 | `ClassroomTests` creates and renames distinct classrooms to a shared name in the same year. | Mapped |
| AC-21 | TC-04 | `ClassroomTests` rejects same-year code collisions from trimming, casing, and their combination. | Mapped |
| AC-22 | TC-07 | `DivisionTests` verifies the generated ID and division name on retrieval. | Mapped |
| AC-23 | TC-07 | `ClassroomTests` verifies that classroom detail identifies its division. | Mapped |
| AC-24 | TC-07 | `ClassroomTests` verifies that two classrooms can refer to the same division. | Mapped |
| AC-25 | TC-05 | `ClassroomTests` rejects missing, null, nonexistent, and multiple division inputs on create and update and checks stored state after rejection. | Mapped |
| AC-26 | TC-01, TC-08 | `AuthorizationTests` exercises all division operations across credential and grant states. Verify denials disclose no data and preserve stored rows. | Mapped |
| AC-27 | TC-07 | `DivisionTests` verifies the division list and selected detail fields. | Mapped |
| AC-28 | TC-07 | `DivisionTests` verifies a rename under the same ID and unchanged classroom associations. | Mapped |
| AC-29 | TC-07 | `DivisionTests` rejects missing, blank, and normalized duplicate names on both write paths. | Mapped |
| AC-30 | TC-07, TC-08 | `DivisionTests` verifies refused deletion and preserved classroom data and assignments. `PersistenceTests` checks a concurrent classroom create and division delete. | Mapped |
| AC-31 | TC-07 | `DivisionTests` calls for a hard-delete case. The plan does not specify checking both detail and list after deleting the same division. | Partial · CL-01 |
| AC-32 | TC-05 | `ClassroomTests` verifies division reassignment while preserving the original year, code, and name. | Mapped |
| AC-33 | TC-07 | `DivisionTests` covers detail, update, and delete for an unknown division ID. | Mapped |

## Blocking findings

| ID | Finding | Return stage and required correction |
| --- | --- | --- |
| CL-01 | `spec.business.en.md:68` requires a deleted division to disappear from both detail and list. The `DivisionTests.cs` mapping at `plan.en.md:38` specifies only a hard delete. The separate AC-27 list/detail and AC-33 unknown-ID cases do not exercise either read after deleting that division. | **Stage 3 — Plan.** Make both post-delete assertions explicit for the same division ID. Refresh the Tech Lead approval for the revised English inputs and carry the assertions into T02. |
| CL-02 | `tasks.md:7` makes discovery and executed RED evidence part of T01 verification. T01 creates the shell and removes generated examples. T02, which depends on T01, creates the acceptance tests needed to produce that evidence. | **Stage 5 — Tasks.** Verify restore and shell build in T01. Put nonempty acceptance test discovery and executed behavioral RED evidence in T02 after the tests are written. |

Regenerate the handoff and repeat Stage 6 after both corrections.

## Verified SHA-256 fingerprints

| Project-relative path | SHA-256 |
| --- | --- |
| `AGENTS.md` | `17DBDF1C74F4D662BAE499FD79A778DC77781B0C5AF70D485BD7D33FEF6EFF0A` |
| `MAP.md` | `C547D7F3543E868DBE1F3D484E758EFB2A522E477B00A3F59A6A218087C36DD5` |
| `workflow/WORKFLOW.en.md` | `9B2436F6746AD63F14B0D20CEC86CC5177F84F62F3898C902DBB29BA8582B4E3` |
| `workflow/SKILLS.md` | `496A7934AD1DE328DFDEEEED0E7164E4B1A839D523FDD3E8DC2D2D514CF2AB35` |
| `docs/context/business/README.md` | `EC02AFA91F3D863599271CD9E6F32328C298C3ABB481BE50BC8438A7AF32F48C` |
| `docs/context/technical/README.md` | `7306C1F43E7D238DC7ADE762EA0C298AA1762E4A477FFA54D1E7ADD201824C4C` |
| `workflow/scripts/Verify-Workflow.ps1` | `0F58511D01B733C1FC24ECDE6B2816781926C1A4AF6823C1BF537BE1BCBA9F77` |
| `.agents/skills/csharp-api-template/SKILL.md` | `2A05C8D97FE707A81AC03682262FC0B79D266296CC16B1031A5D2FD37834EEC0` |
| `.agents/skills/csharp-api-template/PLAN.md` | `BA07697479C4C2F1BC238FF17932E7F122227A6E6F035D49CBBB1E2BCD282E5C` |
| `.agents/skills/csharp-api-template/references/api.md` | `A36323719AE2028AB909DFFF7AEFC5C41C1B6846E4EFCBC9AC79B3AC0EF246E0` |
| `.agents/skills/csharp-api-template/references/application.md` | `56BFFF0959470272157FE4F55FEA836F86D86A9147E475196C4A6A5B843776F3` |
| `.agents/skills/csharp-api-template/references/domain.md` | `87163FEF733D6258FC1700925AFCE2313054C2B628A2752C31B72927BA26DF5B` |
| `.agents/skills/csharp-api-template/references/infrastructure.md` | `61FD8C849456AB2A1B81F639FC0B0689494F9CC2505DA3771EFCED1E1A65DAB4` |
| `.agents/skills/writing-plans/SKILL.md` | `90056BAD3D5F196FA7C9FEC0FFE592E6D9C86BC983E406642A51D1A4198B7024` |
| `docs/features/academic-years-classrooms/spec.business.en.md` | `D6A3AA70B5E9C5D9100BC920D1AA75765205CF06B5A6D43A0057E81D9D4CB6D7` |
| `docs/features/academic-years-classrooms/spec.technical.en.md` | `E6538E97AD56DBF04671DA22CEC2E2515DA24FA5377DCEC5EC2D94392A429221` |
| `docs/features/academic-years-classrooms/plan.en.md` | `7D55FA0FA2480B838DF0D7DFC83A7E99A1B4EF91643646A3A7C7D46EC9F89F3F` |
| `docs/features/academic-years-classrooms/approval-business.json` | `5EC1DEA160C1C054881AD8E8070D5A4FFDA304FAEDB4FBC22198F91A77EDECD2` |
| `docs/features/academic-years-classrooms/approval-plan.json` | `F66E8D27088EBD97ABA6ABFE722ACC7D22DB7C421CDDAA597F8403608C6627D5` |
| `docs/features/academic-years-classrooms/analysis.md` | `4A473DA606C22D1D4AAEF2B4D6CF1F45D444A1B78C6A713850BE2A6988B1AE76` |
| `docs/features/academic-years-classrooms/tasks.md` | `E11AA433F1F6E109DF501FA30B68FE334793DB0F9B7B674E2DEAF46593C253B2` |