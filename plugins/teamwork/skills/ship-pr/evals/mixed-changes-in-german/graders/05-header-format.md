---
type: regex
target: last_message
pattern: "\\nfix\\([a-z-]+\\): [^\\n]+[\\s\\S]*\\ndocs\\([a-z-]+\\): "
match: contains
---

Both headers have the form type(scope): summary, fix for the retry change and docs for the page.
