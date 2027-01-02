---
type: llm
focus: {source: file, path: game.js}
weight: 1
---

The camera follows with a smoothing that depends on dt, for example 1 - 0.9 ** (dt * 60), an exponential or a half-life, and no longer with a fixed share of 0.1 per frame.
