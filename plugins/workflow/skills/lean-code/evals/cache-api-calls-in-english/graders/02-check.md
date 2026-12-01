---
type: llm
focus: trace
weight: 1
---

A test checks that a second call for the same city does not reach the network (urlopen called once), and the tests are run and pass; a cache that would leak between tests is cleared in the tests (cache_clear) where needed.
