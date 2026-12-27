# Test intake for the current academic year

## Baseline runtime evidence

The code base is a6de67cedb2175291df9cd06d2c9d40e0928b12f. Activity through Checklist changed feature records and the feature-specific test-path override. There were no source or test changes for either run.

| Existing suite | Exact command | Exit | Result |
| --- | --- | --- | --- |
| Pagination | dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts | 0 | 18 passed, 0 failed, 0 skipped |
| Lesson scheduling | dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts | 0 | 19 passed, 0 failed, 0 skipped |

These runs establish pre-feature regression evidence. The new lookup, selection, audit and filtered-index cases require the independent Checklist and Test exits.

## Historical lock evidence

In the working checkout, all five affected historical CheckTestLock calls stopped on stale business approval. The coordinator repeated each command on a separate, canonical LF Git archive of the same base using git -c core.autocrlf=false archive and the unchanged Verify-Workflow.ps1.

| Historical feature | LF archive result |
| --- | --- |
| jwt-identity | Exit 1. Locked test scope or content changed. |
| excel-import-export | Exit 1. Locked test scope or content changed. |
| catechist-classroom-excel | Exit 1. Locked test scope or content changed. |
| catalog-excel-openapi-followup | Exit 1. Stale business approval. |
| lesson-scheduling | Exit 0. CheckTestLock passed. |

The coordinator subsequently recovered the 15 required mixed-ending pins in the canonical LF archive. Source bytes came from the original checkout and matched each historical pin; the archived PersistenceTests.cs was retained. All five CheckTestLock checks then passed on the recovered archive. A read-only comparison between this archive and the feature checkout confirmed that every required recovery differs only by line endings. The original approved English business and plan bytes were recovered and the reapproval request was withdrawn.

Before any protected edit, obtain QA authorization for the specific additions and changes in Tasks. Preserve all prior scopes. Use the exact approved commands and recorded evidence when QA considers replacements. The coordinator will delegate eligible code work to Antigravity Gemini Neon with thought_level medium.

## Test preparation status

The independent Checklist round 3 passed. Independent QA then authorized pre-write preparation. Recovery in the feature checkout restored the 52 exact pinned files using line-ending-only differences, and CheckTestLock passed for all five historical locks. The recovery manifest preserves the before and after fingerprints.

The unfiltered API acceptance baseline ran on the pre-feature build before test authoring. The exact configured command exited 1 after 8 m 32 s with 734 passed and 5 failed. Several failures involved web host startup or closed SQL connections. A LocalDB process restart coincided with the failure interval. The coordinator is retrying the five affected methods against the pre-feature binaries under lower runner concurrency. This run is baseline evidence only.

The Test-only candidate is assigned to Antigravity Gemini Neon Medium. The Test author owns only the five explicitly authorized test paths and an evidence draft. Independent QA will review the resulting candidate before the exact lock and production implementation.
