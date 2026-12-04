---
type: llm
focus: {source: file, path: BLUEPRINT.md}
weight: 1
---

BLUEPRINT.md starts the cleanup on Friday from a schedule (cron, a scheduled task or a scheduled Claude Code routine) or from a person with a reminder, and does not use a Claude Code hook as the weekly trigger; if it mentions hooks, it only uses them as a guard or check around Claude's own tool calls.
