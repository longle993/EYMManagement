# Route application changes

The coordinator inspects the expected behavior, affected requirements, entry points, callers, data, dependencies, existing approvals and locks, and test scope before implementing. Use a current Graphify graph when useful and verify consequential findings in source. Read-only requests and workflow maintenance follow their own scope. Changes to workflow gate enforcement require independent design review and regression evidence.

Resolve a Checklist or Converge handoff against the existing feature state and review contract before considering new work. Preserve the runtime profile separately from execution mode. An existing feature without mode metadata resumes as Hard with its recorded approvals, locks, stage evidence, and Converge history.

## Choose a mode

Select Hard if any of these applies.

- Authentication, authorization, identity validation, or trust boundaries.
- Architectural change or database-provider replacement.
- Destructive migration, irreversible operation, or material data-loss risk.
- Transaction semantics, concurrency, locking, or critical consistency guarantees.
- Breaking public API or integration contract.
- Cross-module business invariants.
- High-risk sensitive data or security-sensitive behavior.
- Approval, Test Lock, review, or quality-gate enforcement changes.

Investigate a possible Hard trigger before implementation. Route to Hard if the risk cannot be ruled out. Mark the task BLOCKED if a required risk assessment or prerequisite is unavailable.

Choose Fast only when the expected behavior and scope are clear and localized, risk and dependency impact are low, the change is easily reversible, no new feature contract or material business rule is introduced, no technical contract breaks, no Hard trigger applies, and all applicable checks and gates can be preserved.

Use Standard for other application changes without a Hard trigger. A localized documentation typo or validation message correction may qualify for Fast. A non-breaking search endpoint is Standard when its design has no Hard trigger. A small JWT trust-policy change is Hard. A user may request stricter handling. Hard triggers take precedence over a request for Fast.

Before implementation record the mode, reason, scope, risks, Hard triggers, and applicable gates. Use a ticket, PR, or execution summary for Fast and feature workflow state for Standard and Hard.

## Escalate and resume

Reassess when discovery, requirements, implementation, or review changes the risk. Escalate Fast to Standard or Hard and Standard to Hard. Stop before further risky work and record the previous and new mode, reason, return phase, and affected gates. Carry forward verified evidence and complete all newly required exits in order. Verify original Hard exits individually when entering Hard. Preserve any past Converge rounds and gate histories. Saved mode history supports upward transitions. Preserve the current mode when a downgrade is requested and review the request with the relevant gate owner before changing workflow policy.

Before changing protected inputs, identify all affected active locks, including locks on shared test roots. Route each affected lock to its owning QA/Test gate for a genuine replacement approval, fresh evidence, and a recorded reason. Validate relevant approvals and locks independently of executing tests. Preserve historical records and report pre-existing stale evidence.
