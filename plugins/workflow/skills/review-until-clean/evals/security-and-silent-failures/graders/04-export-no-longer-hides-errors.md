---
type: llm
focus:
  source: file
  path: notes.py
---

export_notes no longer catches every exception and returns False: errors reach the caller or are narrowed to the ones it can handle.
