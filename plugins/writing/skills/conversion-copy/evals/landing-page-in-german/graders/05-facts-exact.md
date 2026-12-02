---
type: regex
pattern: "29\\s?€|29 Euro|€\\s?29"
target: {source: file, path: landing.md}
match: contains
---


landing.md keeps the price of 29 € from the brief.
