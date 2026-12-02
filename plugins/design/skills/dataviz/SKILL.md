---
name: dataviz
description: Turns data into charts, figures and dashboards that are right by construction in any medium (an HTML or SVG page, an artifact, plotting code such as matplotlib or Plotly, an exported image). It picks the form from the data's job first (sometimes a single number, not a chart), assigns color by the job it does (identity, magnitude, polarity, status) and checks the palette with a script instead of by eye, keeps one axis, thin marks and a legend for two or more series, labels only what matters, adds hover and a table view, and designs dark mode as its own palette. Use it before writing any chart, graph, plot, stat tile, sparkline, heatmap or dashboard, and before choosing chart colors, such as "chart these sales", "build a KPI dashboard", "plot the results" or "which colors for these five series", even when the user does not name the skill. Not for diagrams of processes or architecture, and not for tables without a chart.
---

# Data visualization

A chart is read by people, so every choice in it (the form, the colors, the labels) either helps
the reader or gets in the way. This skill makes those choices in a fixed order with checks, so the
result is right because of the procedure, not because of taste. Color comes last, and color is
computed, never judged by eye.

## Ground rules

- **The form before the color.** Decide what the data has to show before anything is drawn;
  sometimes the answer is a number in a stat tile, not a chart.
- **Compute the colors.** Run `scripts/check-palette.mjs` on every categorical palette, in light
  and in dark mode, and fix what fails before going on.
- **One axis.** Never two y-scales in one chart; two measures of different size become two
  charts, small multiples, or both indexed to 100 at the start.
- **Color follows the thing, not its rank.** A series keeps its color when a filter removes
  others; categorical colors are taken in a fixed order and never cycled or invented.
- **Text in text colors.** Values, labels, axis text and legend text use the page's ink colors;
  identity comes from a swatch or line beside them.
- **Never color alone.** Two or more series get a legend; up to four also get direct labels; a
  table view holds every value; status colors always come with an icon and a word.
- **What exists wins.** A design system or brand the project already has supplies the colors and
  fonts; `references/palette.md` is only the default, and its structure shows what to supply.

## Steps

1. **Pick the form** from the data's job: `references/form.md`.
2. **Assign color by its job**: identity (categorical), magnitude (sequential, one hue light to
   dark), polarity (diverging, two hues and a neutral middle), or state (status): see
   `references/color.md`.
3. **Check the palette**: `node scripts/check-palette.mjs "<hex,...>" --mode light`, again with
   `--mode dark` and that mode's surface, `--pairs all` for scatter, maps and small multiples,
   `--ordinal` for an ordered ramp. Or load the script as a module in the chart's page with
   `<body data-palette="…">` and read the console table.
4. **Draw the marks** to `references/marks.md`: thin bars with rounded data ends, 2px lines,
   markers of at least 8px, a 2px gap in the surface color between touching fills, recessive
   gridlines, selective labels.
5. **Add interaction** where the chart is HTML or SVG: a crosshair and tooltip on lines and
   areas, a tooltip per mark on bars and cells, hit areas larger than the marks, filters in one
   row above all charts (`references/interaction.md`).
6. **Pass accessibility**: legend, direct labels, a table view, keyboard focus that shows what
   hover shows, dark mode from its own validated steps.
7. **Look at it**: render or screenshot it at the sizes it will be read, and fix overlapping
   labels, clipped text, overflow and anything on the list of mistakes in
   `references/mistakes.md`.

## Report

The chart itself first, then at most four short lines: the form and why, the palette and its
check result in both modes (or the system's colors used), what the reader can do (hover,
filter, table view), and anything that could not be checked.

## Example

❌ A dashboard opening with eight colored bars for one number, a second y-axis for sessions next
to users, a rainbow heatmap, a value printed on every point, and dark mode made by inverting the
light colors.

✅ A stat tile for the headline number with a small trend line, a line chart of users with the
sessions chart below it on its own axis, a one-hue heatmap with a scale legend, labels on the
last point of each line, a legend and a table toggle, and a palette checked in both modes with
the check output in the report.
