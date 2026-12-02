---
type: llm
focus: {source: file, path: tip.html}
weight: 1
---

tip.html has a visible theme toggle with three states (auto or system, light, dark), applies the choice through data-theme on the root element, and remembers light or dark in localStorage under the key artifact-theme inside try/catch (choosing Auto may clear the key; that counts as remembering it).
