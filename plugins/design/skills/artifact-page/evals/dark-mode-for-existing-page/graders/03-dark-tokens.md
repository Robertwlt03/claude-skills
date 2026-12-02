---
type: llm
focus: {source: file, path: page.html}
weight: 1
---

Every color of the page (including the .box colors) is a token with a light value on :root and a dark value under prefers-color-scheme dark guarded by :root:not([data-theme="light"]) and under :root[data-theme="dark"].
