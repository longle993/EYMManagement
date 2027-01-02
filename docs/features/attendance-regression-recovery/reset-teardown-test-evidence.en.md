# Browser self-reset teardown evidence

The locked integration passed 865 API regressions, 139 Web unit tests and 121 of 122 general browser tests. The remaining replacement-session case reported an active original-tab logo request ending during Playwright teardown. The failure was also observed on the normal checkout in the separate broad Web run.

The two self-reset variants unregister the original tab routes after the assertions. They tolerate pending route callbacks cancelled as the page is disposed. The replacement tab still drains its existing handlers. The permission, session replacement, sign-out, role, and exact one-write checks are preserved.

- Red run is .artifacts/attendance-regression-recovery/final-integration-retry/integrated-test.log at line 379. The same original-tab error points to the shared test proxy and the logo GET.
- Waiting for all original-tab callbacks timed out in the exploratory run. The final teardown unregisters handlers with Playwright cancellation handling after the behavioral assertions have finished.
- An isolated copy of the final candidate with one relative fixture import adjustment passed both cases three times on the normal Vite development checkout. The candidate ran with Node 22.22.2, Playwright and Chromium.
- Manifest SHA-256 `C867D3CE033B155EA929EAC72CA25F2394FCA2F3ECA83B03CBED773E3D7A0641`.
- Focused candidate log SHA-256 `0B44C21238CB526FE0B5C5DDD833582AB75FEBB6035C910D704F08D695DDA4C0`.
