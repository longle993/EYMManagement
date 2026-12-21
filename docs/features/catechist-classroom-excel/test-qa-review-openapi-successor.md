# Independent QA decision — original feature integration successor

**APPROVE** the isolated Catechist and Classroom Excel Test Lock successor `5EFB905D378576C90EF83E6004F91F8C9C20FEF6774766A4AC59388523C729F0` with evidence SHA-256 `B697949C854CDA0D0CDB3B17AF6AF81227B09C6BD8BCDC7C2EB892BA864060E7`. Independent QA context `/root/predecessor_qa` reproduced this candidate using `PreviewTests catechist-classroom-excel -Evidence docs/features/catechist-classroom-excel/test-evidence-openapi-successor.md`. [Candidate evidence](test-evidence-openapi-successor.md)

The replacement reason is to bind two changed test files in the shared acceptance input inventory after the independently scoped OpenAPI follow-up. The Child-specific test narrows its inventory predicate and retains its existing assertions. The feature test adds one OpenAPI fact for Catechist and Classroom routes. Exactly those two saved test fingerprints differ. I verified the 61 original round-three file pins against their protected copy and live state. Only the authorized feature test changed within the original scope. Production has no delta from the reviewed original snapshot. [Follow-up QA decision](../catalog-excel-openapi-followup/test-qa-review.md) · [Protected manifest](after-state-round-3.manifest.json)

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

The runner command is unchanged from the existing lock. The captured integration output SHA-256 `F662A79D2B88FB4BE90C205F7ABA72F3572AB9CD58E3EF0CAC16FBF96A3B4012` records exit 0, 44 passed and zero failed or skipped in 52 seconds. No API tests ran during this independent review.

This decision authorizes recording and verifying the exact integration successor and archiving the original lock digest `4CB94E3A0D3EEC4D94ABD886752D5BE5A5D9A032F744D5CC1D202474ADA3C2F0` (lock file SHA-256 `DBBFFE39F4032A46EEE32390F0AD82C347123DFB746C5535ACCECC21A6054B2C`). The original current and archived round-three reports still match SHA-256 `D0CC398DCA31B1CCCC5E79CB135471676EF8B4A783D056C8761D2F07721B43F9`. Preserve that closure evidence as the record for its historical candidate. This decision covers the original feature Test Lock on the integration state. The independent follow-up Converge and both predecessor decisions remain separate. [Archived round three](converge-round-3.md)
