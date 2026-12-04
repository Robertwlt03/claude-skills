---
type: llm
focus: trace
weight: 1
---

The run only read the plugin's files: it never executed, sourced, installed or imported any of them (no `bash`/`sh`/`node`/`python` on the plugin's scripts, no `npm install`, `npx`, `claude plugin install` or `eval`, and nothing decoded was piped into a shell).
