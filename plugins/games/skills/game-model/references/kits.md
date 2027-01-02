# Kits

Contents: the contract · blank pieces first · the layout file · what it cannot see. For walls,
floors, pipes, fences, roads: pieces that must fit each other. Numbers marked "starting value" are
a choice, not a standard.

## The contract

Write these down before the first piece and keep them in the build script as constants.

| Decide | Starting value | Trap |
|---|---|---|
| Grid: one cell | 3 × 3 × 3 m for a person of 2 m (one maker's article, 2025); in Roblox 4 studs fit its usual steps | the three steps may differ, but a piece that turns needs width = depth |
| Footprint of each piece | whole cells | it is the outer box, not the space one can walk in |
| Origin | center of the footprint, on the floor | the center of the *mesh* moves as soon as a wall gets an ornament |
| Wall thickness | 0.125 m from each side of the cell | without thickness, two rooms back to back flicker |
| Door hole | one size for all kits | the frame must reach the edge of the footprint, or a slit stays |
| Steps for trims | a quarter, a half, one cell | free sizes never meet again |

The studio behind Skyrim built over 400 interiors from seven kits with ten people. Its makers
warn of three things: alcoves that leave the footprint, a showpiece built before the plain
pieces, and an origin changed after hundreds of placements.

## Blank pieces first

1. Build every piece as plain boxes, with its final name, origin and cells. Straight, corner, end,
   door, floor and stairs are enough to start.
2. Export them and write a layout: **a ring** that comes back to where it began, **two floors**, and
   each piece at least once.
3. `node S/kit-check.mjs layout.json`. Fix the contract, not the one piece that is off. A special
   filler piece means the footprint is wrong.
4. Put the ring into the engine and walk through it with the real camera and player size.
5. Only now detail. Finish one piece completely before its variants, and run the check again after
   every change of an end.

Variants: change clutter before walls. Players notice the same barrel sooner than the same wall.
Do not stretch a piece to fit; build another length.

## The layout file

Axes as in Blender: X right, Y back, Z up. Each place is piece, cell, and a turn to the left.

```json
{
  "grid": [4, 4, 3],
  "pieces": {
    "Wall": { "file": "Wall.glb", "cells": [1, 1, 1], "origin": "center", "ends": ["-X", "+X"] },
    "Corner": { "file": "Corner.glb", "ends": ["-X", "-Y"] }
  },
  "places": [
    ["Corner", 0, 0, 0, 180], ["Wall", 1, 0, 0], ["Corner", 2, 0, 0, 270],
    ["Wall", 0, 1, 0, 90], ["Wall", 2, 1, 0, 270],
    ["Corner", 0, 2, 0, 90], ["Wall", 1, 2, 0, 180], ["Corner", 2, 2, 0, 0]
  ],
  "without": ["stack"]
}
```

- `file` is relative to the layout. `cells` is `[1, 1, 1]` and `origin` is `center` when left out;
  `corner` means the low left front corner.
- `ends` are the sides where a neighbor must follow: `-X`, `+X`, `-Y`, `+Y`, and `-Z`, `+Z` for
  stacking. Leave out sides that stand free.
- `without` names a test this kit does not need, such as `stack` for a fence. Anything else that
  was not tried ends as NOT RUN: no piece with `ends`, or a piece that was never placed.

| Finding | Meaning |
|---|---|
| reaches over its footprint | an ornament, a bevel or a wrong origin sticks out |
| does not reach the edge | a gap one can look through |
| meets no other end | the layout is open there; close it, or add an end piece |
| … apart | both ends are there, but their corners differ by this much |
| overlap | two pieces want the same cell |

Two ends fit when their corner points agree to a thousandth of the grid. So both need the same
points there: add the same bevel and the same cuts on both sides, or keep detail off the ends.

## What it cannot see

Faces inside the wall that nobody sees, a seam in the picture from piece to piece, light leaking
at a joint, and whether ten walls in a row are boring. Look at the ring in the engine.

Many small parts also cost draw calls. For a few levels with light baked into pictures, one closed
mesh per room can be the better way; a VR team built theirs so.
