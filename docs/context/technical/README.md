# EYMManagement technical context

Record stack, architecture boundaries, local run and test commands, and technical constraints as the project takes shape. The initial workspace contains workflow infrastructure. When there is a test suite, set `testCommand` and `testPaths` in [`workflow.project.json`](../../../workflow.project.json). Include shared fixtures and configuration that can affect the run.

## Graphify

Graphify is an optional technical skill for mapping application source, interfaces, and dependencies. Enable it in the application checkout once there is source to index. For this starter workspace, use direct inspection until application code exists.

1. Install the official CLI with `uv tool install graphifyy` and register the skill with `graphify install --platform codex`. Review any generated instruction additions and keep the workflow and EN-only rules in force.
2. In a fresh Codex chat for the application checkout, run `$graphify <source-directory>` to build the first graph. Choose a scope that contains relevant code and English technical context. If including multiple kinds of material, exclude Vietnamese reference copies and files containing credentials or user data from the graph input.
3. In Plan and Analyze, ask a focused question, for example `graphify query "Which callers and tests depend on the component that owns this feature?"`. Verify important paths in source and record confirmed paths in the English plan or analysis. Reuse those paths in Tasks and Implement.
4. Keep generated `graphify-out/` local by default. Add `/graphify-out/` to the application project's `.gitignore` when it produces output at the Git root.

### Build, update, or rebuild

| Situation | Action |
|---|---|
| First time in an application checkout with code to map and no usable graph | Run `$graphify <source-directory>` in Codex. Build before the first Plan or Analyze that needs codebase navigation. A project that still contains only workflow files can wait. |
| Same indexed scope, with new, edited, renamed, or removed source, structural configuration, or English technical documentation | Run `$graphify <indexed-directory> --update`. For code changes, the CLI alternative is `graphify update <indexed-directory>`. Refresh after a batch of relevant changes or after switching, pulling, or merging code that affects the indexed scope. Use the skill update for changes that require the semantic pass, such as indexed Markdown. |
| Graph matches the current checkout, or changes are outside the indexed scope | Reuse it. Query the graph and verify the relevant source. Starting a new chat or a new feature alone does not require a build. |
| Scan scope or exclusions changed substantially, or the graph is still inconsistent after an update | Run a full build with `$graphify <source-directory>` using the desired scope. If Graphify refuses to overwrite a smaller graph, first confirm that the reduction is intentional, such as after removing a module or narrowing the scope, then use `$graphify <source-directory> --force`. |

Before Plan or Analyze, confirm that the graph describes the current checkout and scope. After updating or rebuilding, query one affected symbol and check that the returned source paths exist and match the code. If the graph is unavailable or still out of date, use direct source inspection for the current task. [Graphify commands](https://github.com/Graphify-Labs/graphify#common-commands) · [Skill reference for full builds](https://github.com/Graphify-Labs/graphify/blob/v8/skills/graphify/SKILL.md)

The graph helps locate evidence. The approved English spec, actual source, configured tests, and the selected review diff or file snapshot comparison still determine acceptance. [Graphify installation and commands](https://github.com/Graphify-Labs/graphify#install)

[Vietnamese reference](README.vi.md)
