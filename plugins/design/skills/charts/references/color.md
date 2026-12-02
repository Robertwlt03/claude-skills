# Color by its job

| Job | Encodes | Rule |
|---|---|---|
| Categorical | Which thing | Up to 8 hues in a fixed order, taken from the first slot on |
| Ordinal | Position in an order | One hue, lightness changing steadily; the lightest step still 2:1 against the surface |
| Sequential | How much | One hue from light to dark (dark to light in dark mode) |
| Diverging | Above or below a middle | Two hues of opposite temperature (blue and red, blue and orange), a neutral gray in the middle, the same number of steps per side |
| Status | Good, warning, serious, critical | Fixed colors kept for these meanings, always with an icon and a word |

- If changing the order of the groups would change the meaning, they are ordinal: give them a
  ramp of one hue, not categorical colors.
- One series of named groups (products, teams): every bar gets the first slot's hue. Never color
  bars by their value.
- A series that means good or bad uses the status colors; any other series uses the categorical
  ones; never both meanings in one chart.

## The checks

`scripts/check-palette.mjs` checks a categorical palette (or, with `--ordinal`, an ordered ramp).
Distances are in OKLab, times 100.

| Check | Passes when | Otherwise |
|---|---|---|
| Lightness band | Every color's OKLCH lightness is 0.43 to 0.78 (light mode) or 0.48 to 0.70 (dark mode) | FAIL |
| Chroma floor | Every color has OKLCH chroma 0.10 or more, so none reads as gray | FAIL |
| Color-blind separation | The closest pair under simulated protanopia and deuteranopia is 8 or more apart | 6 to 8: WARN, allowed only with labels, gaps or texture; below 6: FAIL |
| Normal-vision floor | The closest pair is 15 or more apart for full color vision | FAIL, which labels do not excuse |
| Contrast on the surface | Every color reaches 3:1 against the chart surface | WARN: values must then also be readable as labels or in a table |

- Pairs: by default each color with the next one (bars, stacks and lines take the slots in
  order). Scatter plots, maps and small multiples place any two colors next to each other: check
  with `--pairs all`. Fewer colors pass that; the default palette passes it with its first three.
- An ordinal ramp passes when its lightness rises or falls steadily, each step is at least 0.06
  in lightness, the step nearest the surface reaches 2:1, and its hues stay within 40°.
- Text is checked separately: 4.5:1 for normal text, 3:1 for large text (`contrast()` in the
  script).

## Bringing in a design system's colors

1. For each categorical slot, take the system's step of that hue whose lightness is in the band
   and whose chroma is at least 0.10.
2. Run the check. For a pair below 8 apart, move one of the two a step lighter or darker (same
   hue) and run it again.
3. Repeat until the closest pair passes. The system's hues stay; only their steps change.
4. Do the same for dark mode against the dark surface: its own steps, not an inversion.

A dashboard uses one slot order everywhere; never mix orders between its charts.
