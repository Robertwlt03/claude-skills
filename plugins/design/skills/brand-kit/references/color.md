# Color

## The ramps

`brand-tokens.mjs init` builds six ramps of eleven steps (50 to 950) in OKLCH, the color
space whose lightness matches what the eye sees:

| Ramp | Hue | Chroma |
|---|---|---|
| brand | the brand color's | the brand color's, calmer at both ends so tints do not glow and shades do not turn muddy |
| neutral | the brand color's | 0.012, so the grays lean faintly toward the brand |
| success | green (145°) | 0.15 |
| warning | amber (70°) | 0.15 |
| danger | red (27°) | 0.19 |
| info | blue (250°) | 0.13 |

Lightness runs from 0.97 at step 50 to 0.25 at step 950 in every ramp, so step 700 of one ramp
is about as dark as step 700 of another. The brand color replaces the step nearest to it in
lightness, unchanged. Colors outside sRGB lose chroma until they fit, never lightness or hue.

When the brand hue lies within about 20° of a semantic hue (a red brand and danger, a green brand
and success), keep both and say so in the guide: the semantic color always comes with an icon and
a word, so it never has to be told apart from the brand by hue alone. Shift the semantic hue by
editing its ramp's components only when the two still look the same side by side.

## The roles

Pages use roles, never ramp steps. Each role exists in both themes and points at a step:

| Role | Light | Dark | Used for |
|---|---|---|---|
| surface | neutral 50 | neutral 950 | the page |
| surface-raised | neutral 100 | neutral 900 | cards, menus, inputs |
| text | neutral 900 | neutral 50 | body text and headings |
| text-muted | neutral 700 | neutral 400 | captions, hints, secondary text |
| line | neutral 200 | neutral 800 | dividers; decoration, no minimum |
| border | neutral 500 | neutral 500 | borders of inputs and controls |
| primary | brand 600 | brand 400 | buttons, selected states |
| primary-hover | brand 700 | brand 300 | the same, on hover and press |
| on-primary | neutral 50 | neutral 950 | text and icons on primary |
| link | brand 700 | brand 300 | links in text |
| focus-ring | brand 500 | brand 400 | the keyboard focus outline |
| success, warning, danger, info | step 700 | step 300 | status text and icons |
| success-surface … info-surface | step 50 | step 950 | the background of an alert or badge |

Dark mode is its own set of steps, not an inversion: no pure black (the darkest surface is
neutral 950), lighter brand steps for primary and links, and text one step off pure white.

## The checks

`build` measures every pair below in both themes with the WCAG 2.2 contrast ratio, rounded
down to two decimals, and writes the CSS only when all pass:

| Foreground | Background | Needs |
|---|---|---|
| text, text-muted, link, success, warning, danger, info | surface and surface-raised | 4.5:1 |
| on-primary | primary and primary-hover | 4.5:1 |
| success, warning, danger, info | their own -surface | 4.5:1 |
| primary, border, focus-ring | surface | 3:1 |

4.5:1 is the floor for normal text, 3:1 for large text (24px, or 19px bold), and for the edges
of controls, focus rings and icons that carry meaning. Dividers (`line`) carry no meaning and
have no floor. Roles must be opaque: a color with `alpha` below 1 is refused, since its contrast
depends on what lies beneath. A role the kit adds (an `accent`, say) is listed as not checked;
give it a pair in the script's `PAIRS` when text or a control uses it.

## Fixing a failing pair

Move one role of the pair one step at a time, then build again; never edit a hex value of a
generated step by hand.

- Text too light on a surface: the text role one step darker in light mode, one step lighter
  in dark mode.
- Light brand colors (yellow, lime, cyan, light orange): primary stays on a mid step and
  `on-primary` turns dark (neutral 950) in both themes; the brand color itself stays for large
  areas, illustrations and accents.
- Dark or near-black brand colors: primary stays dark in light mode; in dark mode it takes a
  light step (brand 300) with `on-primary` dark.
- When primary moves far from the brand color, say so in the report, with both ratios.

## Taking colors from a project

When the project already has colors, they come first:

1. Read every place colors are defined: CSS custom properties (`:root`, `[data-theme]`,
   `.dark`), a Tailwind config or `@theme` block, Sass or Less variables, token files, and the
   logo's SVG. Skip `node_modules`, build output and vendored files.
2. Count how often each value is used, defined and raw (hex, `rgb()`, `hsl()`) alike.
3. The brand color is the one the logo and the main buttons share; if they differ, the logo
   wins. Start `init` with it.
4. Treat colors closer than about 2 apart in OKLab (×100), or within 2 per RGB channel, as one
   color: keep the most used.
5. Point the roles at the project's own steps where they pass, and name in the guide which old
   values map to which role, so they can be replaced later. Change no project file outside
   `brand/` unless the user asks.
