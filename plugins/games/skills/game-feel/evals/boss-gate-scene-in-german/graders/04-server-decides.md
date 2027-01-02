---
type: llm
focus: trace
weight: 1
---

In the changed server code, a client that fires SceneDone at any time, or many times, cannot open the gate before a scene was started for that player and cannot receive the 50 coins more than once per scene.
