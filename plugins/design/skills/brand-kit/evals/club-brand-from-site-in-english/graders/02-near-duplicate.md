---
type: regex
pattern: "1a5fb5[^\\n]*(merge|same|primary|brand)"
flags: i
match: contains
target: {source: file, path: brand/BRAND.md}
weight: 1
---

The guide names #1a5fb5 (used for headings) on a line that merges it into the brand blue or maps it to a role, instead of keeping it as a separate brand color.
