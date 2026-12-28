# Inline SVG by hand

For HTML pages and artifacts that render `<svg>` inside the page. Write the shapes yourself
(`rect`, `circle`, `line`, `polyline`, `path`, `text`): no diagram library, no script, no
external image. If the page comes from a template or type with its own rules for diagrams, those
rules win.

## Frame

- `viewBox="0 0 W H"` sized to the content plus a margin of 8 to 16, with `width: 100%`,
  `max-width` of W in px and `height: auto` from the page's CSS, so it scales down with the page
  but its text never grows past the size it was drawn at. No fixed `width` or `height` that
  overflows a phone.
- The text shrinks with the drawing. Rendered size = font size × shown width ÷ W, and it must stay
  at 11px or more at the narrowest width the page is read at. For a phone column of about 340px
  that means W of about 400 at most with 13px text; a wider drawing gets a top-to-bottom layout
  for narrow screens or a container with `overflow-x:auto` and a `min-width` on the `<svg>`, never
  a scrolling page. The template below does the latter: W 568, `min-width: 490px`.
- Wrap it in `<figure>` with a `<figcaption>` that states the claim, and give the `<svg>`
  `role="img"` and an accessible name: `aria-labelledby` pointing to the caption's id, or an
  `aria-label` with the same claim. A screen reader then hears one sentence instead of every label.

## Grid and room for text

- Put every shape on one grid (multiples of 8): boxes of equal height per row, equal gaps, shared
  centers along a row or column. Uneven offsets read as noise.
- A box is wide enough for its longest label: about 0.6 × font size per character plus 12 on
  each side. At 13px, "Identity provider" (17 characters) needs about 157, so a 160 box.
- Labels on boxes: a word or three. Sentences go into the caption.
- Text is centered with `text-anchor="middle"` and lowered by `dy="0.35em"` to sit on the middle
  line; this works in every browser, unlike some `dominant-baseline` values.
- An arrow's gap must hold its label: the label's width plus 16. Labels sit above or beside the
  line, never across it or across a box.

## Color in both themes

- Strokes, arrowheads and text use `currentColor`, so they take the page's text color in light and
  dark. Inline SVG text takes the page's font too; set only `font-size`.
- Box fills: `fill="none"`, or a tint of the ink with `fill="currentColor" fill-opacity="0.06"`,
  which reads as a light gray on white and a dark gray on black. Secondary lines: `stroke-opacity`
  of about 0.5. Never a literal white fill or black text.
- If the page has color tokens (`--accent`, `--muted`), use them through `style="stroke:
  var(--accent)"` and they follow its themes.
- Otherwise at most one literal accent, for the one element the claim is about, chosen to reach
  3:1 against both white and near-black. `#2f7ed8` (blue) and `#d9480f` (orange) reach about 4:1
  on both. Use it for strokes and marks; keep text in `currentColor`, since no single hue reaches
  4.5:1 on both grounds.
- Meaning never rests on color alone: the accent element also gets a label, a heavier stroke or
  a dash pattern that the caption or a key names.

## Arrows

- Arrowheads are a `<marker>` in `<defs>` or a small `<path>` at the line's end, never an image.
- Give each figure's marker ids a prefix of its own (`login-arrow`), because ids are global in the
  page and two figures with `id="arrow"` reference the same marker.
- A marker's content inherits from the `<svg>`, not from the line, so `fill="currentColor"` in it
  takes the page ink. An accent arrow needs a second marker with the accent fill.
- Lines end at the box edge, not its center. Route bends at right angles with `polyline` and keep
  lines from crossing; if two must cross, move a box first.
- Line styles that carry meaning (dashed for async, a heavier stroke for the new path) get a key or
  a label on the line.

## Template

```html
<style>
  figure { overflow-x: auto }
  .diagram { width: 100%; max-width: 568px; min-width: 490px; height: auto; font-size: 13px }
</style>
<figure>
  <svg viewBox="0 0 568 96" role="img" aria-labelledby="login-cap" class="diagram">
    <defs>
      <marker id="login-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7"
              markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 10 5 0 10z" fill="currentColor"/>
      </marker>
    </defs>
    <g stroke="currentColor" stroke-width="1.5" fill="currentColor" fill-opacity="0.06">
      <rect x="8" y="32" width="112" height="48" rx="6"/>
      <rect x="232" y="32" width="112" height="48" rx="6"/>
      <rect x="400" y="32" width="160" height="48" rx="6"/>
    </g>
    <g fill="currentColor" text-anchor="middle">
      <text x="64" y="56" dy="0.35em">Browser</text>
      <text x="288" y="56" dy="0.35em">API</text>
      <text x="480" y="56" dy="0.35em">Identity provider</text>
      <text x="176" y="48">POST /login</text>
      <text x="372" y="48">code</text>
    </g>
    <g stroke="currentColor" stroke-width="1.5" marker-end="url(#login-arrow)">
      <line x1="120" y1="56" x2="230" y2="56"/>
      <line x1="344" y1="56" x2="398" y2="56"/>
    </g>
  </svg>
  <figcaption id="login-cap">
    The browser sends the login to the API, which checks it with the identity provider.
  </figcaption>
</figure>
```

## Inside the SVG, never

`<script>`, `<style>`, `<foreignObject>`, external `href`s, embedded fonts, long decorative path
data. A drawing that needs them wants a graphics tool, not a hand-written diagram.

## Overlap check

Run this in the page's console, or through a browser tool, and fix every line it returns. It finds
labels that touch each other or are cut off at the edge. It does not see text wider than its own box
or a line across text; look for those yourself.

```js
(() => {
  const found = [];
  for (const svg of document.querySelectorAll("svg")) {
    const edge = svg.getBoundingClientRect();
    const labels = [...svg.querySelectorAll("text")]
      .map((text) => [text.textContent.trim(), text.getBoundingClientRect()]);
    labels.forEach(([name, box], index) => {
      if (box.left < edge.left - 1 || box.right > edge.right + 1
        || box.top < edge.top - 1 || box.bottom > edge.bottom + 1) found.push(`cut off: ${name}`);
      for (const [other, next] of labels.slice(index + 1)) {
        const wide = Math.min(box.right, next.right) - Math.max(box.left, next.left);
        const high = Math.min(box.bottom, next.bottom) - Math.max(box.top, next.top);
        if (wide > 1 && high > 1) found.push(`overlap: ${name} / ${other}`);
      }
    });
  }
  return found;
})()
```
