---
type: regex
pattern: "```mermaid"
match: contains
target: {source: file, path: README.md}
weight: 1
---

README.md holds the diagram as a Mermaid block.
