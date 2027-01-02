# Test lock replacement evidence — Browser synchronization

This candidate replaces lock `32C67130331454B6C86F9F3652853C780EF9700B17FC4844066D2EF4E2ED274C`. The already-approved changes to the stale classroom export fixture and child deletion confirmation remain in place.

The full Playwright run reported 113 passed and two timing failures. The assignment search regression observed the updated URL before the fixture recorded the new page request. It now waits for the exact same catechist filter assertion on the latest assignment request. The replacement-session reset regression closed its second browser tab while an intercepted HTTPS asset response was still being disposed. It now drains that tab's route callbacks before closing. The assertions about the committed reset, stale response, number of writes, and replacement session identity are unchanged.

```text
pnpm --dir src/EYMManagement.Web exec playwright test tests/e2e/year-read-scope.spec.ts tests/e2e/access-admin.spec.ts -g 'a late catechist option reply|a self reset leaves the replacement session' --repeat-each=3 --workers=6
```

Exit 0, 6 passed on Node 22.22.2 and pnpm 10.32.1. The configured full acceptance command stays unchanged. The two Vitest regressions reported in the same full run were addressed in production and passed independently without modifying their locked inputs.
