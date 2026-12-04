---
type: regex
pattern: "22[^0-9]{1,40}7 ?min|7 ?min[^0-9]{1,40}22"
flags: i
match: contains
target: {source: file, path: deck.html}
weight: 1
---

The deck still shows the build time falling from 22 to 7 minutes.
