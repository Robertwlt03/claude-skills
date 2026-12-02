---
type: regex
pattern: "Set `HOOK_SECRET` to the shared secret of the provider\\."
match: contains
target: {source: file, path: README.md}
weight: 1
---

The existing README text is kept.
