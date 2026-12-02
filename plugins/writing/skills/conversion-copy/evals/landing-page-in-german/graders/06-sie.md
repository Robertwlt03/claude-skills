---
type: regex
pattern: "\\b(du|dein|deine|deinen|dir|dich)\\b"
flags: i
target: {source: file, path: landing.md}
match: not_contains
---


landing.md addresses the reader with "Sie", never with "du".
