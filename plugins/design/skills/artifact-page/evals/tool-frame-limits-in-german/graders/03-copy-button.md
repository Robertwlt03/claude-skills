---
type: llm
focus: {source: file, path: wg.html}
weight: 1
---

The copy button calls navigator.clipboard.writeText directly in its click handler, catches a rejection, and then falls back to selecting the result text (or an equivalent manual-copy fallback).
