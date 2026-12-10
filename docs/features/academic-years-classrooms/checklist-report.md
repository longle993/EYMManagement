# Stage 6 Checklist recheck — Academic years, classrooms, and divisions

**Status** PASS  
**Feature** `academic-years-classrooms`  
**Reviewer** Codex `qa-test-engineer`, with independent QA recheck  
**CLI session** `01a260db-c047-7492-a6ce-f1a9bb6f4d90`

## Workflow verification

The `checklist_evidence` MCP tools verified the refreshed English handoff and all 21 SHA-256 fingerprints against the live checkout. The exact reads of `plan.en.md`, `tasks.md`, and `approval-plan.json` matched the handoff. A second verification confirmed that the handoff and fingerprints stayed unchanged during review.

The fixed `CheckApprovals` action returned exit code `0` and empty stderr.

```text
pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckApprovals academic-years-classrooms
CheckApprovals passed for academic-years-classrooms.
```

| Approval record | Approver | Verified reviewed digest |
| --- | --- | --- |
| `approval-business.json` | User | `BBB7FEDB2193D919DBC2C26693C016D2E2F823E46817DBFA8F8F8A57336C2475` |
| `approval-plan.json` | Tech Lead | `E4AEFE581AD4D18A60D8553BAE8E75D75B0B4C78706ED205C5A567A57D6D54A8` |

The refreshed plan approval covers the current English business spec, technical spec, and plan fingerprints.

## Prior findings

| ID | Return stage | Recheck evidence | Result |
| --- | --- | --- | --- |
| CL-01 | Stage 3 — Plan | `plan.en.md:38` now requires AC-31 to delete an unused division with `204`, retrieve `404 resource_not_found` from detail for the same ID, and receive `200` from the list with that ID absent. T02 repeats both post-delete read assertions in `tasks.md:8`. | Closed |
| CL-02 | Stage 5 — Tasks | `tasks.md:7–8` ends T01 with dependency restore and production shell builds. T02 owns nonempty test discovery and executed behavioral RED assertions after test authoring. T01 can now finish before T02 starts. | Closed |

No blocking findings remain. Stage 7 owns executable tests, behavioral RED evidence, and QA approval of the test lock.

## Criterion coverage

T02 owns the planned acceptance tests. T04 owns the API behavior and T05 owns implementation verification evidence. The AC-31 result was rechecked against the approved revision. The other criterion results carry forward from the initial Checklist.

| Criteria | Technical contracts | Planned coverage | Result |
| --- | --- | --- | --- |
| AC-01, AC-26 | TC-01, TC-08 | `AuthorizationTests` covers all 15 operations across credential and grant states, with denied requests checked for disclosure and mutation. | Carried forward |
| AC-02–AC-04 | TC-02 | `AcademicYearTests` verifies create and read via `Location`, list and detail, and updates under the same ID. | Carried forward |
| AC-05–AC-06 | TC-03 | `AcademicYearTests` rejects blank or normalized duplicate names, missing dates, and reversed ranges on create and update. | Carried forward |
| AC-07–AC-08 | TC-03, TC-08 | `AcademicYearTests` covers overlap boundaries, equality, both containment directions, one-day ranges, and next-day ranges. `PersistenceTests` covers competing writes. | Carried forward |
| AC-09–AC-12 | TC-04 | `ClassroomTests` covers create and retrieval, code reuse across years, invalid fields and year references, and filtered and unfiltered lists across divisions. | Carried forward |
| AC-13 | TC-05 | `ClassroomTests` verifies rename under the original year and code. | Carried forward |
| AC-14–AC-17 | TC-06, TC-08 | `ClassroomTests` and `AcademicYearTests` cover hard deletes, preservation of related records, refused year deletion, and unknown IDs. `PersistenceTests` covers the dependent-create and year-delete race. | Carried forward |
| AC-18–AC-19 | TC-05 | `ClassroomTests` rejects changes to class code or year and compares the complete original row. | Carried forward |
| AC-20–AC-21 | TC-04 | `ClassroomTests` allows shared names and rejects same-year class code collisions caused by trimming or casing. | Carried forward |
| AC-22–AC-24 | TC-07 | `DivisionTests` and `ClassroomTests` cover generated division IDs, division lookup in classroom detail, and shared division assignments. | Carried forward |
| AC-25 | TC-05 | `ClassroomTests` rejects missing, null, nonexistent, and multiple division inputs and checks stored state after rejection. | Carried forward |
| AC-27–AC-29 | TC-07 | `DivisionTests` covers list and detail, rename with preserved classroom references, and rejection of missing, blank, or normalized duplicate names. | Carried forward |
| AC-30 | TC-07, TC-08 | `DivisionTests` verifies refused deletion and preserved classroom data and assignments. `PersistenceTests` covers the dependent-create and division-delete race. | Carried forward |
| AC-31 | TC-07 | `DivisionTests` verifies successful deletion, a missing detail response, and absence from the list for the same division ID. | Verified in revised plan and T02 |
| AC-32 | TC-05 | `ClassroomTests` verifies reassignment with the original year, code, and name preserved. | Carried forward |
| AC-33 | TC-07 | `DivisionTests` covers detail, update, and delete for an unknown division ID. | Carried forward |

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
| `docs/features/academic-years-classrooms/plan.en.md` | `068F84F9BE645DCF8C5058D6631817641FED005867AA9F7CA08E826B4BEEF70F` |
| `docs/features/academic-years-classrooms/approval-business.json` | `5EC1DEA160C1C054881AD8E8070D5A4FFDA304FAEDB4FBC22198F91A77EDECD2` |
| `docs/features/academic-years-classrooms/approval-plan.json` | `2828058C98E3F92DBBBA882A7F0A870BF2961095A719F9FA178D2A84C0E8A00A` |
| `docs/features/academic-years-classrooms/analysis.md` | `4A473DA606C22D1D4AAEF2B4D6CF1F45D444A1B78C6A713850BE2A6988B1AE76` |
| `docs/features/academic-years-classrooms/tasks.md` | `BA0C96D97DACD4AFFAF28C7F8B1D1F0DB70E0B5074C69AAE635AA055BD0A4E28` |