# Locked QR attendance verification after Converge corrections

Workflow-Snapshot-SHA256: 93E05D04DD4BC41486E7300E11A0A5CC1B067DBBF2F8CB6FC6BF09ABE92EF342

Command: `node scripts/verify-catechist-qr-attendance.mjs`.
Exit code: 0.

Passed 896 API tests across four projects, 139 frontend unit and component tests, 68 frontend acceptance browser tests, and two authenticated QR browser scenarios.

The output is `.artifacts/qr-final/converge-round-2/locked-verification.log` with SHA-256 `5E2D7154E209A0A6131B78BD4C8420D84B262BABBF154244CB5A18BE926D3002`. The UTF-8 copy is `.artifacts/qr-final/converge-round-2/locked-readable.log`.
Node 22.22.2, pnpm 10.32.1, .NET SDK 10.0.405 and SQL Server LocalDB ran the verification.
Every scoped input matched the frozen candidate after the command exited.
