Status: PASS

# Independent Hard Checklist round 5 for Attendance Reporting and Dashboard

Hard stage 5 scope recheck during Implement, Codex profile, independent QA Test Engineer.

- Actual review chat [Independent Checklist recheck — Report generated client scope](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:323489f878e1d7265f47256b7425a0bd11c3c2fc543774763e0040660fbac663). This is the original independent round 5 chat, resumed after two interrupted runs of the same handoff.
- Reviewed `main` at `b29b114c851800834640830bceb2ae64b40c2f16` with local feature work. The coordinator authored the delta in a separate context.
- Blockers found in the reviewed scope: none. The scope extension can be promoted.

## Exact scope and before-state

The [round 4 PASS](checklist-report-round-4.md#criterion-coverage) carries forward all 25 criterion mappings, AC-01 through AC-13 and TC-01 through TC-12. Round 5 rechecks the nine new authorized paths, the exact Report and Register generation delta, and the leave state contract. The nine paths are marked **New** in the table. Tasks and the original manifest agree on 126 unique paths, up from 117. All 59 retained originals matched their manifest hashes and all 67 planned additions had no retained original.

Using the checked-in Orval config and operation-ID transformer, shared transport, and independently canonicalized frozen live OpenAPI payload, I ran Orval 8.55.0 in a new temporary workspace. The canonical input matched the coordinator's staged input and had SHA-256 `2AB8D21796308A37C0C81B5B04E442F3A7E7EB0CFE690F401776F0F5053C6760`. All 133 regenerated files matched the staged output byte for byte. Comparing the complete generated trees with the project's line-ending normalization gave exactly 15 additions and five modifications, with zero deletions and no extra or missing paths relative to the frozen delta.

Paths below are relative to `src/EYMManagement.Web/src/services/generated/`. Each of the five retained originals matches its manifest and current working file byte for byte and its Git base blob after line-ending normalization. Each addition is absent in the retained before-state, Git base, and current generated tree.

| Path | Change | Round 5 scope | Before SHA-256 | Regenerated SHA-256 |
| --- | --- | --- | --- | --- |

| index.ts | modified | New | 48E4CFE5E5FD6D036E1ADAAD8F4E7FC58760B48EA27BF0320FFB228022F47026 | FF45D0E9C72C386C2520B9E4533C5EAC6CF1CE2D5AFC737B12C4D7179DEB97D8 |
| attendance-leave/attendance-leave.ts | added | Previously authorized | Absent | 880E85751CFE6D3386BA91AE1869C4E440BBF96E7A0E598C4693BBC05BC7145C |
| attendance-report/attendance-report.ts | added | Previously authorized | Absent | D5D3E0EFEA83F903ADAF8F9D9D98044DDF4979C42F080AE9AFE306B5B6D878F8 |
| lesson-schedules/lesson-schedules.ts | modified | Previously authorized | B28BCEC20754DDDDCD65BC558BB297B3EE999F41F588B3184B34F412CE5ED1FF | 2FA2C73CC8AFA18140DAEF7E6533AD4A336741DDD0C081A9D3A6BA122D140232 |
| models/attendanceLeaveAudit.ts | added | New | Absent | 19AEF809B4EA1D71D23828F5BA66B5199B8224C5637A356B6F0D06CC0D4EB709 |
| models/attendanceLeaveBody.ts | added | Previously authorized | Absent | 304992A9CC1D79CAD89B6261636D19751144B10905778CED2A6A8D548BD85C1F |
| models/attendanceLeaveDto.ts | added | Previously authorized | Absent | 61BF0BFF3678BD32AD35BF91C769E27A0C4AFD669A1946A529C68C81634F53F6 |
| models/attendanceLeaveReason.ts | added | New | Absent | 720142DD1B88F827E901A7478E2879ACF91E1F5946F4E00F3E78A9BA9ADC4232 |
| models/attendanceLeaveState.ts | added | New | Absent | AD3D6D699A89D560F65DBA5E8578ADF6004FF92E2A6FB0E1ABE929517EA7B7F4 |
| models/attendanceReportDto.ts | added | Previously authorized | Absent | D8366602990821E5AC8473FB4D9FD6DB228C1BEFD091E6F38A4CE3C2B8AF1D15 |
| models/attendanceReportOption.ts | added | New | Absent | 1495581FC26AC80DC6FB1B050004773FED17C5F67FF4A880986E089E7C0D8C2C |
| models/attendanceReportOptions.ts | added | New | Absent | 167CF65E2D8D4A3F14356018548708D3634D8414D4CCC780C9F933DCED081F7D |
| models/attendanceReportRow.ts | added | Previously authorized | Absent | AFBC97888EF60E75DD6DE6F64D209BEDDED8F1A855BF254A081B2ED07FB0AE36 |
| models/attendanceReportSummary.ts | added | Previously authorized | Absent | DA539AD5331A1CC1512B6A5369C86B101472FBD43FF42B98E5B89E1441D32E00 |
| models/exportAttendanceReportParams.ts | added | New | Absent | 6A04C0AE0CB8484789D430F11B9BDDCE5DE5699A22E82178D8491938CD48DE3A |
| models/getAttendanceReportParams.ts | added | New | Absent | A9B1E970FD0E7DC9584C250EF1F2FBD748379DD4D3125B0F3C167F0B47F255B0 |
| models/index.ts | modified | Previously authorized | 1EF884FFA12669A3E9F67ED951C3F6891F1E6CBAA5D3D092528AAF52566D0F86 | 464F67F6BA98B96B37A4AE8A7DA3873938A91B0FF9D19DA8612672EA5F52FA8C |
| models/lessonRosterSelection.ts | added | Previously authorized | Absent | A4D7B969AD82050EE40BB978AF89F255E543C9316A63ABAECA7A228A80288046 |
| models/lessonScheduleBody.ts | modified | New | E79188780EECFA218F20407AE78B954338B8F035AD42F852793C843165FB8E9E | E166314F824E3AA8609F71523D3A8A593E95BCCCF4568748619B6D4ED9E32CD7 |
| models/lessonScheduleDetail.ts | modified | Previously authorized | 8D3B9B771BA461A980B6EA9335BB346A7BFB5D50A5EB94E072C4F353D23D75F8 | C601AA9DF8F30FD3F3CBC774255EAA0EFAF511D0CC38E32BD6CF9816E1F71384 |

## Leave state and test intent

The frozen live OpenAPI capture and generated client expose the bearer-authenticated `getAttendanceLeaveState` at `GET /api/catalog/catechist-attendance/lessons/{scheduleId}/{lessonDate}/leave/{catechistId}`. Its success schema has exactly three required fields, `version` (int64 represented as integer or string), `active` and `expected` (booleans). The application checks a current leave action grant and scoped year access before querying the state. The SQL projection reads only the stored version and active status. A valid occurrence with an eligible catechist and no leave has version zero and inactive state. Existing leave can still supply the version after roster removal, with eligibility false. Separate reason and history endpoints require `CATECHIST_ATTENDANCE_LEAVE:VIEW` and the applicable year scope. This supports the versioned editor and preserves the TC-04 and TC-09 permission boundary.

The project-local Pstack test-behavior-not-implementation skill was applied to the locked coverage. The HTTP tests exercise persisted version conflicts, reason denial for a writer, audit values for a reader, and removal and restoration. The browser test drives the Register as a writer, observes a saved leave in Report, and checks protected reason visibility and revocation through the reader flow. Those assertions exercise user-observable behavior. They do not independently pin the state GET response. When verifying the integrated Register against the live API, the relevant observable evidence is a writer able to read state and use its version, a caller with no leave grant denied, and the writer denied access to both reason and history. This scope check verified the contract through the frozen capture, generated DTO and source trace.

## Gates and baseline impact

| Check | Result |
| --- | --- |
| `Verify-Workflow.ps1 CheckApprovals catechist-attendance-report-dashboard` | Exit 0. English approvals passed. |
| `Verify-Workflow.ps1 CheckTestLock catechist-attendance-report-dashboard` | Exit 0. The QA lock validates its evidence and 161 files in 26 resolved scopes. |
| `node src/EYMManagement.Web/scripts/openapi.mjs check` | Exit 0 on the present checkout with its existing repository snapshot. It verified 118 current generated files. The separate 133-file reproduction above verified the staged candidate. |

I compared all 20 paths against the saved input files and directory scopes in 15 current feature locks. No resolved lock includes any of those paths. The feature command already includes Web build, browser and generated-client drift checks. The current snapshot still matches its retained original. When the staged client is integrated, the already authorized repository snapshot and its generated client must be verified together by the existing drift check, followed by the locked command as Implement evidence. The earlier legacy lock findings and shared migration dependency remain covered by the round 4 and Test evidence. No new lock amendment or fixture change is required for this scope extension.

## Verified SHA-256 fingerprints

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-attendance-report-dashboard/handoff-checklist-round-5.md | C881D5D36E6127BB14581A6649EC747CF4A21AEC4FC170014B263275A87D5990 |

| docs/features/catechist-attendance-report-dashboard/spec.business.en.md | DB2728D0C4EACA90C91C762AB0471DA14CC721CDF3D3EBD0379B12287F5A839B |
| docs/features/catechist-attendance-report-dashboard/spec.technical.en.md | 20C6926B8A413322DFF2DDF4E5A9767B529D9EB829332062AC3D6AABE9601C46 |
| docs/features/catechist-attendance-report-dashboard/plan.en.md | 71560894D3929EF79EB407C015009C220A4B4CBDF4B50381B3B708EED1C16BDE |
| docs/features/catechist-attendance-report-dashboard/approval-business.json | AA460635EF62ADD36B11A9E514453D3A144E4CD499D25D68641502368103CF09 |
| docs/features/catechist-attendance-report-dashboard/approval-plan.json | 1CAA19FEC324E4269330EE00310FD4CA64B475C8C5BC8F755DAA845457E72E67 |
| docs/features/catechist-attendance-report-dashboard/analysis.md | 75DC152CC2446E2ECC7BF5A3FC0BD3158B1B072EC5695E783C6E57D36421070D |
| docs/features/catechist-attendance-report-dashboard/tasks.md | A7A29BEB68721613DC88676D972C33C825E1E798BA6458274655F45F3E59170C |
| docs/features/catechist-attendance-report-dashboard/original-manifest.json | 31A314E72EB9BB17ADC695047045D5BCF6D5C78DBE25E399E2C7C4977583F85B |
| docs/features/catechist-attendance-report-dashboard/checklist-report-round-4.md | 119ABBF7E802C890D9677789A1287BCC7F2852C8346D4E3BCAB53B7857CC16EA |
| docs/features/catechist-attendance-report-dashboard/test-lock.json | C29DDFE18E93AA7E1074B6C71B4D884F23E5BC369CF0166F16A77D70E1CF5B65 |
| AGENTS.md | 0FC39EF7AEB25C0BFF43EE294EBCB96AF53F5FD634985C34071A1DDF589C2269 |
| src/EYMManagement.Web/AGENTS.md | F301CA6AA2B0BD31BCE4B704B6D759FE82DAA8523F081F5BCBB3B28B0E15DA6A |
| workflow/modes/HARD.en.md | 1F12EC3F2BF835EB5D948F7E8AE74AC01FD1279359EEDE3D126ADFD11D0C4319 |
| .artifacts/pstack-codex/plugins/pstack/skills/principle-test-behavior-not-implementation/SKILL.md | 7CE8CC57DFB7328E6B0FB159AC896A83CD9CFD73F14CE689FEFDA9DB2119D5C4 |
| .artifacts/report-openapi-web-checklist.json | 96EB0F3887A80704D84FFF6DAE07395C2E6BCB5A59DDD9E6B1D63C0A7D9C93A7 |
| .artifacts/report-orval-scope-diff.json | 784D1A91B4AAA857236FCBC19FE1CFC2F509E7F7FC2D95F794A3E14E6C874923 |

