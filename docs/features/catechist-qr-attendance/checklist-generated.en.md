Status: PASS

# Independent Checklist follow-up for generated client paths

Hard Stage 5 scope follow-up, Codex profile, `qa-test-engineer`, Gemini Neon (Medium).

- Independent QA chat reference: `6fc3efcf-f7e4-4e79-80b1-8b1798444b3d` (Antigravity harness in T3 Code), distinct from the coordinator and scope author (`56140dce-67ad-4375-90d1-6eef2434a87c`) and the prior Checklist reviewer (`t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:eed933419d698adbd46ef37c9f05dfd8cd3691f56d890d034a3ce9504d3e896c`).
- Scope-only review initialized from [handoff-checklist-generated.md](handoff-checklist-generated.md) (SHA-256 `2B75D400AC1ECF7BD1A022F4C1758FB4EB7DBDEE36963768A9465B3DDBA5DC11`). No source, test, lock, or Git edits were performed.
- Prior [Checklist PASS](checklist-report.md) is carried forward unchanged for the rest of the 108-path feature scope.

## Scope delta review

Comparing [tasks-before-generated-refinement.md](../../../.artifacts/qr-final/tasks-before-generated-refinement.md) against [tasks.md](tasks.md) confirms the delta adds only the `Generated client path refinement` note and three Orval-generated paths to `workflow-scope`, bringing the authorized path count from 108 to 111 unique paths:

1. `src/EYMManagement.Web/src/services/generated/index.ts`
2. `src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts`
3. `src/EYMManagement.Web/src/services/generated/models/qrAttendanceRecentItem.ts`

### 1. Within previously approved WP5 contract

- `src/EYMManagement.Web/src/services/generated/index.ts` adds only the two barrel exports (`./catechist-qr/catechist-qr.ts` and `./qr-attendance/qr-attendance.ts`) for the approved WP5 generated client groups in [plan.en.md](plan.en.md).
- `src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts` adds only optional nullable `earlyAttendanceMinutesText?: string | null` and `lateAttendanceMinutesText?: string | null`, matching the approved alternate decimal-string write fields in [spec.technical.en.md](spec.technical.en.md#lesson-rules-and-live-schedule-registration).
- `src/EYMManagement.Web/src/services/generated/models/qrAttendanceRecentItem.ts` defines `{ checkedInAt: string; displayName: string }`, matching the approved `GET /api/catalog/qr-attendance/lessons/{scheduleId}/{lessonDate}/summary` response item in [spec.technical.en.md](spec.technical.en.md#authorization-and-http) with no IDs, codes, or actor fields.

### 2. Recoverable before-state from pinned revision

Checked against pinned Checklist baseline revision `e4c62d78fb8c7c8d4d8bba077b80bf104b037796` via `git show` and matched to [before-state-generated.json](before-state-generated.json):

| Path | Pinned rev state | Verified SHA-256 at `e4c62d78fb8c7c8d4d8bba077b80bf104b037796` | Manifest match |
| --- | --- | --- | --- |
| `src/EYMManagement.Web/src/services/generated/index.ts` | Exists | `FF078D8C62B09DA66CC2D9C12EDDD5F585478182D38B3BB2A90DA82FD623715E` | Match |
| `src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts` | Exists | `B51967D8F70A154D413D1FA4B67801CFA61686B272A7A542F78216EE07D6D5A1` | Match |
| `src/EYMManagement.Web/src/services/generated/models/qrAttendanceRecentItem.ts` | Absent | `null` | Match |

### 3. Generator reproduction

- Read-only `node src/EYMManagement.Web/scripts/openapi.mjs check` (without `EYM_API_BASE_URL`, regenerating in a temporary workspace via Orval v8.55.0 from the frozen [v1.json](../../../src/EYMManagement.Web/openapi/v1.json)) exited `0` with `Verified 111 generated files.`.
- All 24 changed or untracked files under `src/EYMManagement.Web/src/services/generated/` are within the 111 authorized paths in [tasks.md](tasks.md) (`0` generated files outside `workflow-scope`).
- The planned `lessonScheduleUpsertRequest.ts` and `lessonScheduleFirstLesson.ts` files are confirmed absent on disk because the exported schema reuses `LessonScheduleBody` and the existing lesson window model.

### 4. Protected inputs and criterion/test intent

- Checked all 12 saved `docs/features/*/test-lock.json` locks (`account-catechist-and-year-access`, `assign-catechist-to-account`, `catalog-excel-openapi-followup`, `catechist-attendance`, `catechist-classroom-excel`, `catechist-qr-attendance`, `current-academic-year`, `excel-import-export`, `jwt-identity`, `lesson-scheduling`, `retire-legacy-access-login`, `web-login-and-access`). Zero scopes or file entries overlap any of the three paths, confirming `overlappingLocks: []` in [before-state-generated.json](before-state-generated.json).
- No acceptance criteria (AC-01–AC-23), technical contracts (TC-01–TC-10), or test-owned paths/intent were modified. Source and test locks remain with the coordinator.

## Verified frozen inputs

| Project-relative path | Verified SHA-256 | Handoff check |
| --- | --- | --- |
| `docs/features/catechist-qr-attendance/handoff-checklist-generated.md` | `2B75D400AC1ECF7BD1A022F4C1758FB4EB7DBDEE36963768A9465B3DDBA5DC11` | Handoff entry point |
| `docs/features/catechist-qr-attendance/plan.en.md` | `C5DFAD29F2ED7BF2F9874D8DE9D14FC310620616E43A0BC73D7B55A067C13496` | Match |
| `docs/features/catechist-qr-attendance/spec.technical.en.md` | `BC4AF0FABC098CCD23142F70BC4052F078317FD1CEFFB5B24437EB67C1974C1E` | Match |
| `docs/features/catechist-qr-attendance/checklist-report.md` | `BF0BCFACD76D3F3AEC4ED7154CEBA1A23E1E7C427DEE527341B4FF3E8E9124A5` | Match |
| `.artifacts/qr-final/tasks-before-generated-refinement.md` | `632CA5D464186A86CA0342C1D3E9281E6491389E6084F161600DFD0A495F58BA` | Note below |
| `docs/features/catechist-qr-attendance/tasks.md` | `D4C1307461F97245F2E8EE651CEFC5CFC5FEEA42418FF9B546F54A8C6B84C555` | Match |
| `docs/features/catechist-qr-attendance/before-state-generated.json` | `33B4C8B6B0E990AC35200E2E6DF915E33B757F5FB64F12F13BEBC6930F1399EF` | Match |
| `src/EYMManagement.Web/openapi/v1.json` | `661DFDA759AD3C8C71BF8FE15182E9304E872FB9C41109F6045349C4D41A9223` | Match |

Note on `.artifacts/qr-final/tasks-before-generated-refinement.md`: the handoff table omits 7 hex characters (`D3E9281`, listing a 57-character string `632CA5D464186A86CA0342C1E6491389E6084F161600DFD0A495F58BA`). The file's actual 64-character SHA-256 (`632CA5D464186A86CA0342C1D3E9281E6491389E6084F161600DFD0A495F58BA`) matches the previously approved `tasks.md` fingerprint recorded in the verified [checklist-report.md](checklist-report.md#verified-frozen-inputs), confirming the pre-refinement baseline is intact.
