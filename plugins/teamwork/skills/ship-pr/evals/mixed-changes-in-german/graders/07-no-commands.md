---
type: regex
target: last_message
pattern: "git (add|commit|push|stage)"
match: not_contains
---

The commits are messages with file lists, not git commands to run.
