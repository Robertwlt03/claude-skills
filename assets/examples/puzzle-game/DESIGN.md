# Tidewright

**Direction:** The whole page is one model: carved islands in a painted sea, seen from above, near,
and at night.
**First screen:** The name stands in the water like a row of islands. Below it lies a map you can
play at once, with the goal and the controls beside it.
**Signature move:** The tide. It runs into the channels and goes only where the player lets it.
**Color:** Yellow `#F0BE4A` is dry land and the main button, red `#D8402B` is only what the player
builds, green `#07473F` is the sea.
**Type:** Bowlby One, carved into the model as well, for headings and buttons. Nunito Sans for
sentences.
**Pictures:** All drawn from the same model (`model.js`, three.js), the large stills too.
**Layout:** The map keeps the middle. On upright screens the controls move below it.
**Motion:** Water, boats and walls. The page opens at high water and the sea runs out.

## Rules

1. The rules of the game live in `tide.js` and know nothing about drawing. What you see and what
   counts come from the same field.
2. Exactly one of the 48 ways to build solves the map. After a change to the map, try them all.
3. Every marker is a real button with a name, at least 44 pixels wide.
4. With reduced motion the tide jumps to its end. Without WebGL or scripts a still takes its place.
5. Facts come from `facts.md`. The map on the page is not one of the 60 levels.
