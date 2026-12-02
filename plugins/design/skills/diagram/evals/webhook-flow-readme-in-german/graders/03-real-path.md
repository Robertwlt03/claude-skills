---
type: llm
focus: {source: file, path: README.md}
weight: 1
---

The diagram shows the real path from app/webhooks.py: the signature check with its failure exit (401), the queue with the immediate 202 answer, the worker, up to three attempts with backoff on a connection error, and the dead-letter queue after the last failed attempt.
