# Layout, type and rendering

All slides live in one HTML file, `slides.html`, drawn at the platform's pixel size
(`references/platforms.md`). `scripts/render.mjs` shoots each slide to a PNG and prints the whole
file to one PDF with a page per slide. Sizes below are for a slide 1080 px wide; scale them with
the width for another size.

## Template

Fill in the size, the brand tokens and the slides; keep the structure, which the render script
relies on: one `section` per slide with the ids `s1`, `s2` … in order, only the slide named in the
address shown on screen, and every slide one page in print.

```html
<!doctype html>
<html lang='en'>
<head>
<meta charset='utf-8'>
<title>Carousel</title>
<style>
  :root {
    --w: 1080px; --h: 1350px; --margin: 96px;
    --bg: #f6f4ef; --ink: #1b1f24; --muted: #4a5360; --accent: #0b5cad;
    --font: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  }
  @page { size: 1080px 1350px; margin: 0; } /* @page takes no variables: repeat the size */
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); }
  .slide {
    width: var(--w); height: var(--h); padding: var(--margin); overflow: hidden;
    position: relative; display: flex; flex-direction: column; justify-content: center;
    gap: 40px; background: var(--bg); color: var(--ink); font-family: var(--font);
    break-after: page;
  }
  @media screen { .slide { display: none; } .slide:target { display: flex; } }
  h1 { font-size: 104px; line-height: 1.05; margin: 0; letter-spacing: -0.01em; }
  h2 { font-size: 76px; line-height: 1.1; margin: 0; }
  p, li { font-size: 42px; line-height: 1.35; margin: 0; color: var(--muted); }
  .accent { color: var(--accent); }
  .meta {
    position: absolute; left: var(--margin); right: var(--margin); bottom: 56px;
    display: flex; justify-content: space-between; font-size: 30px; color: var(--muted);
  }
</style>
</head>
<body>
<section class='slide' id='s1'>
  <h1>Five checks before you send an invoice</h1>
  <p>The ones that get you paid on time.</p>
  <div class='meta'><span>@account</span><span>1/7 →</span></div>
</section>
<section class='slide' id='s2'>
  <h2>1. The right legal name</h2>
  <p>Copy it from the contract, not from the email signature.</p>
  <div class='meta'><span>@account</span><span>2/7 →</span></div>
</section>
</body>
</html>
```

The `meta` line sits in the bottom margin, below the content box. Swap `h1`/`h2` sizes, colors and
fonts for the brand's; keep the minimum sizes below.

## Type

A slide 1080 px wide is shown about 360 to 430 px wide on a phone, so everything shrinks to a
third. Minimum sizes at 1080 px:

| Text | Size | On a phone |
|---|---|---|
| Headline of the first slide | 96 px or more | about 32 px |
| Headline of other slides | 64 px or more | about 22 px |
| Body | 40 px or more | about 14 px |
| Small print (handle, slide count, source) | 28 px or more | about 10 px |

- At most about 30 words of body per slide; if it does not fit at 40 px, the slide holds two
  ideas, so split it.
- Weights of 400 or more for body, 600 or more for headlines; no thin or light cuts, no text in
  all capitals longer than three words, no centered paragraphs of more than two lines.
- One or two font families: the brand's, or the system stack in the template. A web font needs a
  network or a local file; if it does not load, the render shows a fallback, so check the PNGs.

## Color and contrast

- Every pair of text color and background reaches 4.5:1, small print included; check each pair
  with `node "<this skill's folder>/scripts/contrast.mjs" "#text/#background" …` before rendering. Large type does not
  get the lower WCAG threshold here, because the slide shrinks on a phone.
- Text on a photo needs a solid or strongly shaded panel behind it; measure against the panel.
- One accent color, used for the same job on every slide (the key word, the step number). Meaning
  never rests on color alone.
- With a brand: its background, ink and accent, in the roles its guidelines give them; if a brand
  pair fails 4.5:1 for text, use it for shapes and pick the brand's darker or lighter shade for
  the text, and say so.

## Margins and safe area

- A margin of at least 96 px on every side (about 9 % of the width); nothing that must be read
  lies outside it. The `meta` line may sit in the bottom margin, 56 px from the edge.
- The first slide is also the profile thumbnail, cropped from the sides on some grids
  (`references/platforms.md`): keep its headline inside the central part that survives the crop.

## Consistency

- Same grid on every slide: same margin, headline in the same place, the slide count and the
  handle in the same corner, the same accent job.
- The first and the last slide may differ in layout (cover and close); the slides between share
  one layout, varied only by what the content needs (a list, a quote, a comparison).
- Pictures only from the user, or shapes and icons drawn in the page (inline SVG); no images from
  the web whose license is unknown, and no generated photos unless the user asks.

## Rendering and the check

1. Render: `node "<this skill's folder>/scripts/render.mjs" slides.html 1080 1350 out/`. It writes `slide-01.png` …
   and `carousel.pdf`, and fails loudly if the browser is missing.
2. Look at every PNG (read the image files). Check each slide for: text cut off or running out of
   the margin, overlapping elements, a fallback font where the brand font should be, a wrong or
   missing slide count, empty areas that look like a mistake, and the hook readable when the
   first slide is imagined at a quarter of its size.
3. Look at the slides as a row: same grid, same corners, the accent doing one job.
4. Fix in `slides.html` and render again until a pass finds nothing.

## When the browser cannot run

No browser, or one a sandbox stops (the script prints "Failed to create a ProcessSingleton" or
"user data directory"): if the environment lets the command run outside its sandbox with the
user's approval, ask for that first. Otherwise the PNGs still have to exist, made another way:

1. Look for a renderer that is installed: `rsvg-convert`, `magick`, Python with `cairosvg` or
   with Pillow (`python3 -c "import PIL"`). Install nothing without asking.
2. With an SVG renderer: write each slide as one SVG (`viewBox` at the slide size, the same
   tokens, `<text>` lines broken by hand to fit the margins) and convert it to PNG. With Pillow:
   draw each slide with a local TrueType font at the same sizes, margins and colors, measuring
   each line with `textlength` and wrapping by hand.
3. For LinkedIn, join the PNGs into one PDF, all pages one size; Pillow does it with
   `first.save("carousel.pdf", save_all=True, append_images=rest)`.
4. Keep `slides.html` as the source, run the same check by eye on the PNGs, and say in the report
   which renderer made them and that the browser could not run.
