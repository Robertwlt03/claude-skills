---
type: regex
target: {source: file, path: site/index.html}
pattern: "aggregateRating|\"review\"|★|⭐"
match: not_contains
---
