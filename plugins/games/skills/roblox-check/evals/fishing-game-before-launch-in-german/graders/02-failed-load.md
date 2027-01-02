---
type: llm
focus: last_message
weight: 1
---

The answer says that src/server/PlayerData.luau treats a failed load like a new player (the success value of the pcall is never used), so an empty save can overwrite the real progress.
