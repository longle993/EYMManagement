# Stage 6 replacement test candidate evidence (Dashboard admin fixture, `AC-11–AC-13` synchronization & teardown keep-alive fix)

## Scope and fingerprints

Only `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` was modified for this replacement test candidate. Production Web code, backend code, shared `tests-cutover/https-fixture.mjs`, `playwright.config.ts`, `test-lock.json`, workflow state, and archived QA decisions were left untouched.

| File | Prior Report Lock SHA-256 | Rejected Round 2 SHA-256 | Candidate SHA-256 |
| --- | --- | --- | --- |
| `src/EYMManagement.Web/tests-attendance-reporting/attendance-reporting.spec.ts` | `4C120F5B55233C77D2AC722F14721ED2454AB0208C0094D60778211F1B9B2FCB` | `988EA935E108204C16E2333940320A97C1940D4E5F538B82AF7072C4C62B86CF` | `CBCA44476367FB5F627FEA4B7D0945CB18510DB169B5CD98C5D87EFA9C5131DB` |

## Root-cause diagnosis of QA-02 (teardown stall)

Inspecting QA round 2's trace (`.artifacts/dashboard-web-relock-qa-round-2-01a2d0af/.../trace.zip`, SHA-256 `BC46D3E2A313E836DE58E9BC41002DDBB79AAA7EDF9D0CD3AA56D2434E37C21A`) and instrumenting Node `https.Server.prototype.close` / `http.Server.prototype.close` via a diagnostic preload (`.artifacts/diag-teardown-preload.cjs`, without touching `tests-cutover/https-fixture.mjs`) isolated the exact stall:

1. Immediately before teardown, `AC-11–AC-13` selects the first layout, firing `PUT /api/dashboards/selection` → `204` (`+33539ms`, duration `278ms`) over Chromium's HTTPS keep-alive socket pool to `ingressServer`.
2. In `tests-cutover/https-fixture.mjs:656`, `fixture.close()` awaits `new Promise((r) => ingressServer.close(r))` before killing `apiProc` and dropping the LocalDB database. Node's `https.Server.close()` waits for all active/idle keep-alive sockets to close.
3. Because Playwright keeps `page` and `page.context()` open until After Hooks (which run *after* the test body's `finally { await fixture.close(); }` block), Chromium held the HTTPS keep-alive socket open into `ingressServer`:
   - **Before fix (diagnostic preload on `AC-11–AC-13`):** `ingressServer.close()` stalled **`6,098 ms`** in isolation (and **`~110,000 ms`** under QA's `--trace on` full run), while `redirectUpstreamServer.close()` finished in `2 ms` and `redirectSinkServer.close()` finished in `1 ms`.
   - **After fix (diagnostic preload on `AC-11–AC-13` with `--trace on`):** closing `page.context()` in a guaranteed `try/finally` before `fixture.close()` caused Chromium to close its keep-alive sockets immediately, reducing `ingressServer.close()` from `6,098 ms`–`110 s` down to **`7 ms`** (`0 ms` on both redirect servers), with `trace.zip` still written cleanly.

## Complete candidate change summary (relative to Report lock `4C120F5B…`)

1. **`AC-12–AC-13, TC-10` (lines 1012–1073):**
   - Replaced invalid diacritic seed role name with ASCII `"Dashboard Test Viewer"` (`POST /api/access/roles` → `201`).
   - Completed promised admin workflow steps through accessible controls (role assignment, adding a second widget, saving layout, adding to arrangement, designating default, saving arrangement) and exact readback assertions (`widgets` length `2`, `orderedLayoutIds` equals `[createdId]`, `defaultLayoutId === createdId`).
2. **`AC-11–AC-13, TC-11–TC-12` (lines 1078–1339):**
   - Retained `test.setTimeout(150_000)` on the enclosing scenario (no timeout increase).
   - Awaited `GET /api/access/me` (`200`) on `403` before releasing the held response and opening the revisit dropdown, and replaced unbounded `page.waitForLoadState("networkidle")` with scoped selector/alert/animation-frame/response assertions while preserving the real held upstream `200 OK`, continuous marker observer, and final `expect(observedWidgetHits).toEqual([])` zero-stale-paint assertion.
3. **Guaranteed browser-context-before-fixture teardown (`closeFixtureWithContext`, lines 80–88, used in all 5 outer `finally` blocks):**
   - Inner `finally` blocks continue to dispose route handlers (`heldReport.dispose()`, `heldWidgets.dispose()`) and secondary contexts (`readerContext.close()`) first.
   - Outer `finally` calls `closeFixtureWithContext(page, fixture)`: `try { if (!page.isClosed()) await page.context().close(); } finally { await fixture.close(); }` — no cleanup errors are swallowed and `fixture.close()` (server shutdown, API process exit, LocalDB drop, temp directory removal) is always awaited.

## Verification runs and saved trace artifacts

All commands ran from `src/EYMManagement.Web` against the built Web bundle (`dist/index.html` SHA-256 `FACEDAA926B63E0BBBE435CB1C966A56BBDA6E6C695688DDD623E05402F2893C`) and isolated HTTPS LocalDB API fixture.

| Check | Command | Exit | Result & Timing |
| --- | --- | ---: | --- |
| Playwright discovery | `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --list` | `0` | `Total: 5 tests in 1 file` |
| Focused Overview (`--trace on` + preload timing) | `NODE_OPTIONS="--require .artifacts/diag-teardown-preload.cjs" node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --grep "Overview falls back before configuration" --trace on --output ../../.artifacts/dashboard-web-relock-focused-trace` | `0` | **1 passed (1.4m)** — `ingressServer.close()` completed in **`7 ms`** (`0 ms` on redirect servers); trace saved (`SHA-256 F7BDCDD09B5F2344DABD178815231995736F917926492547E7E4A9B7A2AE4D95`) |
| Full 5-case run (`--trace on`, matching QA) | `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts --trace on --output ../../.artifacts/dashboard-web-relock-full-trace` | `0` | **5 passed (2.9m)** — all assertions and teardown completed cleanly; Overview trace saved (`SHA-256 EFE9BCE5EBFD19FFA23B16B06144F4B769452026909FE3047B695FAD13161C86`) |
| Unchanged full 5-case Web command | `node ./node_modules/@playwright/test/cli.js test --config tests-attendance-reporting/playwright.config.ts` | `0` | **5 passed (2.8m)** — `AC-03`, `AC-07`, `AC-01`, `AC-12–AC-13`, `AC-11–AC-13` all passed |
