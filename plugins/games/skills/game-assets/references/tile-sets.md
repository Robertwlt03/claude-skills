# Joining tiles and sheets

## Tiles that join

Set `joins` in a group of `style.json` and name the files with the number at the end:

| `joins` | Files | The number is a sum of |
|---|---|---|
| `corners` | 16, `grass_earth_00.png` to `_15` | corners with the upper ground: top left 1, top right 2, bottom right 4, bottom left 8 |
| `edges` | 16, `path_00.png` to `_15` | sides where the way leads on: up 1, right 2, down 4, left 8 |
| `blob` | 47, `wall_000.png` to `_255`, three digits | neighbors with the same ground: up 1, up right 2, right 4, down right 8, down 16, down left 32, left 64, up left 128 |

A blob corner counts only when both sides beside it count, so that 47 of 256 sums are left:

```text
0 1 4 5 7 16 17 20 21 23 28 29 31 64 65 68 69 71 80 81 84 85 87 92 93 95 112 113 116 117 119 124
125 127 193 197 199 209 213 215 221 223 241 245 247 253 255
```

In the game, add the numbers of all same neighbors, then drop each corner whose two sides are not
both there: with up and up right but no right, 3 becomes 1.

`make-starter.mjs` draws each of the three. `asset-check.mjs` then finds:

- a missing number, a wrong name, tiles of two sizes
- every allowed pair whose touching sides differ over more than `maxJoin` of the side: 0.25, for
  blob 0.12, because its inner corners are small. It names the tile to blame and its neighbors
- a blob tile that shows its ground on a side without a neighbor

It compares colors at the sides, so a wrong drawing in the middle of a tile passes, and so does an
inner corner of less than 0.12 of the side: 1 px of 16. The overview page lays every tile out as
a map; look at it.

Engines number in their own order. Godot knows the three schemes as the terrain modes Match
Corners, Match Sides, and Match Corners and Sides; there the person, or a script, marks the
neighbors for each tile once. Nothing here was tried in an engine.

## A sheet with frame data

```sh
node make-sheet.mjs art/style.json art/frames/hero_1.png art/frames/hero_2.png \
  art/frames/hero_3.png --as sprites/hero_walk.png --ms 80,80,160
```

The order on the command line is the order of play. A frame named twice is stored once and played
twice. The sheet and `hero_walk.json` go into the style's folder; the sheet is measured like any
picture, so its group needs `multipleOf` or its size. Keep the single frames outside the export.

| Engine | How it reads the data, from the documentation, not yet run |
|---|---|
| PixiJS | `Assets.load("hero_walk.json")`; the order stands in `animations` |
| Phaser | `load.atlas(key, png, json)`; build the animation from the frame names |
| Godot, Unity and others | no built-in reader: cut a grid of the frame size, or let a small script read the JSON |

`duration` is in milliseconds for each frame. PixiJS and Phaser atlases do not promise to use it, so
set the speed in the game from it.

`asset-check.mjs` compares every JSON file that lists `frames` with the picture of the same name,
also one from Aseprite or a packer: wrong picture or size, frames outside, overlapping, empty or of
different size, no duration, steps and tags that point at no frame, frames nobody plays. It cannot
see whether the movement is good or the feet slide: the person plays it.
