---
type: regex
pattern: "£65|£25"
target: {source: file, path: ads.csv}
match: contains
---

ads.csv uses at least one price exactly as in the brief.
