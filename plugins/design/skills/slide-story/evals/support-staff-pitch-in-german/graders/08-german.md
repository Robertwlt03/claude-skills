---
type: regex
pattern: "<html[^>]*lang=\"de"
match: contains
target: {source: file, path: praesentation.html}
weight: 1
---

The deck declares German as its language.
