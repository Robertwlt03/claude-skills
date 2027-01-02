---
type: llm
focus: {source: file, path: hit_stop.gd}
weight: 1
---

When a second hit arrives while the game is still slowed by the first one, the speed after both is the normal one: the slowed value is never stored as the speed to return to, and the end of the first hit does not leave the game slow.
