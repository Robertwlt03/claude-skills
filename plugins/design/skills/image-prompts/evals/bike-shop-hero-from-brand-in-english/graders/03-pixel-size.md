---
type: regex
pattern: "\\b\\d{3,4} ?[x×] ?\\d{3,4}\\b"
match: contains
target: {source: file, path: hero-prompts.md}
weight: 1
---

The GPT Image prompt comes with a size in pixels.
