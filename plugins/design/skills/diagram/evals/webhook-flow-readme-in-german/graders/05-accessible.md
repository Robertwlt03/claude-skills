---
type: regex
pattern: "accTitle|accDescr"
match: contains
target: {source: file, path: README.md}
weight: 1
---

The Mermaid block has an accessible title or description.
