# Stage 7 implementation handoff

Hard / Codex / senior-dev context /root/senior_dev_resume. Implemented and verified in the isolated C:/Users/Admin/AppData/Local/Temp/eym-attendance-stage6-4c9a5c8a mirror. The active D: checkout was untouched. The approved test overlay is byte-identical to the recorded Stage 6 candidate.

| Criteria | Implementation and evidence |
| --- | --- |
| AC-01 through AC-03 | The exclusive schedule write gate is held while the last persisted occurrence is checked before save and again before commit. The authorized list projection supplies a nullable deadline without attendance detail. Both schedule actions use the same cancellation eligibility and refresh after stale rejection. Existing edit timing continues to use first start. All 28 scheduling and the roster ordering checks passed. |
| AC-04 | The live year editor sends isCurrent only for explicit designation. Existing year, registration, and widget queries refresh after year writes. Direct unauthorized PUT and authorized selection/replacement cases passed. |
| AC-05 and AC-06 | The create-authorized context returns only the current ID. New registrations submit that ID with or without a roster. The catalog gate protects comparison through commit. Classroom and division choices are scoped to the pinned year. A stale registration preserves draft fields and requires explicit refresh and a new submission. Scoped SQL and live registration passed. |
| AC-07 and AC-08 | Overview shows a recoverable eligibility error and retains its authorized layout selector when widgets have no current year. Selection is scoped with existing access generation and revision. All three Overview browser scenarios passed. |

The exact feature command, node scripts/verify-attendance-cancellation.mjs, exited 0 on this snapshot. It passed 28 lesson scheduling tests, 25 roster and dashboard tests, 31 year and division tests, 11 component tests, nine schedule browser tests, three Overview browser tests and one live registration browser test. pnpm typecheck, pnpm lint, pnpm api:check, and production build passed. The generated contract was additionally exported, generated and checked against an isolated Development API with a disposable Catalog database.

The original lock checks passed before production changes. The only planned protected production input is src/EYMManagement.Web/src/services/http.ts, whose appended allowlist entries are current_academic_year_changed and lesson_schedule_ended. The reporting owner needs independent Stage 6 replacement before transfer. Its final full aggregate and the other affected locked commands need verification. No application dataset or role configuration was changed outside fixtures.

## Transfer and verification fingerprints

- docs/features/attendance-cancellation-and-dashboard/implementation-paths.json 83901A2825A2422896A99C4704D7CA9B599F2B1F8A17C560E56CF14F9ECDBDB2 (39 source paths, exact active baseline and mirror hashes).
- docs/features/attendance-cancellation-and-dashboard/implementation-tested-scope.json 5F3952023BE94B7382F437099D2715C831542E93DBA36F4E676FED28213489E0 (51 approved scope paths, exact tested mirror hashes).
- .stage6/overlay-live-qr-sha256.json 91BB914255DC04EFFF2D1AB227E65E6BAB2B263681C786ADDA6A0EDB8145B113.
- .stage6/implement-feature-final.log F0474F8FE992DEC398584D6F9CE77CEC6A6715E5C1CD5287EBF56C3C5309ADF3.
- .stage6/implement-typecheck.log 28AF58F999476377F555527B89DDE4739792458CA1597ED68259A90009E8FFA1.
- .stage6/implement-lint.log 89AEB50797AC627AAF87E99FE1D89D1BDCBAAF1A694EFEE169D27EA2CE7B4BE1.
- .stage6/implement-api-check.log 7D6564F92B54A4247300A7CA6EF4DF3750F74E50CC7318E34240F9A3FE8EED08.

The earliest UI verification run exposed component-level interaction gaps. The final implementation corrected them in the feature-owned paths, without changes to protected tests.
