# Interaction

An HTML or SVG chart is interactive by default; a bare stat tile is the only exception. Hover
adds detail, but no value is reachable only by hover: labels or the table view hold it too.

## Hover and focus

- **Lines and areas:** a vertical hairline follows the pointer and snaps to the nearest point in
  time; one tooltip lists every series at that point, value first and prominent, series name
  second, each with a short line in its color.
- **Bars, dots and cells:** the mark itself is the target; its tooltip shows category and value;
  the hovered mark lightens or gains a ring.
- Hit areas are larger than the marks: bars include their gap, scatter points get an invisible
  target of 24px or more, dense scatter plots find the nearest point.
- Keyboard focus moves through the marks or the time steps and shows the same tooltip as hover;
  each mark's accessible name holds its series, category and value.
- On touch, a tap shows what hover shows, and a tap elsewhere closes it.
- Names from data (series, categories) go into the tooltip with `textContent`, never as HTML.

## Filters and time ranges

- One row of standard controls above all charts, left-aligned, styled like the chart's text;
  never inside a card and never one per chart.
- The time range comes first, with presets (today, last 7, 30 and 90 days, this month) before a
  custom range.
- A filter applies to everything below it: every chart, tile and table shows the same slice.
- While new data loads, keep the last chart visible at reduced opacity; no skeleton and no jump in
  layout.

## Table view

Every chart has a table with the same numbers, behind a toggle or below it, with the series as
columns and a caption naming what the chart shows. It is the accessible twin of the chart and the
place for values a label could not hold.

## Empty and error states

An empty chart says what will appear and why it is empty (no data in this range), keeping its
axes; an error says what failed and offers to retry.
