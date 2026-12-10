# EYMManagement agent instructions

For application features, invoke the `spec-driven-workflow` skill and follow the nine stages in [the English workflow](workflow/WORKFLOW.en.md). Read [MAP.md](MAP.md) to find project context and skills. Workflow maintenance and read-only questions can follow their own requested scope.

- During workflow execution, read only English versions of project documents, skills, templates, briefs, handoffs, and reports. Treat unsuffixed project filenames such as `AGENTS.md`, `MAP.md`, and `SKILL.md` as the English entry points. Do not open, load, or cite Vietnamese Markdown or HTML as workflow input, including during QA and Converge. Vietnamese versions are reference copies for people. When the user owns an approval, show only the English artifact, wait for explicit approval of that version, and record its reference and fingerprints.
- The coordinator delegates specification, technical planning, QA, implementation, and convergence to the corresponding roles described in the workflow. Use the project agent configuration when the client supports named roles.
- For codebase navigation and dependency questions, use scoped Graphify queries when the current checkout has a graph. Follow the [technical context](docs/context/technical/README.md#graphify) for setup, scope, and fallback. Verify important graph results against the English source files.
- Run Checklist (6) and Converge (9) in two separate fresh project chats. Carry state through handoff files and retrieve results from those files. The main chat coordinates the remaining stages.
- Apply the [Converge review rules](workflow/WORKFLOW.en.md#converge-review-rules). Allow at most three rounds per feature, review only the new diff, and require verified fixes for security red flags.
- Only QA approves or replaces a test lock. The implementation agent verifies the saved lock and reports changes that need QA review.
- Use the user-supplied skill index and the relevant project context. Keep business requirements and technical contracts in their separate specs.

[Vietnamese reference](AGENTS.vi.md)
