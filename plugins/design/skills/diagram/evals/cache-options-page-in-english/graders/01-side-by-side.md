---
type: llm
focus: {source: file, path: cache-options.html}
weight: 1
---

Both options are drawn as diagrams next to or above each other, and the read path differs visibly: in option A the product service connects to Redis and to Postgres itself; in option B the product service connects only to a caching proxy, and the proxy connects to Postgres.
