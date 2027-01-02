# Child workbook export retry synchronization

The approved attendance integration reported an intermittent failure in the existing child workbook export regression. The first workspace drain assertion, after cancellation and server completion, passed. The second assertion at ChildExportHttpTests.cs:769 ran after the retry body was read but while the server still owned its temporary stage. The successful workbook remained readable. See the first integration log for the stack trace.

The candidate adds a second label to the existing request observer and uses it to wait for the retry pipeline to complete. It keeps the request, real workbook and literal cell assertion, the immediate workspace drain and quota checks once processing ends, and the original cancellation assertions. The existing test deadline bounds the synchronization.

- Measured red in .artifacts/attendance-regression-recovery/final-integration/integrated-test.log at line 230. The separate preceding broad API run passed 865 of 865, consistent with an intermittent test race.
- Staged compile substitution replaces one test file only. The focused test passed 1 of 1. Application and runner inputs keep their existing versions.
- Manifest SHA-256 `645B863E939B6A4759CF4406D646EB701E66A10A1FFA620D499608FC325373E2`.
- Focused candidate log SHA-256 `13AC0C27B1B208AD3A33F36E26E2CE00F623C5BC62F33C82107810D044DF6CED`.
