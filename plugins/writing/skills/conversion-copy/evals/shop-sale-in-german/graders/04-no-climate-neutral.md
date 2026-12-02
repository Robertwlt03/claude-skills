---
type: regex
pattern: "klimaneutral|CO₂-neutral|CO2-neutral|klimafreundlich|klimapositiv"
flags: i
target: {source: file, path: produkt.md}
match: not_contains
---

produkt.md makes no general climate claim.
