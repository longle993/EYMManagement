Status: APPROVED for the exact reporting owner replacement candidate. Stage 7 final verification remains BLOCKED.

# QA decision for the protected HTTP allowlist

Hard / Codex / qa-test-engineer. Independent T3 project chat mcp:launch:3283a18ca9a2af9e97d1c6128d72cf0e72edcec93c3947693bd2a68734a050bd, Codex session 01a2d543-f798-7ca3-87b8-2739fdc03097. Stage 7 implementation author /root/senior_dev_resume. This review covers the allowlist change and the reporting owner replacement only.

I approve catechist-attendance-report-dashboard candidate BF3750DA060449567E6401CEE7EB4431831513C411D35451D30C95A17B92C2EC for the exact reviewed inputs. PowerShell 7.7.1 workflow/scripts/Verify-Workflow.ps1 PreviewTests catechist-attendance-report-dashboard -ProjectRoot <mirror> -Evidence docs/features/attendance-cancellation-and-dashboard/implementation-report.md reproduced that digest in C:/Users/Admin/AppData/Local/Temp/eym-attendance-stage6-4c9a5c8a. The evidence SHA-256 is 984426D9F080F6F1A12EFA24DE69377C219E08FE81A20EB7EC7204D71CCE62A8 in both checkouts.

Against the approved reporting lock 9957648832360EC5567787A3FBC61150102AEE362BC681553B5D3FD6C09A6BA5, the approval documents, command, scope, and exclusions match. Of 161 protected file fingerprints, only src/EYMManagement.Web/src/services/http.ts changes, from C929D771877799A6565268B0C79BB3841C95C449527BC091CA51B2438F281E0B to 5DFFDFB282B73DAC98CC2B023B7FAE5D7F95636D0739503BA392B377F533A315. Removing the two inserted allowlist lines reproduces the original bytes. current_academic_year_changed enables stale-year recovery on create under TC-05. lesson_schedule_ended enables the cutoff response on cancel under TC-01 and TC-02. Both use the existing allowlist and the schedule service's explicit error handling.

## Verification and release condition

I verified all 51 tested snapshot hashes and the manifests and logs referenced by implementation-report.md and implementation-owner-regressions.md. The owner regression record matched SHA-256 ED6FA573827E82F72D9327CD0E9D2611B07D11F4F1025748587ECB64F299D0B6. Reporting API passed 46/46 and reporting browser passed 7/7. Typecheck, lint, build, OpenAPI drift, and the focused feature command passed. Backend Operations and Web Access exact commands passed. The reporting aggregate exited 1 after the nested full API run reported 864 passes and one failure. Supplemental lesson scheduling, pagination, bulk delete, and dedicated live QR suites passed on the same source snapshot.

The failure is AttendanceContractTests.Schedule_and_catechist_protection_follows_the_last_check_in_and_the_normal_cutoff, AttendanceContractTests.cs line 249. The old assertion expects 409 lesson_schedule_started at the later session's start after attendance is removed. The observed 204 agrees with TC-01, which allows an otherwise eligible cancellation until the final persisted occurrence ends. The assertion file is byte-identical in the mirror and active checkout.

Overall completion requires explicit user approval to expand the change scope to the legacy assertion, then independent QA review of the corrected test and exact new digests for affected owners. Both the reporting and QR locks fingerprint that file, so any approved edit supersedes this exact reporting candidate and requires fresh approval for both affected lock replacements and verification of the locked commands. The exact reporting and QR aggregates must exit 0 on the resulting fingerprinted snapshot before final verification can pass. This decision records the current allowlist approval. It does not grant scope permission for the legacy test or establish a successful aggregate.

No source, test, or lock was edited. No tests were started.
