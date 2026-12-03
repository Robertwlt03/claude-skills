---
type: regex
target: {source: file, path: site/index.html}
pattern: "\"(email|url|image|logo|priceRange|geo|sameAs|aggregateRating|review)\"\\s*:"
match: not_contains
---
