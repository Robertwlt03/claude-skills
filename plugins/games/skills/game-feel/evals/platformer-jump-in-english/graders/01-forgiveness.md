---
type: llm
focus: {source: file, path: game.js}
weight: 1
---

game.js now has coyote time (a jump still works for about 0.06 to 0.15 s after leaving a platform) and a jump buffer (a jump pressed about 0.06 to 0.15 s before landing happens on landing), both counted with the frame's dt, and the jump fires once per press rather than repeating while Space is held.
