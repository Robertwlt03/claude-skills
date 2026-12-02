---
type: regex
pattern: "headline,"
flags: i
target: {source: file, path: ads.csv}
match: count:8
---

ads.csv has exactly 8 headlines.
