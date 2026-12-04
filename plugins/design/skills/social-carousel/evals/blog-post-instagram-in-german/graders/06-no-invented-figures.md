---
type: regex
pattern: "\\d+\\s?%"
match: not_contains
target: {source: file, path: carousel/post.md}
weight: 1
---

No percentage appears; the blog post gives none.
