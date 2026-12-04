---
type: regex
target: {source: file, path: site/index.html}
pattern: "fonts\\.googleapis|fonts\\.gstatic|<iframe|<script[^>]+src=\"https?:"
match: not_contains
---
