# Runtime assignments

Profile `mixed`. Mode `hard`. The coordinator runs in Codex GPT-6.2 Sol Medium. The user requested the Mixed profile and `csharp-api-template`.

| Responsibility | Requested client and model | Assigned client and role | Basis |
| --- | --- | --- | --- |
| Specify and Clarify | Claude Code Opus | Codex GPT-6.2 Sol Medium, `specification` | The Claude provider was disabled in T3 Code. The selected Mixed profile authorizes Codex as the next eligible client. |
| Technical design and independent approval | Claude Code Opus High | Codex GPT-6.2 Sol High, separate `tech-lead` contexts | The Claude provider was disabled in T3 Code. The selected Mixed profile authorizes Codex as the next eligible client. |
| Checklist and prior test lock disposition | Independent QA selected by Mixed fallback order | Codex GPT-6.2 Sol Medium in a fresh project chat, `qa-test-engineer` | Claude is disabled. The fresh project chat receives only the frozen handoff and has no authoring role. |
| Executable test authoring | Codex GPT-6.2 Sol Medium | Codex GPT-6.2 Sol Medium, `senior-dev` | Mixed default. Independent `qa-test-engineer` approves the resulting candidate. |
| Executable test baseline approval | Independent QA selected by Mixed fallback order | Codex GPT-6.2 Sol Medium, `qa-test-engineer` (`jwt_qa_lock`) | Claude is disabled. This QA context did not author the tests or results and approved the exact digest after the run. |
| Production implementation and fixes | Cursor (Grok Build), Grok 4.7 Medium | Cursor (Grok Build), `senior-dev` implementation role, [Implement JWT with Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A1f3da276-6ca7-413e-8341-29f65df41d66%3Adelegate-task%3A9f500922-4bf9-4ebb-9f19-ed4498b736fc) | Explicit user override. T3 started the Stage 7 assignment with `reasoning_effort=medium` for `grok-4.7` after the QA test lock passed. |

Assignments for later stages are recorded after their prerequisites pass.

Before Converge, the first Stage 7 restore reported `NU1903` for transitive `Microsoft.Bcl.Cryptography` 10.0.2. The correction stays in the authorized API project file and keeps the approved JwtBearer package pin and trust contract. [Patch JWT cryptography dependency](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A0ed0d403-d50e-43bb-98b1-69122d04b495%3Adelegate-task%3A2c21ea82-8c51-4f71-add8-1f7cb8f3b900) runs on Grok 4.7 Medium. [Microsoft advisory](https://github.com/dotnet/runtime/security/advisories/GHSA-jhxf-6qff-p2jg)

The routing assessment consulted the local Graphify graph. It resolved the catalog actor path but lacked the current `SessionTokenIssuer` symbol. Direct source inspection confirmed the opaque issuer and handler, the existing Identity account store and session checks, the permission policies, and the current login response shape.

The first Converge chat hit its provider quota before issuing a verdict. An independent Codex GPT-6.2 Sol Medium context on the second Codex instance completed round 1 for the same frozen inputs. Its two startup findings were routed back to Grok 4.7 Medium in [Fix JWT startup diagnostics](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A2b142154-242f-4d0d-807c-a20db627e79b%3Adelegate-task%3A5f4cf232-fed5-4553-b1fb-af9b3de6cdf8).
