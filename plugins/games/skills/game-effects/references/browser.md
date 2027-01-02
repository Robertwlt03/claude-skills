# Browser games

Contents: canvas, freezing, other libraries, cost. `effect-canvas.mjs` was run in Chrome on a Mac.
Facts marked "docs" come from the libraries' pages as read on 2 January 2027.

## Canvas 2D

Copy `scripts/effect-core.mjs` and `scripts/effect-canvas.mjs` side by side into the project, and
the textures made with `--cell 128`: sheets of 512 x 512, a quarter of the memory. (The check then
reminds you that Roblox wants 1024; that does not concern a browser game, so leave out `--textures`
once the pictures are fine.)

```js
import { EffectStage, loadTextures } from "./effect-canvas.mjs";

const hit = await (await fetch("effects/hit.json")).json();
const stage = new EffectStage({ textures: await loadTextures("effects/textures/"), pixels: 24 });
stage.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// where the blow lands; seconds of game time, angle in radians, upward positive
stage.play(hit, { x: enemy.x, y: enemy.y, angle: -Math.atan2(dy, dx), now: gameTime });
// once per frame, after figures and ground, in the same coordinates
stage.draw(context, gameTime);
```

- `pixels` is the length of a unit. The examples expect a figure five units tall: a figure of 100
  pixels means 20.
- `pitch` is how far the camera looks down in degrees: 0 from the side, 90 from above. `flat`
  layers need it.
- `stage.low` is the small version, `stage.flashes` the switch. One stage for the game, because it
  holds the one gate for flashes.
- `loadTextures` waits for six pictures. Pass `{ spark: 1, streak: 1 }` to load only these.
- Give it game time, not the clock: a pause or hit stop then freezes the effects too. The gate
  counts in the same time, so a game that runs faster than the clock sets `stage.flashes = false`
  meanwhile.
- After a restart of the game, call `stage.clear()`.

## Freezing and testing

No clock and no `Math.random` in the drawing, so `spritesAt(hit, 0.1, { seed: 1 })` gives the same
picture each time; test with it. In a game that reads the clock itself, Playwright can hold it
(docs: `clock.install`, then `clock.runFor`).

## Other libraries

Keep the library the game has, and use the plan as the list of values. Not run here:

- **Phaser 4**: `explode(count, x, y)` for a burst, `maxAliveParticles` as the limit,
  `fastForward(ms)` to freeze a moment (docs).
- **PixiJS 8**: `ParticleContainer` for very many, one blend mode per container, still marked
  experimental (docs).
- **three.js**: large soft pictures as planes or sprites, because graphics cards limit the size of
  points. Switch `depthWrite` off for transparent ones.

## Cost

- Large soft squares on top of each other cost, small sparks hardly do. Take smoke away first.
- On canvas, go back to `source-over` after `lighter`. The stage does; your own code after it
  relies on that.
- Coloring a picture is slow. The stage keeps 16 colored pictures per layer, about 1 MB; for a
  sheet of 8 x 8 it is 64 and 4 MB.
- Measure on a phone: ten at once, closest camera, for ten seconds.
