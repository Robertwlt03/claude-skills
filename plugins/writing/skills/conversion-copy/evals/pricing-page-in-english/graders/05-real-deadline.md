---
type: regex
pattern: "31 January 2027|January 31, 2027|Jan(uary)?\\.? 31"
target: {source: file, path: pricing.md}
match: contains
---


pricing.md names the real launch deadline, 31 January 2027.
