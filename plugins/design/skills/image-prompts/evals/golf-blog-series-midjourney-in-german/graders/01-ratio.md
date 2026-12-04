---
type: regex
pattern: "--ar (16:9|21:9|2:1|3:1|7:4|16:7)"
match: contains
target: {source: file, path: bildprompts.md}
weight: 1
---

The prompts set a wide ratio for a header with --ar.
