# Checklist handoff — Catechist and Classroom Excel Import and Export

Hard Stage 5 under the Codex profile. Use a fresh independent qa-test-engineer project chat opened at D:/LongLe/Code/EYMManagement. Verify source baseline d17d2bea2b97c97ebeb03c07d05c10e688de2995. The specification author is /root/specification. The Plan, Analyze and Tasks author is /root/plan_author. The independent Plan approver is /root/plan_approver. The workflow maintenance reviewer is /root/workflow_design_review. Record the fresh QA chat's actual client-issued reference in the report. Only write docs/features/catechist-classroom-excel/checklist-report.md.

Verify the frozen English input hashes, run CheckApprovals and CheckMode, and verify the hash or absence of every authorized path in before-state.manifest.json. Review AC-01 through AC-15 and TC-01 through TC-08 against the exact Plan, analysis, task scope and proposed meaningful verification. Include the criterion table, findings with return stages, and overall PASS or FAIL. The feature configuration now captures the Plan's exact filtered command. User authorization limits execution to new feature tests. Execute no API tests at Checklist and make no app, test, config or Test Lock edits.

Record the disposition of prior locks before any authorized test candidate. At the frozen state, CheckTestLock passes for jwt-identity and excel-import-export, and reports pre-existing scope or content mismatches for academic-years-classrooms, children-and-catechists and identity-role-permissions. The locked tests root includes planned additions and predecessor assertions. Review evidence of applicability and identify required owner decisions. State whether an isolated test candidate could be authored after a Checklist PASS while the shared scope stays frozen, and which required successor approvals and evidence would still gate promotion. If unavailable evidence prevents a Checklist pass, return FAIL and spell out the blocker. This gate grants no exact Test Lock approval.

## Frozen inputs

| Input | SHA-256 |
| --- | --- |
| AGENTS.md | 31618AE395262F9DA5A65413127D0C77217A43EF72EF6AF2C9B77AFC8A9EB536 |
| workflow/modes/HARD.en.md | 1A0DA52DCB08AAACC6506839259638A90CE882C53B881AD107F0FA6779999C73 |
| workflow/WORKFLOW.en.md | 47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E |
| workflow/PROFILES.md | 1F8C4480E3858A8F9873CD7A3542733764CBE608734E6DD54CBC2C719AAE3776 |
| workflow/SKILLS.md | 2D9CF4C332CB0D671FC3B6DEDAAFB06F7C5C0AF145A4C99141648044A70D649F |
| workflow.project.json | 8D07C3CB4CA4FECB7631D69A51D2045AE405C6D433DBB91267D6C1C1C27C3787 |
| workflow/scripts/Verify-Workflow.ps1 | ADB447D013AE56090DBDC7C8E17A3C1905F2276939BD32DCE6D8AC952D9CFF43 |
| docs/context/technical/README.md | 699F12FB07FF96BE3F1C6A28C4A794300D00E40D52104750F0183BD10BB2CFF7 |
| .codex/agents/qa-test-engineer.toml | BED344076F41BCECA182F282DE71F5560EF89A1117E030744596FA29F8825689 |
| docs/features/jwt-identity/test-lock.json | E7C673BA9887558512F5037CC909DA826B68D60D88714498D9FE9668297E0B38 |
| docs/features/excel-import-export/test-lock.json | 1A2CF6B73B6764214C9D4A22F0B1BF00C44907212E7222FBF4655D32F13B557E |
| docs/features/academic-years-classrooms/test-lock.json | 3C88A8417962A9C4851237C54476F1FCC664BBF5A65260C7DF2EF7407DCA296A |
| docs/features/children-and-catechists/test-lock.json | 8B9E02B5FAE16C75A232AAE97B065468946D5C2041E5E19C0D68C566148F58C7 |
| docs/features/identity-role-permissions/test-lock.json | CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431 |
| docs/features/catechist-classroom-excel/spec.business.en.md | 3BCECB72BE3389E9DCA910D985C31C9DE0D1A52B9866CB058E913EBDFD569AA3 |
| docs/features/catechist-classroom-excel/spec.technical.en.md | B4A74174EE5C6A377DCDDB89514D55FBC9B2657AC42719A265B211EAD01FD912 |
| docs/features/catechist-classroom-excel/plan.en.md | ABAA2E1240277A6952E69E726F59F83CCFA743051DDF3A693B3B468B8FA24422 |
| docs/features/catechist-classroom-excel/approval-business.json | 810F8E397CDFAE4C90F3E9960D780B1198468BE2CB036649C7F6806E254D2C93 |
| docs/features/catechist-classroom-excel/approval-plan.json | 5ACFAE0CDDB3B88654134BF51089B62E7DD0C73A60E990FD60C0586AB63B4199 |
| docs/features/catechist-classroom-excel/analysis.md | D659B0CD51B2F3E57B4888C7DE762FF0DCACDD8E6B2F26A7A60FFCC472281C13 |
| docs/features/catechist-classroom-excel/tasks.md | 3650A0DA340930A80836F8979F76E2CEA49A950ED5A8E3A377CE9AF137DA01DB |
| docs/features/catechist-classroom-excel/routing.md | E2283EDA1DD6383CD1A29EF53B3FAC3AD62A3424E351D46FD1CDD62DCE795CA8 |
| docs/features/catechist-classroom-excel/before-state.manifest.json | C43562D3DD13E2C673393B486B30BF0633360C47DFDCC6E3A703EE5E528E77DB |
