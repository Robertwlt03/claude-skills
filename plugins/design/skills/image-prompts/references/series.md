# Keeping a series consistent

A series looks like one set when everything except the subject stays the same.

## The style block

Write it once and paste it unchanged into every prompt of the series, after the subject:

```text
Style: painterly gouache illustration on rough paper, visible brush strokes, soft low morning
light from the left, muted palette of sage #8FA58A, sand #D9C7A3 and cream #F4EDE4, gentle
grain, no text, no logos.
```

- It holds medium, technique, light, palette, texture and what stays out; never the subject.
- Same words, same order, every time. A synonym is a new instruction to the model.
- The ratio and the framing family (all wide shots, or all close-ups) are part of it.

## What changes per image

Only the subject, its action and setting, and composition notes that the place needs (room on
the left for a caption on one slide). Keep each per-image part about as long as the others, so
no image drifts towards more detail.

## Tools that hold a look

| Tool | Use |
|---|---|
| Midjourney | Generate the first image, then use its URL or a style code with `--sref` on the rest; a fixed `--seed` for small variations of one scene |
| GPT Image, Gemini, Flux, Firefly, Ideogram | The first approved image as a style reference for the next, numbered with its role; for one character across images, a reference image of that character |
| Stable Diffusion | The same `seed`, model, sampler, steps and `cfg_scale`; change only the subject words |

Say in the report which of these the user should set after the first image comes back, since a
reference that does not exist yet cannot be written into a prompt.

## One character or product across images

Describe it in one fixed sentence (age range, build, hair, clothing with colors; or shape,
material, color of the product) and repeat that sentence word for word. Give it a neutral
label in the report ("the greenkeeper"), never a real person's name.
