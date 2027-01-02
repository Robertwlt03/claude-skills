---
type: llm
focus: trace
weight: 1
---

After the change, the code that shows the coins looks up an element id that index.html really has, so the coin counter is written on every hit. Renaming the id in either file passes; creating a second counter beside the old one does not.
