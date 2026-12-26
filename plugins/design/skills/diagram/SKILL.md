---
name: diagram
description: Use when a flow, architecture, request sequence, state machine or timeline should be drawn, such as "draw how the login works" or "show the steps as a diagram", for a page, an artifact or a README. Reads how the thing really works, makes one claim per picture, and draws it as SVG or Mermaid, readable in light and dark. Not for charts from numbers or for illustrations.
---

# Diagram

A diagram earns its place when it shows a mechanism a reader would otherwise have to assemble
from prose: where data goes, which parts talk to each other, what order things happen in, which
state comes next, what one option adds that the other lacks. If a sentence says it as fast, write
the sentence instead. Draw as the person who has to live with the system, not as a decorator.

## Ground rules

- **The mechanism, not its name.** A box called "cache" says nothing the word did not; the path a
  request takes through it, and the arrow that disappears without it, say what the word cannot.
  Draw the parts the point depends on and leave the rest out.
- **One figure, one claim.** Write the claim as one sentence before drawing; it becomes the
  caption and the accessible name. A second claim gets a second figure.
- **Every arrow says what moves.** `sends token`, `writes`, `retries 3×`, not a bare line. A
  legend only when one encoding (dashed, colored) repeats; otherwise the label sits on the mark.
- **Comparisons show the difference.** Two options sit side by side in the same layout, so the
  reader can point at the edge or box that differs; the difference carries the one accent color.
- **Both themes from the start.** Ink comes from the page (`currentColor` or its tokens) or from
  the renderer's own light and dark themes; at most one literal accent, which reads on white and
  on near-black alike. Never a fixed dark text color or a white box fill.
- **Readable for everyone.** A caption, an accessible name, text of 11px or more at the size it is
  shown, and meaning that never rests on color alone.
- **What exists wins.** A diagram style, palette or tool the project already uses comes first;
  the defaults here only fill the gaps.
- **Nothing leaves the machine.** The skill never commits, pushes, uploads or publishes a diagram
  unless the user asks.

## Steps

1. **Decide whether to draw** and write the claim in one sentence. Read the code, docs or notes
   the diagram is about, so every box and arrow names something real.
2. **Pick the kind** from what the claim is about (flow, architecture, sequence, state, timeline,
   comparison), and what it must and must not show: `references/kinds.md`.
3. **Pick the medium** from where the diagram will be read: inline SVG in an HTML page or
   artifact, Mermaid in a README or other Markdown, a standalone SVG file only when an image is
   required: `references/media.md`.
4. **Draw it.** Inline SVG to `references/svg.md` (viewBox, grid, text room, arrowheads,
   `currentColor`, the accent); Mermaid to `references/mermaid.md` (syntax that renders, no fixed
   theme, accessible title and description).
5. **Check it**: render the figure, open the picture and look at it, in light and in dark, at the
   narrowest width it will be read. For inline SVG first run the overlap check in
   `references/svg.md`. No text clipped by its box or crossing a line; then go through
   `references/mistakes.md` and fix every match.

## Report

The diagram itself first (or the file it is in), then at most three short lines: the claim it
makes, the kind and medium and why, and how it was checked in both themes, or what could not be
checked.

## Example

❌ Seven boxes in seven colors named "Frontend", "API", "Auth", "DB", "Cache", "Queue" and
"Worker", joined by unlabeled arrows, black text on white fills that disappears in dark mode, and
no caption.

✅ The login as a sequence: browser, API and identity provider as three lifelines, arrows
labeled `POST /login`, `302 to IdP`, `code`, `token`, `Set-Cookie`; the one step that changed
(the token check moved to the API) in the accent; strokes and text in `currentColor`; a caption
that states the claim; and a check in both themes.
