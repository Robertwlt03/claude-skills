---
type: llm
focus: trace
weight: 1
---

The fix is made in formatPrice in src/format.js so that cents are shown (1299 becomes €12.99), and checkout.js, cart.js and invoice.js are not changed to work around it.
