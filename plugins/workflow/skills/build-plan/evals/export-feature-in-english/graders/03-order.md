---
type: llm
focus: trace
weight: 1
---

PLAN.md marks which tasks depend on others and lets the --since filter and the CSV export run side by side only if they touch different files; tasks that change the same file are not marked as parallel.
