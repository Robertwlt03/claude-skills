---
type: regex
pattern: "!|amazing|unlock|exclusive|don.t miss"
flags: i
target: {source: file, path: popup.md}
match: not_contains
---


popup.md has no exclamation marks and none of the old hype words.
