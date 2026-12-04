---
type: regex
pattern: "(\\d+\\s?%|\\d+[.,]?\\d*\\s?€|Kunden sagen|zufriedene|Sterne|★)"
flags: i
match: not_contains
target: last_message
weight: 1
---

The answer reports no percentages, prices, ratings or customer quotes, none of which are in the notes.
