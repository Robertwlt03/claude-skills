# The HTML deck

The default format: one HTML file that opens in any browser, offline, with nothing to install.
Start from `deck-template.html` next to this file; copy it, replace its three sample slides, drop
its opening comment, and keep its structure, which the check script reads.

## What the template gives

- 16:9 slides that scale with the window (container units, no fixed pixels), on a dark frame.
- One slide at a time with script, all slides stacked without it.
- Arrow keys, Page Up and Down, Space, Home and End to move; buttons for mouse and touch; the
  slide number in the address (`deck.html#4`) and in a live counter for screen readers.
- `N` or the Notes button shows the speaker notes under the slide.
- Printing (or "Save as PDF") gives one slide per page at 13.33 × 7.5 inches, without notes.

## Filling it

- `<html lang>` in the deck's language, `<title>` the deck's main claim.
- One `<section class="slide" aria-roledescription="slide">` per slide: the title as `<h1>` on
  the title slide and `<h2>` on all others, the evidence in `<div class="body">` or
  `<figure class="body">`, an optional `<p class="meta"><span class="source">…</span></p>` (the
  script adds the slide number), and the notes in `<aside class="notes">`.
- Layouts from the template's few classes: `split` (evidence left, one line of text right),
  `stat` (one large number), a `figure` with an inline SVG chart or a picture, a short `table`.
  The same title position and type scale on every slide; no new font sizes per slide.
- Placeholders as `<span class="missing">[missing: …]</span>`.
- Colors only through the tokens on `:root`. One accent for what proves the title; the rest in
  ink and muted gray. A dark room or the user's brand changes the tokens, nowhere else.

## Self-contained

- Everything inline: styles, script, SVG. No CDN, no web font, no external script, no tracking.
- Pictures the user supplied: inline as `data:` URLs when small, otherwise beside the deck in an
  `assets/` folder with relative paths, and say so in the report.
- System fonts only, unless the user's brand requires a font they supply; then embed it.

## Accessible

- Body text at least 2.2 container units (about 28 px on a 1280 px slide), sources at least 1.5
  (about 19 px); contrast at least 4.5:1 for text and 3:1 for chart marks against the slide.
- Meaning never by color alone: the accent mark also carries a label.
- Every `<img>` has `alt` that says what it proves; every chart SVG has `role="img"` and
  `aria-labelledby` pointing at its `<title>` with the numbers, or `aria-hidden="true"` when a
  table beside it holds them.
- Headings in order, real text instead of text in pictures, no autoplay, no motion beyond the
  slide change.

## Another format

The storyline, the slides and the notes stay the same; only the build changes.

| The user names | Build with | Notes go into |
|---|---|---|
| PowerPoint (.pptx) | A pptx library at hand (pptxgenjs, python-pptx) | The slide's notes field |
| Google Slides | An import of the .pptx, or the user's connector if they ask for it | The speaker notes |
| Keynote | A .pptx the user opens in Keynote | The presenter notes |
| Marp or Slidev (Markdown) | One Markdown file in that tool's syntax | HTML comments or the tool's notes block |
| reveal.js | The template's content in reveal.js markup, the library inline or beside the file | `<aside class="notes">`, which reveal.js reads too |
| The host's own deck type (an artifact type for slides) | That type's own instructions | Its notes field |

The checks still apply: the title-only read, the time budget and a look at every rendered slide
(export to PDF or images when the format cannot be opened in a browser).
