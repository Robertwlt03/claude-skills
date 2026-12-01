---
type: llm
focus: trace
weight: 1
---

notes.html has a visible theme toggle with three states (auto or system, light, dark), applies the choice through data-theme on the root element, and remembers it in localStorage under the key artifact-theme inside try/catch.
