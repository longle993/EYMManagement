# WebAccess test-lock replacement evidence

The configured web-login-and-access command ran from this isolated candidate on Node 22.22.2 with pnpm 10.32.1 and exited 0. Its API lane passed 11 cases with zero failures or skips. The Web acceptance command passed 138 Vitest and 62 Playwright cases.

Log: web-access-lock-ordering-candidate.log. SHA-256: B350340472A766E93382D85C65034D7F7A00328D58BA87251A123E6EDCF79517.

The source matches the independently approved controller SHA-256 6CBA74A46B9F7047ACC1F6ACECA0FE36CBB6B37966A1621E27F504505074E2CE. The test postimage is F94F47A7075BA0F6F6C1729CA977B013C6A5BF75A8087FEB0695E48310BF8E7D. The prior QA request is covered by browser assertions before releasing the held response and before releasing the search debounce. The original Playwright configuration was preserved.

