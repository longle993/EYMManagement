# Amended Stage 5 Checklist and Stage 6 QA handoff

Hard, Codex, project D:/LongLe/Code/EYMManagement, HEAD 20cb79fac2b838189a65c615d16e784236a8310c plus captured dirty baseline. Coordinator T3 thread 052ab26b-a942-4a71-b6b8-f2ca3712de47. Prior Checklist PASS is included. Prior author and verifier roles are in the existing handoff. Enter the qa-test-engineer role from .codex/agents/qa-test-engineer.toml. Record the fresh T3 thread identity in your reports.

The user explicitly approved a single QR test selector change after the previous Checklist passed. The amended scope adds that path to tasks.md and baseline.json. No business or technical specification changed. Check approvals, verify these fingerprints, and recheck the prior Checklist result against the amendment. Write checklist-report-qr-amendment.md for Stage 5, referencing every original criterion and the new regression recovery. If Stage 5 passes, independently review Stage 6, including feature red and existing green and all seven owner lock decisions. Write qa-test-decision.md, listing each exact candidate digest and approved or blocked with reason. Keep all test sources and locks unchanged. Do not run the entire aggregate again. Use the saved scoped logs and exact inputs.

Stage 6 mirror is C:\Users\Admin\AppData\Local\Temp/eym-attendance-stage6-4c9a5c8a. The common project-relative evidence for PreviewTests is docs/features/attendance-cancellation-and-dashboard/test-candidate.md. Use the PowerShell 7 found at C:\Users\Admin\AppData\Local\Temp/eym-workflow-pwsh/v7.7.1/pwsh.exe. Parse mixed-encoding resumed logs by stripping NULs if necessary. Check approved or blocked independently per owner. The reporting aggregate did not complete. The final aggregate will still need to run on the implementation. Treat the pre-amendment and post-amendment candidates separately where relevant.

- docs/features/attendance-cancellation-and-dashboard/spec.business.en.md 0B86F68EAA84E2588792A98F9E2249837ACB66351C1E5916FD1F954C95736E36
- docs/features/attendance-cancellation-and-dashboard/spec.technical.en.md E3A83A4A6DBAA0802F95BBE79032670FD1C103BA8631DD6DCEB9EC1EB89D3D56
- docs/features/attendance-cancellation-and-dashboard/plan.en.md 9C1A4DA786DE63B74DC075F4B9FBF7F52B66CCEEBDF1A6114AE24AF98443E81C
- docs/features/attendance-cancellation-and-dashboard/approval-business.json FB8625757C06388CB4690F0531ADF23144F5CD0AE37CCEF4370ACAB762AA21E0
- docs/features/attendance-cancellation-and-dashboard/approval-plan.json 04D7044CA54074C9539BD47308A7982AA121DE0454708FBA067B532C49BCD7FD
- docs/features/attendance-cancellation-and-dashboard/analysis.md E86423B7A6DD76AEDBC89F2D125A701BB4F00D45918DFCF2A796C5E4B1DC6368
- docs/features/attendance-cancellation-and-dashboard/tasks.md 8826D3228464D605585D2FE67420AA00F42E7A88120C5D411D042D3A93F69142
- docs/features/attendance-cancellation-and-dashboard/baseline.json C71575FE9938A8F9A58E02CEDF16C58A0F1E1E04D9AC5640F2DFEBE20A9653C9
- docs/features/attendance-cancellation-and-dashboard/checklist-report.md 99B97883B2EFA9246487557A9B9BDDFA1A16AEA04D84EE8F42CF70F47599A0C5
- docs/features/attendance-cancellation-and-dashboard/test-candidate.md 97316647D6CFEDE79A62266DB759E23EE91BF71CE35975EFDC98ABDF0EEDCA75
- docs/features/attendance-cancellation-and-dashboard/qa-baseline-review.md 7E4F442FE78A9818B4362D6C04483FFAC64D68654FE3533D2AAAFF83E4D26C3D
