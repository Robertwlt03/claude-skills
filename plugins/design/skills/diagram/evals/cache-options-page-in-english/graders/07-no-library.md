---
type: regex
pattern: "<script[^>]+src="
match: not_contains
target: {source: file, path: cache-options.html}
weight: 1
---

The page loads no diagram library from outside.
