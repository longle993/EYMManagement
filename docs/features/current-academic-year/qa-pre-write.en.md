# QA authorization for test preparation

QA context: /root/historical_test_lock_intake. Decision: explicit pre-write approval in the coordinator conversation, conditioned on the independent Checklist round 3 passing for Tasks SHA-256 F2DC169E78EF4D1A321063F043BE42C7ABAE60ECF0815FBDE5DDCF840B08DA67.

The QA context independently checked the recovered archive against 43 pins for each API lock and 13 for the lesson-scheduling lock. Its decision authorizes recovery of exact approved bytes only where normalized UTF-8 content matches the feature checkout. Preserve the Checklist-frozen manifest and report. Record the before and after hashes for recovery and verify all five saved locks before test authoring.

Applied to jwt-identity, excel-import-export, catechist-classroom-excel, and catalog-excel-openapi-followup:

- Add tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs.
- Add tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs.
- Add tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs.
- Edit tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs only to extend the ordered migration history.

Applied to lesson-scheduling:

- Edit tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs to permit later migrations and keep the predecessor adjacency, lesson schema and grant behavior, and restart checks.

Use the existing scope, filter and exclusions for each historical lock. QA will review the exact candidate and execution evidence for every replacement. This decision is the Test preparation authorization.
