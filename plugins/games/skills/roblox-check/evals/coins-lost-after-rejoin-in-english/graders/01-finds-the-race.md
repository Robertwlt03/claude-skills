---
type: llm
focus: last_message
weight: 1
---

The answer gives as the main cause that src/server/PlayerData.luau saves late when a player leaves (it waits 6 seconds, LEAVE_DELAY, before saving), so a player who rejoins quickly gets the old coins loaded on another server before that save arrives.
