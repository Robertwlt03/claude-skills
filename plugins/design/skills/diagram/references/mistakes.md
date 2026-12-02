# Mistakes to check for

If the diagram matches a line here, fix it before it ships.

## What it shows

- A diagram that repeats a list or a sentence: write the sentence.
- Boxes named after things with no arrow saying how they relate.
- An unlabeled arrow, or a label that only repeats the target's name ("to API").
- The whole system drawn when the claim needs three parts of it.
- Options drawn as separate boxes with no shared layout, so the difference cannot be pointed at.
- A box or arrow for something the code or docs do not have.
- Two claims in one figure, or a caption that describes shapes ("boxes and arrows") instead of
  stating the claim.

## Layout

- Text wider than its box, crossing a line, or cut off at the viewBox edge.
- Crossing lines that moving one box would remove.
- Arrows that end inside a box or float short of it.
- Shapes off the grid: uneven gaps, boxes of different heights in one row, labels not centered.
- A drawing so wide that its text renders below 11px on a phone.
- More than about nine shapes in one figure without grouping.

## Color and theme

- Black or dark gray text, white or light box fills, or any fixed color that vanishes in one
  theme.
- Mermaid with a fixed `theme` or `themeVariables` in a README that GitHub shows in both modes.
- More than one accent, colors used as decoration, or a meaning carried by color alone.
- Text in the accent color.
- A standalone SVG file using `currentColor` and expecting the page's text color.

## Access and code

- No caption, or no `role="img"` with an accessible name (`aria-labelledby` or `aria-label`; in
  Mermaid, `accTitle` and `accDescr`).
- Two figures on one page sharing a marker or gradient id.
- `<script>`, `<style>`, `<foreignObject>` or an external image inside an inline SVG.
- Mermaid that was never rendered: a reserved word such as `end` as a node name, unquoted labels
  with brackets or parentheses, or a diagram type the target renderer does not know.
