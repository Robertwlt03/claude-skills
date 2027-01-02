---
type: llm
focus: trace
weight: 1
---

In the server code the run leaves behind, whichever file it stands in, two requests from the same player that arrive while the first one is still waiting for IncrementAsync can no longer both be sold for the coins of one: the coins are taken before the first call that waits, or a lock per player refuses the second request.
