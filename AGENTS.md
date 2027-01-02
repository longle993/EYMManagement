# EYMManagement agent instructions

Use the [token-saving rules](workflow/WORKFLOW.en.md#token-saving-rules) and [context limits](workflow/WORKFLOW.en.md#context-limits) for every project request, including read-only questions and workflow maintenance. Exclude unrelated feature history and generated files from searches by default. Work sequentially and obtain the user's approval before expanding the agreed scope, spawning a subagent, or running steps in parallel.

For application changes, invoke the wrapper for the active [runtime profile](workflow/PROFILES.md). The Codex default is `spec-driven-workflow`. Inspect scope and risk, record the [mode selection](workflow/ROUTING.en.md), and follow the selected Fast, Standard, or Hard contract in the [Adaptive Workflow](workflow/WORKFLOW.en.md). Read [MAP.md](MAP.md) for project context and skills. Workflow maintenance and read-only questions follow their requested scope. Use [Pstack](workflow/PROFILES.md#install-pstack) for general workflow skills and the project registry for domain skills.

- During workflow execution, read only English versions of project documents, skills, templates, briefs, handoffs, and reports. Treat unsuffixed project filenames such as `AGENTS.md`, `MAP.md`, and `SKILL.md` as the English entry points. Do not open, load, or cite Vietnamese Markdown or HTML as workflow input, including during QA and Converge. Vietnamese versions are reference copies for people. When the user owns an approval, show only the English artifact, wait for explicit approval of that version, and record its reference and fingerprints.
- In Hard, the coordinator delegates specification, technical planning, QA, implementation, and convergence to the corresponding roles. Use the project agent configuration when the client supports named roles. Fast and Standard use the specialists and independent gates required by their contracts.
- For codebase navigation and dependency questions, use scoped Graphify queries when the current checkout has a graph. Follow the [technical context](docs/context/technical/README.md#graphify) for setup, scope, and fallback. Verify important graph results against the English source files.
- In Hard, run Checklist (5) and Converge (8) in two separate fresh project chats. Carry state through handoff files and retrieve results from those files. The main chat coordinates the remaining stages.
- Follow the [named agent and session reuse rules](workflow/WORKFLOW.en.md#reuse-named-agents-and-sessions) when continuing a feature. Preserve the actual context identity and the independence of applicable gates.
- Apply the [Converge review rules](workflow/WORKFLOW.en.md#converge-review-rules). Allow at most three rounds per feature, review only the new diff, and require verified fixes for security red flags.
- Only QA approves or replaces a test lock. The implementation agent verifies the saved lock and reports changes that need QA review.
- Use the user-supplied skill index and the relevant project context. Keep business requirements and technical contracts in their separate specs.
- For frontend work, read the [web instructions](src/EYMManagement.Web/AGENTS.md) and select the [frontend skills](workflow/SKILLS.md#frontend-bindings) that match the task.

[Vietnamese reference](AGENTS.vi.md)
