# Test lock replacement evidence — Frontend operations follow-up

The [original test evidence](test-evidence.md) and the original lock candidate `BE8C0353D6377CBAB8EE9C3986571F0632F7051D6131D543813527C306943CD6` remain part of the Stage 6 history.

The selected fixture row changed in `src/EYMManagement.Web/tests/e2e/year-read-scope.spec.ts`. The stale classroom export case requires a successful singleton delete to start a list refresh whose 503 response invalidates the in-flight export. The original classroom `CC-01` has an active assignment in the fixture, so the real API contract and fixture both reject its singleton deletion with `resource_in_use`. The replacement `CC-02` is in the same current academic year and has no such dependency. All assertions on the exact workbook request, failed list refresh, disabled export action, and absent download remain intact.

The single-child deletion conflict regression in `src/EYMManagement.Web/tests/e2e/frontend-operations-followup.spec.ts` still checks that the confirmation presents an error and that the selected child remains. It now dismisses the confirmation through its Cancel button before looking for the row by its accessibility role. This allows the standard dialog to retain modal focus and avoids the inherited cross-feature change to the shared FormDialog.

Targeted command under Node 22.22.2 and pnpm 10.32.1:

```text
pnpm --dir src/EYMManagement.Web exec playwright test tests/e2e/year-read-scope.spec.ts -g 'stale classroom export is discarded when list verification is lost'
```

The prior input exited 1 on the deletion confirmation remaining open. The revised input exited 0 with 1 passed. Running both corrected cases against the inherited implementation produced 1 passed and 1 failed. The conflict case saw the error but could not dismiss the confirmation because switching modal mode made its Cancel button briefly inert before it detached. The green run after restoring a standard modal must prove both cases. The configured full lock command remains `pnpm --dir src/EYMManagement.Web test:acceptance`.
