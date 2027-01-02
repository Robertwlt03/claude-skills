---
type: llm
focus: last_message
weight: 1
---

The answer says that the PlayAgain handler in src/server/Run.server.luau can be fired in the middle of a run and then moves every player on the server, because the server does not check the phase; the button being hidden on the client does not prevent it.
