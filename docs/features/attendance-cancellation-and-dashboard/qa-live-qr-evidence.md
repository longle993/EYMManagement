# Stage 6 live QR regression evidence

Continuation of qa-amended-regression-evidence.md, which provides the completed reporting, full API, pagination and bulk-delete command results. The only additional changed test input in the same isolated mirror is src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts. The user explicitly approved this scope after the live QR runner reproduced the duplicate button name. The source baseline and all previous candidate changes are preserved.

The selector now targets the workspace for the scanner action and its denied-state assertion. The separate live registration test uses the existing fixture API to create a current academic year in its disposable test database. The scenario retains its create, reload, edit and cancel checks. The exact dedicated QR browser command ran both cases against the final candidate and exited 0 with two passes. An exploratory run passed the scanner and timed out at fixture registration because PowerShell replaced accented text in the staged locator. The final candidate restored the original UTF-8 labels.

The previous Stage 6 evidence and its original overlay manifest remain byte-identical. The final aggregate still requires a completed green run on implemented sources. The resumed aggregate already completed on the previous snapshot with only the expected feature reds, scoped QA evidence and explicit supplemental executions for the portions short-circuited by the lesson feature reds.

- .stage6/overlay-live-qr-sha256.json 91BB914255DC04EFFF2D1AB227E65E6BAB2B263681C786ADDA6A0EDB8145B113
- .stage6/amended-qr-browser.log C64E916DB57D51B3DA53BCA523E7264A41483F9AE16679E765BBD81FF4DBD057
- .stage6/amended-live-qr-final.log DED36B38B0B7E4D84DE654C51ECD17BA5FE6494759A28B3EFF8B40D03E87F16C
