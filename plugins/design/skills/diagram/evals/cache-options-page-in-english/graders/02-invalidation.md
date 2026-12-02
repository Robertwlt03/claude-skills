---
type: llm
focus: {source: file, path: cache-options.html}
weight: 1
---

The invalidation path differs visibly: in A the admin service deletes the Redis key directly; in B the admin service publishes ProductChanged to an event bus and the proxy drops its entry.
