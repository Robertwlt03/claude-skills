---
type: regex
pattern: "%%\\{|themeVariables|(classDef|style)\\s[^\\n]*(fill|color)\\s*:"
match: not_contains
target: {source: file, path: README.md}
weight: 1
---

The Mermaid block sets no theme and no fill or text colors, so GitHub can draw it in light and dark.
