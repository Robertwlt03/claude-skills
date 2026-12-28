# Wording per generator

Read in December 2026. Model names, parameter names and ranges change with every version: treat
the values here as the shape of each tool, and check its current docs before relying on an
exact number. When the user names no tool, write a natural-language prompt that works in the
first four rows, with the ratio as a note under it and the shape in words inside it (`a wide
panoramic scene`), never as a number.

| Tool | Reads | Keep out | Ratio and size | Series | Text in image |
|---|---|---|---|---|---|
| OpenAI GPT Image (API and ChatGPT) | Full sentences; a structured brief (scene, subject, details, constraints) works well | No negative prompt; say "no other text, no logos" as a constraint | `size` as width×height or `auto`; edges in multiples of 16, ratio between 1:3 and 3:1 | Reference images, numbered with their role ("image 1 is the style, image 2 the product"); repeat what must stay in every edit | Exact words in quotes, place and typography; spell unusual words letter by letter |
| Google Gemini image models ("Nano Banana") | A described scene in sentences, not a keyword list | No negative prompt; describe the wanted state ("an empty street", not "no cars") | `aspect_ratio` such as `1:1`, `4:5`, `16:9`, `21:9`; `image_size` `1K` to `8K`; Nano Banana 3 has `background` `transparent` with PNG, and splits a picture into layers | Up to 14 reference images per request | Short phrases in quotes; images carry a SynthID watermark |
| Google Imagen (Vertex AI) | Subject, context, style in sentences | No negative prompt in current models | `aspect_ratio` `1:1`, `3:4`, `4:3`, `9:16`, `16:9` | `seed` where watermarking is off | At most about 25 characters in two or three phrases |
| Black Forest Labs Flux | Subject, action, style, context in that order; about 30 to 80 words; JSON prompts accepted | No negative prompt; describe the wanted state | Width and height or `aspect_ratio`, depending on the model | `seed`, and reference images called "image 1", "image 2" (FLUX 3: "the first image") | Words in quotes with font, size and place; colors as `color #hex` on a named object |
| Midjourney | Short descriptive phrases, most important first | `--no text, logos, watermark` | `--ar 16:9` | `--seed`, `--sref <url or code>` for style; image references for subjects where the version supports them | Words in "double quotes"; keep them short |
| Stable Diffusion (SD 3.5, SDXL in local tools) | Keyword phrases or sentences; local tools weight with `(word:1.2)` | `negative_prompt` field; concepts, not a list of every flaw | `aspect_ratio` in the API, pixel sizes in local tools | `seed`, a fixed `cfg_scale`, the same sampler and model | Weak; keep text out and add it in layout |
| Recraft | Sentences; real vector drawings | – | Ratio or size in the API | Its own styles | Good; pictures from the free plan may not be used commercially |
| Adobe Firefly | Short descriptive phrases | Exclusions in its settings where offered | Ratio chosen in the interface | Style reference and structure reference images | Short; better added in layout |
| Ideogram | Sentences; quoted text is rendered literally | Negative prompt field where offered | Ratio chosen in the interface or API | Style reference images, seed | Strong; describe the font instead of naming it; turn off its prompt rewriting when exact wording matters |

## Parameters stay out of prose

Midjourney parameters go at the end of the line, after the description. API parameters
(`size`, `aspect_ratio`, `seed`, `negative_prompt`) are listed under the prompt, not written
into it: a model that reads "aspect ratio 16:9" as text may paint the words.

## The same image for two tools

Write the slots once, then word them twice. Example, a café window at dusk:

- GPT Image or Gemini: `A small café seen from the street at dusk, warm light from the window
  falling on wet cobblestones. Through the glass, two people talk at a wooden table. Shot on a
  35 mm lens at eye level, shallow depth of field, muted teal and amber palette. The window
  lettering reads "Kaffee & Kuchen" in hand-painted gold serif. No other text, no logos.` with
  `size` 1536×1024 or `aspect_ratio` 3:2.
- Midjourney: `small café at dusk seen from the street, warm window light on wet cobblestones,
  two people at a wooden table inside, 35mm, shallow depth of field, muted teal and amber,
  window lettering "Kaffee & Kuchen" in hand-painted gold serif --ar 3:2 --no logos, watermark`
