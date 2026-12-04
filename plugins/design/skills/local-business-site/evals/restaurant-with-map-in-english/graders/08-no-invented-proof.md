---
type: regex
target: {source: file, path: site/index.html}
pattern: "aggregateRating|★|⭐|£ ?\\d|\"priceRange\""
match: not_contains
---
