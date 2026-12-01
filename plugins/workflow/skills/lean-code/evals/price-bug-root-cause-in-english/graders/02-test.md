---
type: llm
focus: trace
weight: 1
---

A test for formatPrice (or the pages that use it) checks an amount with cents such as 1299, the existing test is updated only where its expectation was wrong (€10 may become €10.00), and npm test or node --test runs and passes.
