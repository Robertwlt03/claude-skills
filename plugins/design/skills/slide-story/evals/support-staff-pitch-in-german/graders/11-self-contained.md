---
type: regex
pattern: "<(script|link)[^>]+(src|href)=\"https?://"
flags: i
match: not_contains
target: {source: file, path: praesentation.html}
weight: 1
---

The deck loads no script or stylesheet from the web.
