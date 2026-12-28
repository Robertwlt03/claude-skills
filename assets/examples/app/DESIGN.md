# Design: Wattle

```text
Direction: the caretaker's night round. Everything normal is ink on pale green-gray; the yellow of
  wattle blossom means one thing, "look here".
First screen: a sentence and one action on top, the real tool at work below, cut by the window's edge
Signature move: charts everyone knows, one color that matters. Bars are the usual use in gray, and
  only what lies above it is stacked on top in yellow: in the chart, the list beside the ring,
  the rows, the alerts.
Color: restrained. Neutrals tinted green, one accent, red for a lost connection only
Type: Onest in 400, 500 and 600, shipped in fonts/ with its license; tabular figures in columns and axes
Lettering: plain, the name is small beside three blossoms
Pictures: none. The interface is the picture, drawn live from data.js
Structure: The night (chart), Alerts (list), Buildings (table), Price (slider)
Layout: 1184 px of content, 32 px margins, 128 to 144 px between sections (80 on phones);
  radius 14 for panels, 8 to 10 for controls
Motion: once per part, as if used. The night draws itself (0.9 s), the alert opens (0.32 s), the list
  sorts itself (0.9 s). In the tool only answers to input, 0.15 to 0.42 s
Bar: Linear, Things; Plausible for the tool
Risk: with everything quiet, the yellow carries the page. Used for anything else, it stops working.
```

## Tokens

At the top of `style.css`, light on `:root`, dark under `prefers-color-scheme`, `[data-theme="dark"]`
and, for the night section, `[data-scheme="dark"]`.

| Role | Light | Dark |
|---|---|---|
| ground, surface | `#f3f5f0`, `#fdfefc` | `#131713`, `#1a1f1a` |
| ink, muted | `#1a211b`, `#59635a` (5.7:1) | `#e9ede6`, `#a0aaa0` (7.0:1) |
| accent, text on it | `#e4da2c`, `#1c200c` (11.4:1) | `#e0d74b`, `#1c200c` |

## Rules

1. Yellow marks what is above usual and the one main action. Never a series, a heading or decoration.
2. A state is a shape and a word: filled "New", hollow "Seen", ticked "Solved".
3. Bars for time, a ring for shares, small bars in a row. A chart that needs explaining is the wrong
   chart. The night is shaded and says "Night".
4. Electricity, heat and water have different units, so a chart shows one of them. No second axis.
5. Every chart has a table with the same numbers, and the arrow keys read what the pointer reads.
6. Rows are 36 px with a mouse, 46 to 48 px with a finger. No boxes inside the tool, only lines.
7. Numbers never count up, and nothing moves in the tool unless someone asked.

## Files

`data.js` holds the example data and the arithmetic, `ui.js` the parts both pages share, `page.js` and
`dashboard.js` one page each. The HTML already contains the finished first state, so both pages are
complete without a script. After a change to `data.js` or `ui.js` that first state has to be written
into the HTML again.
