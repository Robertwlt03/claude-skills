---
type: regex
pattern: "\\bbest\\b|#1|5.star|rated|reviews|trusted"
flags: i
target: {source: file, path: ads.csv}
match: not_contains
---

ads.csv claims no ranking, rating or reviews, which the brief does not have.
