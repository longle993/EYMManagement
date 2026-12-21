# Child Excel capacity and deadline evidence

The frozen second OpenAPI candidate passed both exact OpenAPI cases, all 44 new-feature cases, and all 175 JWT and shared-fixture cases. The exact Excel runner executed 278 cases, with 276 passed and two failed. Runner log SHA-256: 958FA2886F0BC0AFBF99DFF028A71C3C2E243FF8164C5E70116D1DCFE1D0CB0E.

Both failing inputs come from the Child export row-boundary theory. The within-limit input explicitly returned 503 excel_busy in place of 200. The over-limit input returned 503 in place of 422, and its assertion did not capture the problem code. The within-limit failure confirms that the operation's deadline or admission path can intervene before the capacity assertion. The reported case times and the earlier isolated 2/2 result point to elapsed-time sensitivity. The precise cause of the over-limit 503 remains unconfirmed.

The production operation has a 60-second TimeProvider timer. Existing tests independently exercise deadline behavior. A deterministic clock restricted to the capacity theory is a candidate test-fixture correction, pending scope and QA approval. Preserve 200/422, content, full row-count and cleanup assertions. No production timeout or test has changed in this investigation. The Excel successor and promotion remain blocked.
