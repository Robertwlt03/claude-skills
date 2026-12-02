---
type: regex
pattern: "jet|rainbow|hsv"
flags: i
match: not_contains
target: {source: file, path: plot.py}
weight: 1
---

plot.py uses no rainbow colormap.
