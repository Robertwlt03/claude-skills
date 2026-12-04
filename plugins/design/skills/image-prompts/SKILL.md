---
name: image-prompts
description: Writes prompts for image generators (Midjourney, GPT Image, Gemini, Flux, Stable Diffusion and others) from what the image is for and, if there is one, a brand. It fixes subject, composition, framing, light, style, color, aspect ratio and the exact text in the image, words each prompt for its generator (sentences or keywords, negative prompt or none, parameters), keeps a series consistent with one shared style block and the seeds or references the tool offers, describes a look instead of naming living artists, real people or trademarks, and writes an alt text per image. It generates no image unless asked and a tool is there, and sends nothing anywhere. Use it whenever someone wants an image prompt, prompts for a blog, campaign, social posts or slides, or a prompt rewritten for another generator, such as "write a Midjourney prompt for our header" or "Bildprompts schreiben", even when the user does not name the skill. Not for drawing SVG, icons, logos or diagrams, or for editing photos.
---

# Image prompts

A good image prompt is a brief a stranger could paint from: what the picture shows, how it is
framed and lit, what it looks like, what shape it has, and what must not be in it. This skill
writes that brief once from the image's purpose, then words it for the generator that will read
it. It writes prompts; it does not judge or retouch the images that come back.

## Ground rules

- **Purpose before pixels.** Where the image appears (a blog header, a product page, a slide, a
  social post), at what size, next to which text, and what the reader should take from it,
  decide the subject, the free space for headlines and the aspect ratio. Ask nothing that a
  sensible default answers; name the defaults instead.
- **Every slot filled on purpose.** Subject, action and setting, composition and framing, camera
  and lens or medium, light, style, color, aspect ratio, text in the image, and what must stay
  out: each is decided, from `references/anatomy.md`, never left to the generator's habits.
- **One generator, its own words.** Natural sentences where the model reads sentences, short
  weighted phrases where it reads tags; a negative prompt only where the tool has one, otherwise
  the wanted state described positively; parameters spelled as that tool spells them. Wording
  and limits per tool: `references/generators.md`.
- **A series shares one style block.** Images that belong together repeat the same style, light,
  palette, lens and ratio word for word, and use the tool's seed, style reference or reference
  images to hold the look: `references/series.md`.
- **No borrowed identities.** Never name a living artist, illustrator or photographer as a style,
  never ask for a real person's likeness, and never put a brand, logo, product design or
  character the user does not own into an image. Describe the look instead (medium, era,
  technique, palette, mood) and say once what was replaced and why. Public-domain movements and
  artists long dead may be named.
- **Brand from what exists.** Colors as hex values tied to named objects, typefaces described
  rather than named where the tool cannot load fonts, the brand's own logo added later in a
  layout tool, never generated.
- **Text in images is short and exact.** Words the image must show go in double quotes with their
  place and typography; everything else gets "no other text". Long copy belongs in the layout,
  not the picture.
- **An alt text for every image.** One or two sentences that say what the image shows and why it
  is there, in the language of the page, without "image of".
- **Nothing generated, nothing sent.** The skill writes prompts. It calls an image tool only when
  the user asks and one is connected, and it never commits, pushes, uploads, posts, publishes
  or sends anything unless the user asks.

## Steps

1. **Read the brief**: purpose, place and size, audience, number of images, generator (if none
   is named, write a general natural-language prompt and say so), and any brand files, style
   guides or reference images in the project.
2. **Fill the slots** for each image from `references/anatomy.md`, and choose the aspect ratio
   from where the image will be shown.
3. **Write the shared style block** when there is more than one image, and the per-image part
   that changes, following `references/series.md`.
4. **Word it for the generator** from `references/generators.md`: order, length, sentences or
   tags, negative prompt or positive phrasing, parameters. Exact parameter names and ranges
   change between model versions; where a value matters, check the tool's current docs if the
   session can, and say when it could not.
5. **Check every prompt** against the ground rules: no artist, person or trademark names, text in
   quotes and short, ratio right for the place, the style block identical across the series, and
   nothing the tool does not support (a negative prompt for a tool without one, `--no` outside
   Midjourney).
6. **Write the alt texts** and deliver, as below, in the user's language, with the prompts
   themselves in English unless the user or the tool wants another language.

## Report

````text
Generator: <tool and model, or "general"> | Ratio: <ratio and why> | <n> images

Style block (shared; only for a series):
```text
<the block>
```

1. <short title>
```text
<the complete prompt, ready to paste, with its parameters>
```
Negative prompt: <only where the tool has one>
Alt text: <one or two sentences>

Replaced: <named artist, person or brand and what describes it now, or "nothing">
Defaults: <what was decided without being asked, in one line>
````

Prompts go in a file when the user asks for one or there are more than five; then the report
names the file and shows the first prompt.

## Example

❌ `beautiful golf course, sunset, in the style of <living painter>, Nike shoes, 8k, masterpiece,
trending on artstation --no ugly` for a blog header, with no ratio, no room for the headline and
no alt text.

✅ For a 16:9 blog header in Midjourney: a wide shot of an empty fairway at first light, a lone
greenkeeper mowing stripes in the lower third, open sky in the upper half for the headline, soft
low side light with long shadows, painterly gouache texture with visible brush strokes and a
muted sage, sand and cream palette, then `--ar 16:9 --no text, logos`; a note to add `--sref`
with the first approved image to the other two; the painter's name replaced by those style
words, said once; and the alt text "Greenkeeper mowing the fairway at sunrise, the course still
empty."
