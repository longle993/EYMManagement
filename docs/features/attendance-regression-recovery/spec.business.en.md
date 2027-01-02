# Attendance regression recovery

The owner approved a separate scope to resolve pre-existing regressions that block the Report and Dashboard locked verification.

- AC-01. Import regression fixtures match the workbook configuration they exercise. Mode restrictions, publication changes, import merge behavior, and formula-handling assertions remain meaningful.
- AC-02. The focused workbook cases pass against the working baseline. Any further blocking API or browser cases are investigated from actual regression output.
- AC-03. Affected active test locks receive fresh QA decisions before candidate inputs replace live locked files.

The initial slice is limited to test data and fixtures. Application behavior and export acceptance remain covered by their existing contracts.
