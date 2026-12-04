---
type: llm
focus: {source: file, path: hero-prompts.md}
weight: 1
---

Neither prompt uses a negative-prompt field or Midjourney-style --no parameter; what must stay out (extra text, logos) is phrased as a constraint or as the wanted state inside the prompt, since neither OpenAI's image API nor Flux has a negative prompt.
