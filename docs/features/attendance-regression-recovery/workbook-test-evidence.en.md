# Workbook regression Test Lock replacement evidence

The three candidate files are staged outside live test scopes. The five failing tests all passed against the current application after substituting only those Compile items through MSBuild. Existing assertions and the Excel-saved binary fixture are preserved.

- The two Catechist deployment cases intentionally publish English column headings. The staged fixture now fills those English headings rather than using the localized default helper.
- Child confirmation inputs now use the sheet name registered by the active localized deployment in the same test.
- The Excel-saved calculation-chain case now configures the exact English sheet and headings in its embedded workbook. The original workbook and expected formula locations remain intact.
- Command and result: .artifacts/attendance-regression-recovery/workbook-candidate.log. Five passed, exit 0. Original current Report/Dashboard lock still passes; no live locked inputs have been changed.
- Candidate manifest SHA-256 10BB65658A3875E3B13FD2947533B444E60D6A88FD779793B28065FF0E042BCC.
- Executed TRX SHA-256 C45C3E7F8C0E846D0F0E082B46CFE7FF5286E581A4CEEFCDA3CB99B31066B355.

| Live project-relative path | Original SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs | B72FFB3A76125BCCBBE5066F92B8FEC69B52E10A1916AE4664B88601885DD1FF | C5E812CC1CF26A62BDBC2D19B917CB136603FB15F183EEA1ACDA9C6D3DEF0A32 |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportConfirmationTests.cs | DC071EECE6AEFCB351192C07DEC7F80D4D2BBB97C2DA55B56692F945C6B77222 | BADFBBB3E4F352133901DA82608C2302E5FD74351AA2D008D7B48C2860F208CC |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookTests.cs | 8E195E1199D42736BD536C98F62408486192F5A0560B510EF72144E628E62D38 | 53D3B9AA388AFAD6C0384ECBD6EE6DDF77F9056B20BCD9A33EE80F2E39591A76 |
