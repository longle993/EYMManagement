Status: PASS

# Attendance regression recovery verification

The approved recovery snapshot passed the exact integration command. The run covered 865 existing API, 122 adjacent Web, and two QR browser cases. The independent review confirmed all 11 authorized paths and the four QA decisions.

[Independent review](independent-review.en.md) and [integration evidence](../catechist-attendance-report-dashboard/regression-recovery-integration.en.md)

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "snapshot": [
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs",
      "sha256": "C5E812CC1CF26A62BDBC2D19B917CB136603FB15F183EEA1ACDA9C6D3DEF0A32"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportConfirmationTests.cs",
      "sha256": "BADFBBB3E4F352133901DA82608C2302E5FD74351AA2D008D7B48C2860F208CC"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildImportWorkbookTests.cs",
      "sha256": "53D3B9AA388AFAD6C0384ECBD6EE6DDF77F9056B20BCD9A33EE80F2E39591A76"
    },
    {
      "path": "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
      "sha256": "214DC6FF1033BAA4446305B411C07BFE132C61971DECDBEBBBBBD1237D1FB5E2"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts",
      "sha256": "B4970CD26F87F80B1428E3C52DCF00E456A77FE196A13E36C3B90B35D85C8E1D"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/children.spec.ts",
      "sha256": "0440356720A083240C29F73EED9F7ECEE2532E6A603E3D12CC3177CE9D8594F8"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
      "sha256": "65363BC9F0061C81B8628F15F82F887CC2DD1343139B35C1CE3EF345568076A9"
    },
    {
      "path": "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
      "sha256": "0BEC8796FD0EACDF508492A55D7753A2B7B1159E8D5425863318DD9180DBAC4C"
    },
    {
      "path": "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
      "sha256": "9207C5D8323772B6E79E277163879FE9E12C49108DF99F13A853F99FA98D5347"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/Children/Export/ChildExportHttpTests.cs",
      "sha256": "4AD44106E7BAE7ECFACF6802D39F95AFB223922BE63E2A8A4D30771307D13B2B"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
      "sha256": "3B6C6806E9CEB5ACF34F91A636AA7AF9AC0271B2E050A2E881D2DBF8BFBEF919"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/attendance-regression-recovery/spec.business.en.md",
      "sha256": "39B0FBD9717C8C5217793171AB10F642405B1085625749BF25FAFAC7F5AA8D2F"
    },
    {
      "path": "docs/features/attendance-regression-recovery/plan.en.md",
      "sha256": "BDEE51FF90A6C51D77319B2A46AA259F3948289C1A3ED635F86A963BF2E9F4B3"
    }
  ],
  "review": {
    "status": "pass",
    "author": "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/46223a21-15c4-461f-bb8b-403925e3b512",
    "reviewer": "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:9cda8fb9d466a68b5244808772f89c6c0b0e8e06935c4173578b27539b78e907",
    "evidence": {
      "path": "docs/features/attendance-regression-recovery/independent-review.en.md",
      "sha256": "DB419E78977503C0B3E5A817628A91EAB8D102127E0763C45C4BCF3CD5B881B1"
    }
  },
  "test": {
    "command": "node scripts/verify-attendance-reporting.mjs",
    "exitCode": 0,
    "evidence": {
      "path": ".artifacts/attendance-regression-recovery/final-integration-reset/recovery-test.log",
      "sha256": "7B07932E1088A3F7B5FB20EB284B1D01B89177C2F11DFD808B0209FAFF4418DA"
    }
  }
}
```
