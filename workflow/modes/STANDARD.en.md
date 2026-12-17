# Standard

Use Standard for application changes that have no [Hard trigger](../ROUTING.en.md) and need more than Fast. The coordinator may perform ordinary specification, planning, build, and verification. Keep authors and independent approvers in separate contexts whenever independent approval or review applies.

| Stage | Work and exit evidence |
|---|---|
| S1 Specify | Resolve material ambiguity. Record scope, non-goals, business rules and numbered acceptance criteria in the English business spec. Obtain applicable business approval. |
| S2 Plan | Record affected components and contracts, risks, dependencies, testing, rollback considerations, and ordered tasks mapped to acceptance criteria in the English plan. Add a technical spec and obtain independent Tech Lead approval where the technical decision or repository policy requires it. |
| S3 Build | Implement small verifiable slices. Run meaningful tests, capture expected failures for new behavior where applicable and verify passing tests after implementation. Observe affected Test Locks and obtain a new QA-approved lock when required. Record actual test results and criterion coverage. |
| S4 Verify | Verify the diff, acceptance criteria, and applicable regression checks. Obtain required independent review and resolve blockers. Record actual evidence against the current revision or fingerprinted snapshot, including PASS, FAIL, or BLOCKED. |

Keep `workflow.json`, `spec.business.en.md`, `plan.en.md`, and `verification.md` in `docs/features/<feature-id>/`. The plan includes analysis, ordered tasks, and the [authorized path list](../README.md#check-state-and-closure). Use existing templates where suitable. Add artifacts for gates that apply to the work.

Use the verifier's existing artifact layouts when formal approvals or Test Locks apply. A request can establish precise scope. A formal digest approval requires a genuine decision on the exact candidate. A required Test Lock uses the existing approved business and plan artifacts, QA decision and evidence. Check lock integrity and run the configured test command separately. An applicable gate with missing, stale or unavailable evidence blocks PASS.

At Verify, record the [closure evidence](../README.md#check-state-and-closure) and run CheckClosure. Confirm the applicability and provenance of each gate before recording the final verdict.
