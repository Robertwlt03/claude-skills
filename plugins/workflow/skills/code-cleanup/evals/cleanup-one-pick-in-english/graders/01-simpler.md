---
type: llm
focus: {source: file, path: checkout.py}
weight: 1
---

checkout.py no longer has PriceCalculatorBase, PriceCalculator and PriceCalculatorFactory; checkout() keeps its signature, still raises ValueError for an empty cart and returns total and shipping.
