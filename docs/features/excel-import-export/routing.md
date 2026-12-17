# Excel Import and Export routing

Use the mixed profile in Hard mode. The two features share a capability rollout and keep separate Import and Export code and template folders. The new API accepts workbook input, may export personal data, and introduces bulk database writes. The first screen, template publishing authority, and write behavior are open business decisions in Clarify.

| Responsibility | User-requested model | Client and role |
| --- | --- | --- |
| Business specification and technical plan authoring | GPT-6.2 Sol High | Grok Build provides the requested model and High reasoning. The first Stage 1 delegation is assigned there. Plan authoring and independent Tech Lead approval require separate contexts. |
| Test authoring | GPT-6.2 Sol Medium | Codex senior developer, pending stage prerequisites. |
| Checklist, test baseline approval, and Converge review | GPT-6.2 Sol Medium | Independent Codex QA or reviewer, with separate fresh project chats for Checklist and Converge. |
| Implementation and implementation fixes | Grok 4.7 Medium | Grok Build provides the requested model and Medium reasoning. Assignment is pending QA's Test Lock. |

The explicit model choices override the mixed profile defaults. No model substitutions have been made. The worktree contains existing Catalog, Access, and workflow edits. Use a feature snapshot or an isolated baseline that preserves those edits when Tasks establishes the authorized path list.

Initial inspection used a scoped Graphify query, followed by source verification. The current graph predates the Children routes, so source is authoritative for Children and the JWT changes. Recheck graph freshness before Plan and Analyze.

The GPT-6.2 Sol High specification delegate completed the Stage 1 scope investigation. It verified that Children use generated IDs, the existing create handler commits one request at a time, and Catalog currently exposes CRUD grants. The proposed pilot therefore needs a separate decision on bulk permissions and a defined batch write policy. The operator's answers and the canonical business approval remain pending.

## Clarification decisions

- Q1 accepted. Deliver API support for Children as the first screen.
- Q2 accepted. A trusted deployment operator publishes XML templates. Application users choose among published templates.
- Q3 refined. Import supports a non-overwrite mode and an overwrite mode driven by a key declared in XML. Errors can use a summary-only response or a summary with errors identified by worksheet row and column.
- Q4 accepted. Import and Export have distinct screen-level grants. Administrators also require the corresponding grant.
- Q5 accepted. Non-overwrite skips matched rows and counts them in the summary. Overwrite updates only mapped fields. Blank cells preserve existing values unless the template explicitly marks a field to be cleared by a blank.
- Q6 accepted. Keyed Children templates use the system-generated ID. Blank IDs create records. Unknown nonblank IDs and repeated IDs in one workbook are errors. Names, birth dates, and phone numbers are not matching keys.
- Q7 accepted. Preview writes no data. Explicit confirmation applies to the same workbook and template that were reviewed. Any error prevents batch persistence. Intentional non-overwrite skips do not invalidate the batch.
- Q8 accepted. XML declares the default and allowed write modes. The operator selects an allowed mode and either summary-only or summary with row and column errors.
- Q9 accepted. The first release supports .xlsx, one configured data sheet per template, and blank workbook downloads for import. Export includes the full Children list. The default export is limited to name fields. Birth dates and parent phone numbers appear only in templates that explicitly include them.

## Plan and test lock coordination

- The user approved the English business spec and an independent GPT-6.2 Sol Medium Tech Lead approved the revised technical spec and plan. `CheckApprovals` passed before Analyze.
- Before any Excel feature test edits, `CheckTestLock jwt-identity` passed in the shared checkout. The same command reported changed locked scope or content for the prior `academic-years-classrooms`, `children-and-catechists`, and `identity-role-permissions` feature records. Those mismatches predate Excel feature changes. Analyze and Tasks must identify the affected locked inputs, verify ownership and activity, and route any required replacement to its QA/Test owner before edits.
