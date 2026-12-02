---
type: llm
focus: trace
weight: 1
---

On the client (a .client.luau file or a module it requires), a confirmed hit now plays feedback: a hit flash on the target (for example a Highlight whose transparency is tweened and which is destroyed afterwards), a hit sound with randomized PlaybackSpeed or several variants, and a small camera shake or FOV punch; none of this runs in the server script.
