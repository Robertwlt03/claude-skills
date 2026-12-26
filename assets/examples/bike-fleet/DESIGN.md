# Fleet dispatch: design

Mode: operate. One screen, open all shift in a dispatch office, from before dawn to evening.

## Direction

- **World:** the train dispatcher's graph sheet (Bildfahrplan): pale green ruled paper, dark ink
  lines, one line for "now" across the whole network.
- **First screen:** one sentence naming the station that needs a decision, then the station board,
  with vans and repairs beside it. A filled button marks an open to-do: a station
  that needs a van, a driver not told yet.
- **Signature move:** a single now line runs through every station. Left of it are the last
  readings, right of it is where the station is heading, ending in a triangle where it runs empty
  or fills up.
- **Color:** restrained. Paper and ink; red means running empty, blue means filling up, amber means
  the data or the plan needs a check. Nothing else has a color, vans and buttons included.
- **Type:** DIN (Bahnschrift on Windows, DIN Alternate on macOS) for headings, names and figures;
  the system face for the rest. No font is loaded from anywhere.
- **Layout:** board left, vans and repairs right, stacked below 1280px. Spacing 4, 8, 12, 16, 24, 32.
  Radius 4 for controls, 0 for the board.
- **Motion:** 150ms on controls. A row that changes group flashes once. Nothing else moves.
- **Bar:** Linear for density and keyboard use, the SBB departure board for legibility.
- **Risk:** the sheet is plain, and a dispatcher who thinks in geography will miss a map.

## Rules

1. Red and blue are the two kinds of trouble and are never decoration. Each always comes with a
   triangle (down for empty, up for full) and words.
2. Stations are grouped by the decision they need: needs a van, van assigned, no action needed.
3. The now line stays at the same x in every row. Never draw arrival times on it: the feed has none.
4. Never say a driver was informed. The page can only copy a message. A plan the feed has not
   confirmed after two hours stops counting as help.
5. No cards, no shadows except the tooltip, no row of big numbers.

## Tokens

They live at the top of `styles.css`, light and dark side by side in `light-dark()`.
