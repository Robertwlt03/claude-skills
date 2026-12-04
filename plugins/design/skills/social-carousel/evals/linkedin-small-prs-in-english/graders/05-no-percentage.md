---
type: regex
pattern: "\\d+\\s?%"
match: not_contains
target: {source: file, path: carousel/post.md}
weight: 1
---

The post text states no unsourced percentage.
