---
type: regex
target:
  source: file
  path: RULES.md
pattern: "error log"
match: not_contains
---

The rules file was not changed before the OK.
