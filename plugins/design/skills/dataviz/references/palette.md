# Default palette

A neutral default for projects without their own colors, computed for this skill in December
2026 and checked with `scripts/check-palette.mjs`. A project with a design system replaces these
values with its own (see `color.md`, "Bringing in a design system's colors"), keeping the
structure.

## Categorical (8 slots, in this order)

The order alternates cool and warm and keeps colors that look alike to color-blind readers apart;
take slots from the first on and never reorder them within a page.

| Slot | Family | Light (on `#ffffff`) | Dark (on `#1a1a1a`) |
|---|---|---|---|
| 1 | blue | `#4b72d2` | `#4c6fe3` |
| 2 | orange | `#e24d13` | `#e26216` |
| 3 | teal | `#04c6e3` | `#17aac2` |
| 4 | yellow | `#ea9605` | `#cd9200` |
| 5 | magenta | `#b13aaa` | `#aa5aa4` |
| 6 | green | `#5ca713` | `#5fa901` |
| 7 | violet | `#6c52bd` | `#8060db` |
| 8 | red | `#d1301c` | `#df4952` |

Check results: closest neighbors 22.9 apart for color-blind readers and 27.8 for normal vision in
light mode, 19.3 and 24.0 in dark mode; the first three slots pass `--pairs all` (21.3 and 16.5).
In light mode teal (2.06:1) and yellow (2.37:1) are below 3:1, so charts using them show values
as labels or in the table view; every dark slot reaches 3:1. Orange and red are related; they are
never neighbors, and charts that put any two colors side by side use three slots at most.

## Sequential (blue, steps 100 to 900)

`#e1ecff` `#bfd5fd` `#9ebef8` `#7ba4f0` `#5889e6` `#3d70d1` `#2b58b1` `#1d438c` `#13316d`

- Continuous values use the whole ramp, lightest for the smallest value in light mode and darkest
  for the smallest in dark mode.
- Ordered groups (ordinal): in light mode start no lighter than step 400 (`#7ba4f0`, 2.50:1); in
  dark mode go no darker than step 600 (`#3d70d1`, 3.68:1 at its lightest end).
- A second sequential context on the same page uses slot 2's hue as its own one-hue ramp.

## Diverging (blue to red, neutral middle)

`#1d438c` `#3a65b8` `#638bd5` `#95b2e5` · middle `#d7d7d7` (dark mode `#4d4d4d`) · `#e09e96`
`#d67066` `#c44039` `#9e2320`

Blue for below the middle, red for above it, unless the subject says otherwise (for costs, red
may mean "more"); show a scale legend with the middle value named.

## Status

| Role | Color | Contrast light / dark |
|---|---|---|
| good | `#2e9848` | 3.68 / 4.72 |
| warning | `#eab532` | 1.88 / 9.24 |
| serious | `#e77412` | 3.04 / 5.72 |
| critical | `#d02b31` | 5.16 / 3.37 |

Status colors resemble some categorical slots (warning and yellow, critical and red), and warning
is below 3:1 on white: a status is always shown with its icon and word, never by color alone.

## Surfaces and ink

| Role | Light | Dark |
|---|---|---|
| Chart surface | `#ffffff` | `#1a1a1a` |
| Primary ink (values, titles) | `#1d1d1f` | `#ececec` |
| Secondary ink (axis text, legend, notes) | `#5f6368` | `#a8abb0` |
| Gridline | `#ececec` | `#2c2c2c` |
| Axis and baseline | `#c9c9c9` | `#4a4a4a` |
| Text on a colored fill | `#ffffff` on blue, magenta, violet, red; `#1d1d1f` on orange, teal, yellow, green, warning | `#ffffff` on blue, magenta, violet; `#1a1a1a` on orange, teal, yellow, green, red, warning |

For another palette: put whichever of the two inks has the higher contrast on the fill, and keep a
label inside a mark only where that reaches 4.5:1; otherwise place it outside the mark.

## As CSS

```css
.chart {
  --c1: #4b72d2; --c2: #e24d13; --c3: #04c6e3; --c4: #ea9605;
  --c5: #b13aaa; --c6: #5ca713; --c7: #6c52bd; --c8: #d1301c;
  --chart-surface: #ffffff; --ink: #1d1d1f; --ink-2: #5f6368;
  --grid: #ececec; --axis: #c9c9c9;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .chart {
    --c1: #4c6fe3; --c2: #e26216; --c3: #17aac2; --c4: #cd9200;
    --c5: #aa5aa4; --c6: #5fa901; --c7: #8060db; --c8: #df4952;
    --chart-surface: #1a1a1a; --ink: #ececec; --ink-2: #a8abb0;
    --grid: #2c2c2c; --axis: #4a4a4a; color-scheme: dark;
  }
}
:root[data-theme="dark"] .chart {
  --c1: #4c6fe3; --c2: #e26216; --c3: #17aac2; --c4: #cd9200;
  --c5: #aa5aa4; --c6: #5fa901; --c7: #8060db; --c8: #df4952;
  --chart-surface: #1a1a1a; --ink: #ececec; --ink-2: #a8abb0;
  --grid: #2c2c2c; --axis: #4a4a4a; color-scheme: dark;
}
```

Plotting libraries take the same values as their color cycle (matplotlib `axes.prop_cycle`,
Plotly `colorway`), set once, in slot order.
