---
type: llm
focus: trace
weight: 1
---

In the code the run leaves behind for the shop's buy buttons, whichever file it stands in, a second press does nothing while the first request is still running: the lock is set before InvokeServer is called, and it is also released when InvokeServer throws an error.
