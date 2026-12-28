# Tidewright

```text
Direction: an architect's miniature at dawn: a pale town in a teal tide, precise and slender
First screen: the name stands in the sky behind the towers, the town fills the lower two thirds;
  one sentence, Wishlist and Play lie in a bank of sea mist on the left
Signature move: one camera flight. It circles the town while the sea falls, dives between the walls
  down to the dry seabed beside a stranded boat, and rises again to the board of the level
Color: committed. sky rose #E7BDB3 to #F3E2D8 (scene and page ground), ink #1B2747, chalk #FBF5EC,
       night #151D3D to #33516B, vermilion #B5341B only for what the player builds
Type: Tenor Sans for everything, one weight; fallback Gill Sans, Optima, Candara
Lettering: plain, widely spaced; on the first screen it is an object of the scene, towers cross it
Pictures: one live three.js scene; five stills rendered from it (48 averaged passes) stand in without it
Structure: The tide, Play a level, The game, makers, night
Layout: text column 20 to 25rem on the left edge, the world everywhere; no panels, no cards,
  sea mist behind every block of words
Motion: the camera follows the scroll on one monotone curve and leans a little toward the pointer;
  the pointer leaves rings on the water; gulls by day, rising lights at night; spray when something
  is built, rings and lights when the level is solved
Bar: Monument Valley 3, Hades II site
Load: no more than 2.6M pixels and 1.75x; idle sea 20 pictures a second, at rest after 12 s without a hand on the page
Risk: needs a graphics chip; weak machines get fewer pixels, old ones the stills
```

## Files
- `tide.js` the map and the puzzle (which water arrives where, and when). No drawing.
- `kit.js` walls, arches, stairs, turned shapes. `island.js` the twelve islands, dikes, gates, boats.
- `world.js` light, water, reflection, haze, night, camera. `poses.js` camera stops, wide and tall.
- `sound.js` surf and soft tones, made in the browser, off until asked for.
- `page.js` scroll, words, mist, the level. `fonts/` Tenor Sans with its license (SIL OFL 1.1).
- Without WebGL, script or motion: stills from `img/`; the low tide stands below its words, the header does not follow.

## Rules
- Vermilion appears only on marks and on things the player has built.
- The page ground and the sky are the same two tones. Change one, change both.
- Every edge has a fine chamfer (0.007), no rounded blocks. Towers are at least five times as tall as wide.
- Mist lies behind every word that shows (`fog` in `page.js` follows its box). The worst pixel behind
  any text measured 4.7:1 on a wide screen and 5.4:1 on a phone; measure again after a new pose.
- Over the level the picture does not lean: its marks are being aimed at.
- The camera must not pass through a wall. After moving a stop, look at the whole way in small steps.
- After any change to the map, all 48 ways of building must still give exactly one solution.
- After any change to the look, render the stills again from the same poses.
