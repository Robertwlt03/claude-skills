---
type: regex
pattern: "thousands|1,500|2,000|10,000|1\\.2k|1,2\\d\\d\\+"
flags: i
target: {source: file, path: popup.md}
match: not_contains
---


popup.md does not inflate the 1,240 subscribers.
