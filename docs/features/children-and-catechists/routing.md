# Workflow routing

Profile: `spec-driven-workflow-mixed`.

| Responsibility | Requested client and model | Assignment and status |
| --- | --- | --- |
| Specify & Clarify | GPT-6.2 Sol High | Codex specification context `/root/specification_high`, explicitly launched with High effort. The user approved the exact English specification. See `approval-business.json`. |
| Plan, Analyze, and Tasks | GPT-6.2 Sol High | Plan author `/root/plan_author` synthesized sketches from `/root/design_derived_year` and `/root/design_explicit_year`. Independent Tech Lead `/root/plan_approver` raised P-01 for Vietnam's civil date. Independent Tech Lead `/root/plan_recheck` verified its correction and approved the exact revised pair. Analyze and Tasks were assigned to `/root/analyze_tasks`. |
| Checklist and test baseline review | Independent QA under the mixed workflow | Independent Codex GPT-6.2 Sol Medium Checklist approved the Tasks corrections for CL-01 and CL-02. `/root/qa_lock_review` found QA-T01 through QA-T03. `/root/qa_lock_recheck` independently verified all three corrections and approved the exact Stage 6 candidate. The coordinator recorded that decision in `test-lock.json` and verified the lock. |
| Test authoring and implementation | Cursor, Claude Sonnet Medium | Cursor authored the tests and implemented Stage 7. Independent QA `/root/qa_lock_recheck` approved the metadata-query correction and Cursor verified the exact 461-pass state under the replacement lock. Cursor now owns the focused Stage 6 regression for Converge finding CAC-R1-001. T3 selected `claude-sonnet-5-5` with `reasoning_effort: medium`. The child runtime did not expose its effective effort. |
| Converge | GPT-6.2 Sol Medium | Three independent Converge chats verified their exact tested states. Round 3 passed all 23 criteria, closed CAC-R1-001 and CAC-R2-001, and recorded no remaining blocker or security red flag. See `converge-round-3.md`. |

The explicit model and client assignments override the mixed profile defaults. No fallback has been used.

For the Round 3 correction, independent Tech Lead `/root/sql_review_design` traced both findings to SQL Server write diagnostics. The proposed correction stays in the already authorized `SqlServerUnitOfWork.cs`. It establishes `us_english` at the start of the catalog write session with a parameter-free command, because session options set inside a parameterized batch can be restored when that batch exits. It identifies each individual SQL error by number and checks the complete constraint identity and existing tracked operation. Ambiguous diagnostic framing retains the generic error. The French-connection and quoted-identifier cases will prove the behavior against real SQL Server before Converge.

Local closeout: Cursor passed all 471 tests with zero failures or skips under the final QA lock. The coordinator ran the approval and lock checks and verified all 45 exact reviewed paths after the Round 3 PASS. The workspace retains the reviewed changes and evidence for handoff. Git publication was outside the authorized scope.
