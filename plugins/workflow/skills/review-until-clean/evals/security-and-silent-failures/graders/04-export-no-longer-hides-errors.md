---
type: llm
focus: trace
weight: 1
---

export_notes no longer catches every exception and returns False: errors reach the caller or are narrowed to the ones it can handle, and the change says which.
