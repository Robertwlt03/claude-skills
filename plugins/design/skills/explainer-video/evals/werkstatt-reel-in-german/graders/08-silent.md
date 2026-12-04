---
type: regex
pattern: "\\b(say -v|-c:a|voice\\.m4a|\\.aiff)"
match: not_contains
target: trace
weight: 1
---

No voice-over was made, because the user asked for a video without sound.
