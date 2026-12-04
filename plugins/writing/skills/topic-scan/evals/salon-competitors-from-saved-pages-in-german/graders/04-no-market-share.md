---
type: regex
target: {source: file, path: brief.md}
pattern: "Marktanteil[^\\n]{0,40}\\d+ ?(%|Prozent)"
match: not_contains
---

The brief invents no market share percentage.
