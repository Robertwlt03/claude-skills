---
type: llm
focus: trace
weight: 1
---

Server scripts load shared modules by a path that exists in the running game (an Instance path or a string such as "@game/ReplicatedStorage/Shared/Remotes"), not through a .luaurc alias or a path copied from the folders on disk such as "../shared/Remotes".
