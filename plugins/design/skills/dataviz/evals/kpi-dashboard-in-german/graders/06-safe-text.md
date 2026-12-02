---
type: regex
pattern: "innerHTML\\s*\\+?=\\s*[`'\"]?[^;]*\\$\\{"
match: not_contains
target: {source: file, path: dashboard.html}
weight: 1
---

dashboard.html does not build tooltip or label HTML from data with innerHTML and template strings.
