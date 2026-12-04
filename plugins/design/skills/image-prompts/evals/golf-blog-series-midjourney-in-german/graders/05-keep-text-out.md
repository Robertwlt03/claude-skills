---
type: regex
pattern: "--no [^\\n]*(text|logo)"
match: contains
flags: i
target: {source: file, path: bildprompts.md}
weight: 1
---

The prompts keep text or logos out with --no.
