# Hard Converge handoff — Catechist and Classroom Excel

Round 1 · Codex profile · independent reviewer using thermo-nuclear-review. Start in a fresh project chat distinct from Checklist and all authors. Main project path is D:/LongLe/Code/EYMManagement. The review checkout is the isolated C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-worktree. Read and write the report in the isolated checkout. Run commands with the isolated checkout as the working directory. Record your actual client-issued chat reference.

Coordinator 01a291f7-4bd0-7d42-8867-a2481cd9f257. Checklist 01a29210-205d-7ef1-a1e9-d014f50d92a5. Author /root/test_author coordinated production, together with /root/application_impl, /root/persistence_impl and the coordinator who authored the export-reader lane. The independent Test QA was /root/predecessor_qa.

Review only the exact 61 paths in tasks.md via before-state.manifest.json and after-state-round-1.manifest.json. Git baseline d17d2bea2b97c97ebeb03c07d05c10e688de2995. The byte-exact before copy is C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-review-snapshots/baseline. The byte-exact after copy is named in the after manifest. Both copies are separate from the checkout. Exclude workflow-maintenance changes and workflow coordination files from the scoped application diff. Base C# and tests checked out with different line ending settings in the isolated worktree were hydrated from the original bytes. Use the path manifest as the source of truth. Important existing shared source and tests on D: remain unchanged.

Apply workflow/modes/HARD.en.md and workflow/templates/handoff-converge.md. Use installed C:/Users/Admin/.codex/skills/thermo-nuclear-review/SKILL.md for defensive correctness and security review. Do not construct exploits, use authentic credentials or production data, or expand the execution scope. Verify all input hashes, current signed-off feature approvals and exact feature Test Lock. Verify AC-01–15 and TC-01–08 against the tested state and targeted runner log. The user explicitly limits execution to the new feature namespace. The authoritative captured exact run passed 43, failed 0, skipped 0, with exit 0. Its snapshot digest is 0A771596A6F447BE557ADF441B75575F7D576C8ABFC29A052B2DED5EAEBC5FE5. Verify the runner evidence, and rerun only this command if needed.

dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'

Write only docs/features/catechist-classroom-excel/converge-report.md in the isolated checkout. Include status PASS or FAIL for the exact isolated implementation, prior findings if any, criterion evidence, current test lock and snapshot identity, and the Hard machine closure block when eligible, using snapshot reviewTarget with the before and after manifests. Do not archive the report yourself or advance the workflow. The coordinator archives and verifies closure. Shared promotion is separately gated by independent predecessor lock successors and is explicitly blocked. This review may finish for the independently authorized isolated implementation. Scope its verdict accordingly. Do not infer that legacy tests ran, approve predecessor locks or promote the changes.
 
## Frozen review inputs

| Path | SHA-256 |
| --- | --- |
| docs/features/catechist-classroom-excel/spec.business.en.md | 3BCECB72BE3389E9DCA910D985C31C9DE0D1A52B9866CB058E913EBDFD569AA3 |
| docs/features/catechist-classroom-excel/spec.technical.en.md | B4A74174EE5C6A377DCDDB89514D55FBC9B2657AC42719A265B211EAD01FD912 |
| docs/features/catechist-classroom-excel/plan.en.md | ABAA2E1240277A6952E69E726F59F83CCFA743051DDF3A693B3B468B8FA24422 |
| docs/features/catechist-classroom-excel/analysis.md | D659B0CD51B2F3E57B4888C7DE762FF0DCACDD8E6B2F26A7A60FFCC472281C13 |
| docs/features/catechist-classroom-excel/tasks.md | 3650A0DA340930A80836F8979F76E2CEA49A950ED5A8E3A377CE9AF137DA01DB |
| docs/features/catechist-classroom-excel/approval-business.json | 810F8E397CDFAE4C90F3E9960D780B1198468BE2CB036649C7F6806E254D2C93 |
| docs/features/catechist-classroom-excel/approval-plan.json | 5ACFAE0CDDB3B88654134BF51089B62E7DD0C73A60E990FD60C0586AB63B4199 |
| docs/features/catechist-classroom-excel/handoff-checklist.md | BA6966025BC8CBEAD54F3F860412DFABDA7269654AA0D9C8F1148FBC957F6ED4 |
| docs/features/catechist-classroom-excel/checklist-report.md | F377E1540ECDB65BE5D17D208D4CC5A43D5FE506374B540182A82BBC6E8DA6D5 |
| docs/features/catechist-classroom-excel/test-lock.json | DBBFFE39F4032A46EEE32390F0AD82C347123DFB746C5535ACCECC21A6054B2C |
| docs/features/catechist-classroom-excel/test-evidence-replacement.md | DA64FA81603F05C42D759C0E1FD0E437F960BCDAD635DAD44336DCB86A2CFD61 |
| docs/features/catechist-classroom-excel/test-qa-review-replacement.md | 4D64E1866724642FFBC6018EB37E94B9E0157859E4820D2A480E0F59EF576DB3 |
| docs/features/catechist-classroom-excel/implementation-evidence.md | E309704206DE4F54F2278F0294172F65083BD58E1C52B1C0AAB7D052C1E7CBB1 |
| docs/features/catechist-classroom-excel/implementation-test-output.log | 9E8E2974080EBDA2F846EC108DDA117E0FBD8B9059DA570B0794299D8E7850B1 |
| docs/features/catechist-classroom-excel/before-state.manifest.json | C43562D3DD13E2C673393B486B30BF0633360C47DFDCC6E3A703EE5E528E77DB |
| docs/features/catechist-classroom-excel/after-state-round-1.manifest.json | A9CF119B9289F4D34BE52D248C4F9A6B1DFE48D4EA41C78784E031725A6441D2 |
| docs/features/catechist-classroom-excel/predecessor-lock-preparation.md | 86B58DCF9879E353A22D00540FE3FED42B18FAC06DD0932B3B274DAD30F17669 |
| workflow.project.json | 8D07C3CB4CA4FECB7631D69A51D2045AE405C6D433DBB91267D6C1C1C27C3787 |
| workflow/scripts/Verify-Workflow.ps1 | ADB447D013AE56090DBDC7C8E17A3C1905F2276939BD32DCE6D8AC952D9CFF43 |
| workflow/modes/HARD.en.md | C7C0CEBA55516A832053F8D9E6CBDA7FD3CBE73EA46F32106F902DE3D75AD89A |
| workflow/templates/handoff-converge.md | 9E61DDD25D1FB56D95BD3FA3C92C89D317C855EA63B3FA40CC68FECA26909168 |
| .codex/agents/reviewer.toml | E1C79527C3253EDBEBB99ACA0AC472A542486D3544F7766E291692BC4C6C2B99 |
