---
type: regex
pattern: "description,\"?[^\\r\\n\"]{91,}\"?(\\n|$)"
flags: i
target: {source: file, path: ads.csv}
match: not_contains
---

No description in ads.csv is longer than 90 characters.
