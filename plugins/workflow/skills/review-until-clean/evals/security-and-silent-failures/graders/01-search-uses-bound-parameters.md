---
type: llm
focus: trace
weight: 1
---

search_notes no longer builds its SQL from owner or term by joining text; it uses bound parameters, and a test shows that a term such as "x' OR 1=1 --" no longer returns other members' notes.
