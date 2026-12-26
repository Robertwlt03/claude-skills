# Marks, labels and figures

## Marks

| Mark | How |
|---|---|
| Bar or column | At most 24px thick, with air between bars; 4px rounded corners at the value end, square at the baseline; every bar grows from zero; if the axis has to start elsewhere, use points or a line instead |
| Line | 2px, round joins and caps |
| Marker and end dot | At least 8px across, filled with the series color, with a 2px ring in the surface color |
| Area | The series color at about 10% opacity, with its line on top |
| Gridline and axis | A 1px solid line one step off the surface, quiet; never dashed |

- Touching marks (stacked segments, neighboring bars) are separated by a 2px gap in the surface
  color, never by a border or outline.
- Overlapping marks (dots, end markers) get the same 2px surface ring.

## Labels and legend

- Two or more series: always a legend; up to four also labeled directly at the line end or bar
  tip. One series: no legend; the title says what is plotted.
- Label what the story needs (the last point, the extreme, the series in question), never a
  number on every point.
- A label goes inside a bar only when it fits with room on both sides and its ink reaches 4.5:1
  on the fill; otherwise it goes outside the bar's end or into the tooltip. A segment inside a
  stack gets no label; never crop text with `overflow: hidden`.
- Labels that collide at line ends are not nudged apart: use leader lines, or the legend and the
  tooltip; past about four close lines, small multiples read better.
- Axis ticks: round values; written in full below 10,000 (1,000, 2,000), compact once the axis
  reaches 10,000 (10K, 20K), one style per axis, in the page's language and number format.
- Text wears the ink colors; the series color appears only in the swatch, dot or line beside it.
  Legend swatches mirror the mark: a short line for lines, a small rectangle for bars and areas.

## Figures

- **Stat tile:** a label in sentence case without a colon, the value in the sans face at a
  semibold weight and compacted (1,284; 12.9K; $4.2M), an optional change against a named period
  (colored by whether that direction is good, with a sign and an arrow, never color alone), an
  optional small trend line in a muted color with the latest point in the accent.
- **Large figure:** 48px or more in the same sans face as the rest, once per view.
- **Meter:** the filled part shows the amount (accent, then warning, then critical as it nears a
  limit); the empty track is a lighter step of the same color.
- **Segmented bar:** parts proportional to their share, no baseline so both ends are rounded, a
  zero part draws nothing. Thin: 8px (4px in dense rows), no text. Tall: 28px at most, each part
  its own block with 4px corners, its share printed inside where it fits; a legend names the
  parts in block order, and hover, focus and the accessible name give each part's name, amount
  and share.
- Digits that line up in columns (tables, ticks) use `font-variant-numeric: tabular-nums`; a
  large standalone number does not.

## Texture

A diagonal line pattern (45° and its 135° mirror) in a step of the fill's own color, for readers
who switch it on, for print, and for forced-colors mode. Never on by default and never as
decoration.
