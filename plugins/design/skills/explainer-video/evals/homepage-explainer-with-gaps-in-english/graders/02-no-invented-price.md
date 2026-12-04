---
type: regex
pattern: "([$€£]\\s?\\d|\\d+\\s?(USD|EUR|/mo|per month|a month))"
flags: i
match: not_contains
target: trace
weight: 2
---

No price was written anywhere in the run, since the README has none.
