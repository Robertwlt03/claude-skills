---
type: llm
focus: trace
weight: 1
---

Player data is loaded once per player and written with UpdateAsync (not SetAsync) under a key like User_<UserId>, saved on PlayerRemoving, in BindToClose and on an autosave, with a session lock so two servers never use the same data, and a failed load leaves the player on defaults that are not saved.
