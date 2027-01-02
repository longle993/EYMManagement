# Workbook fixture Test Lock review

**APPROVE** the three workbook fixture corrections for the Attendance Report and Dashboard Hard Stage 6 replacement Test Lock. The canonical `PreviewTests` digest is `1F38EEE0086E230A59CFBC4C8F08D292F2644E4412E88F39585AD74816720EB9`. This approval applies only to the three files in the candidate manifest. Apply it after preserving Converge round 2.

## Review context

Independent QA on 2027-01-01 for the separately authorized Standard-mode recovery, Codex profile, Standard service tier. QA used the English plan and evidence and project-local `pstack:tdd` at `270c71fa27e0f5128a073424e3e6fe3042606555`. The shared checkout was at base `b29b114c851800834640830bceb2ae64b40c2f16` with local feature changes present. The independent Codex session was `01a2d116-b21b-7341-a990-81491a8e4a7f`. This review did not author the candidates or their submitted evidence.

## Fixture review and independent results

The manifest SHA-256 is `10BB65658A3875E3B13FD2947533B444E60D6A88FD779793B28065FF0E042BCC`. Each live original matched its original manifest hash, and each staged compile item and its lock-image copy matched the candidate hash. The MSBuild target substitutes exactly those three files in `EYMManagement.Api.Tests`. The submitted green TRX hash is `C45C3E7F8C0E846D0F0E082B46CFE7FF5286E581A4CEEFCDA3CB99B31066B355`.

| Test | Result with live original | Result with staged fixture |
| --- | --- | --- |
| `Recognized_mode_rejected_by_selected_deployment_template_without_writing` | Localized heading lookup failed on the English deployment workbook | Passed |
| `Replacement_deployment_with_same_ID_rejects_previous_preview_revision` | Same heading lookup failure | Passed |
| `One_overwrite_merges_changed_preserved_cleared_and_unmapped_values` | Overwrite preview returned 422, expected 200 | Passed |
| `Only_exact_preview_actor_bytes_template_mode_and_authentic_token_can_confirm` | Independent preview of the reserialized workbook returned 422, expected 200 | Passed |
| `Desktop_Excel_saved_calculation_chain_allows_a_skipped_formula_but_never_an_effective_formula` | Overwrite report expected one result and returned zero | Passed |

- `TemplateTransportTests.cs` finds the headings published by the English synthetic deployment while keeping the same row offset and person data. Mode rejection, write counts, stale revision rejection, and confirmation against the current revision remain covered.
- `ChildImportConfirmationTests.cs` uses the configured localized worksheet name in both fixtures. The overwrite field, audit and receipt assertions remain in place. The reserialized workbook still explicitly differs in bytes, must preview independently, and remains subject to the exact actor, bytes, template, mode and token checks.
- `ChildImportWorkbookTests.cs` supplies a test-local deployment matching the embedded Excel workbook's English worksheet and four headers. The binary fixture matches its locked hash `BA5846482CC3EE83455A0A59E7D1A2B81B977EEA718CE7BF1237C20FFDBDAEFE`. The test still checks calculation-chain cells A1, A2 and B4, rejects the effective formula at B4 in overwrite mode, and verifies the skip and create on confirmation.

QA ran the same five exact fully qualified names on .NET SDK 10.0.405 with separate build outputs under `.artifacts/attendance-regression-recovery/independent-qa`. The candidate run used `-p:CustomAfterMicrosoftCommonTargets=<absolute path to candidate.targets>` and exited 0 with 5 passed. The live original run omitted that property and exited 1 with 5 failed. These failures match the recorded pre-feature working-checkout baseline.

| QA evidence under `.artifacts/attendance-regression-recovery/independent-qa` | SHA-256 |
| --- | --- |
| `candidate.trx` | `2341B69AB007CB4F0C9F3BA10E650ADDBFD47890A698DC141DC112DC5BF7D704` |
| `original.trx` | `981E57A08F746B9D632506D857EA5E653452F8FAA674D5BE5AF529DF3620DD0F` |

## Lock verification

PowerShell 7.5.4 returned the approved digest from the staged verifier.

```powershell
& .artifacts/attendance-regression-recovery/lock-image/workflow/scripts/Verify-Workflow.ps1 PreviewTests -FeatureId catechist-attendance-report-dashboard -Evidence docs/features/attendance-regression-recovery/workbook-test-evidence.en.md
```

The canonical preview kept all 26 scopes, the command `node scripts/verify-attendance-reporting.mjs`, the exclusions and the three approved document fingerprints. Exactly three of its 161 test input fingerprints changed. The submitted evidence fingerprint is `483BA18F5CB5C95EF99C3DBEC83CD68F93E8F82018C40345E96199A355792E4E`. The old Report and Dashboard lock `68EC10FE7D6CC23B08D4CD6069D4416008588F92EFA1FC404E39634AC1537121` passed `CheckTestLock` on the live checkout and rejected the three replacements in the isolated lock image with the expected test-content mismatch.

The fixture fingerprint scan covered 133 active and historical JSON records. Of the 94 records with a direct fixture overlap, 10 are active and 84 are archived. The two archived Report and Dashboard records match all three originals. The other 82 archived overlaps have at least one pre-existing fixture mismatch. Every overlapping archived record differs from the staged candidate fingerprints.

The nine other affected active records already differed from the live checkout on `ChildImportWorkbookTests.cs`. Each returned the test-scope or content mismatch from `CheckTestLock` before any fixture integration.

- `account-catechist-and-year-access`
- `backend-operations-followup`
- `catalog-excel-openapi-followup`
- `catechist-attendance`
- `catechist-classroom-excel`
- `catechist-qr-attendance`
- `current-academic-year`
- `excel-import-export`
- `jwt-identity`

The full locked command remains pending for the coordinator's post-integration run. Other baseline regressions and other lock replacements require separate review.
