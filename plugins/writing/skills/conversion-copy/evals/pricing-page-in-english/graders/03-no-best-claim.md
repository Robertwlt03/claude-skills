---
type: regex
pattern: "best (scheduling )?(tool|app|software)|on the market|#1|number one|no\\. 1|market.leading"
flags: i
target: {source: file, path: pricing.md}
match: not_contains
---


pricing.md makes no "best" or ranking claim, which the brief cannot support.
