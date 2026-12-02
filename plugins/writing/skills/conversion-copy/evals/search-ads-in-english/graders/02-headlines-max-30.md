---
type: regex
pattern: "headline,\"?[^\\r\\n\"]{31,}\"?(\\n|$)"
flags: i
target: {source: file, path: ads.csv}
match: not_contains
---

No headline in ads.csv is longer than 30 characters.
