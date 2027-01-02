# Browser regression Test Lock replacement evidence

The separately authorized Standard recovery updates five browser test inputs and the shared list create hit target. The manifest identifies all six paths and their before and candidate fingerprints. Live browser test inputs are unchanged.

- The navigation tests scope matching links to the main navigation so Dashboard shortcuts can coexist with the menu. The permission revocation assertions remain in place.
- The children tests retain viewport, compact pagination, cumulative count, and selection assertions. They measure the footer under the table and the toolbar and search on their bottom-aligned row. The create action has a 44 px minimum hit target.
- The QR tests verify the decoded QR in the PDF and both name fields, exercise schedule selection from the keyboard, and observe the access refresh while the scan reply is held. They still check camera teardown and suppression of late feedback. They close browser contexts before the disposable HTTPS host. Recurrence assertions wait for the reloaded list following both creation and cancellation.

- Staged manifest SHA-256 72DB14A957D64C4695908709A191DE62C1065F59044906FA74A0C30772B1D6F6.
- Eight focused Web cases passed on the staged production build. Log SHA-256 60955B04ECD3C93772C321D5D921C63A9E7A66599C3BF8D77E5EC02D6B6B0D46. The staged Vite dev copy hit cold page-load timeouts. The locked integration run uses the normal checkout and Vite dev configuration.
- The isolated QR scanner passed with an explicit visibility-triggered refresh and preserved its held-response assertions. The recurrence case passed in the prior run with keyboard selection, then a slow post-cancel reload in the traced run exceeded its default five seconds while still loading. The final candidate extends that single reload assertion to the already used 15-second list bound. A new two-case run was started for independent review.
- The workbook fixture replacement remains in the baseline for this candidate. The five browser test changes are the only additional locked input changes. Closed historical locks retain their reviewed fingerprints.
