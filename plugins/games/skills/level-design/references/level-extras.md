# Measured jumps, closed places, camera, pacing

Contents: [Measured jump](#measured-jump) · [Places out of reach](#places-out-of-reach) ·
[Camera](#camera) · [Pacing](#pacing) · [Hills](#hills) · [The picture](#the-picture)

All entries here are optional parts of the level file. The numbers in `limits` are judgment.

## Measured jump

The formula knows speed, jump and gravity. It does not know what the engine makes of them: the
length of its time step, little control in the air, a script that slows the landing. A jump measured
in play settles it. Put it beside the values it was made with:

```json
"movement": {
  "speed": 16, "jumpSpeed": 50, "gravity": 196.2,
  "sources": { "speed": "config", "jumpSpeed": "config", "gravity": "assumed" },
  "measured": { "jumpHeight": 6.4, "jumpDistance": 7.9,
    "with": { "speed": 16, "jumpSpeed": 50, "gravity": 196.2 } }
}
```

- `measured` overrides the formula. The arc keeps its shape and is stretched to the measured height
  and to the measured length on the level; long falls stay an estimate.
- `with` guards against old proof: after a change of speed or jump the check stops with "measure
  again". Never edit `with` to get past that.
- `sources` marks each value as `config`, `measured` or `assumed`. Assumed ones are printed.
- Roblox: `Walker.measure` (`roblox.md`). Other engines: the recipe in `proof.md`. Measure when
  jumps above 80 % of the reach are on the main way, and always when the character slides, glides or
  has little control in the air.

## Places out of reach

Shops behind a counter, paid areas, roofs, later regions. Mark the node with `"offLimits": true`,
and give the character with every upgrade the game sells or hands out:

```json
"strongest": { "jumpSpeed": 70, "speed": 24, "extraJumps": 1 }
```

- The check ignores the planned links and tries every node and block top, around the ends of walls
  as well. `leak` names the route.
- List everything one can climb as a node or under `blocks`: crates, signs, lamps, vehicles, trees.
  The usual leak is a wall that is high enough from the ground and too low from the crate beside it.
  With `--built`, pieces placed by hand count too, as long as the reader found them.
- "Only by catching an edge" adds half a body and one step. Close those as well: players try often.
- A wall that ends where the floor ends can be jumped around. Run it on, or turn the corner.
- A roof over the whole take-off limits every jump; a passage under half a body counts as closed.
  Both are simplifications, so let a person with the strongest character try the place.
- Not covered: being pushed, thrown, carried or seated through a wall, and cheats. What is paid for
  also needs a check in the game's own logic, on the server.
- No `strongest`: the normal character is tried, and the output says so.

## Camera

```json
"camera": { "distance": 12.5, "height": 9, "pivot": 4.5, "shoulder": 0, "radius": 0.4 }
```

`distance` behind the body, `height` of the camera and `pivot` (the point it looks past, at the
head) above the floor, `shoulder` to the side, `radius` of the collision sphere. Doors and ceilings
are checked with them: `camera` says how much of its distance the camera keeps and which size would
free it. Under 60 % (`cameraShare`) is a finding.

| Engine | Where to read it |
|---|---|
| Roblox | play, zoom as usual, and read the camera's position against the floor; the zoom limits stand in `StarterPlayer`. With the occlusion mode `Invisicam` walls turn transparent instead: distance 0 |
| Unity, Cinemachine 3 | Third Person Follow: Shoulder Offset, Vertical Arm Length, Camera Distance, Camera Radius |
| Unreal | Spring Arm: target arm length, socket offset, target offset, probe size |
| Godot | `SpringArm3D`: `spring_length`, its `shape`, and its height |

- No follow camera (first person, fixed, from above): `"distance": 0`.
- Doors or low ceilings without `camera` end as `NOT RUN`. Read the values; do not invent them.
- Example by hand: camera 9 high, pivot 5, radius 1, lintel at 8: (8 − 1 − 5) / (9 − 5) = 50 %.
- It assumes a straight walk through the middle. Turning in the doorway and a back against the wall
  need a look in the engine.

## Pacing

Optional on nodes: `intensity` from 0 to 5, `teaches` and `tests` with names of skills.

```json
{ "id": "crusher", "at": [0, 0, 40], "size": [12, 1, 12], "intensity": 4, "tests": ["dash"] }
```

Two warnings along the fastest route: a skill is tested before it is taught, and a peak (4 and more)
follows another without a rest between them (`rest`, or intensity 1 and less). They never fail the
check, because a boss without warning can be meant. How to set the beats stands in `genres.md`.

## Hills

Natural ground is no box. Enter the walked part: a flat node per terrace, and a `ramp` with its
`run` between them, steepest stretch first. Everything beside the path is open ground and belongs to
the grid walk in `proof.md`.

- Roblox terrain is made of cells of 4 studs (official), so edges come out round: no exact jumps
  from terrain. Put parts where a jump begins and ends.
- A slope too steep to walk can still be climbed in jumps along its bumps. It closes nothing by
  itself: put a wall or a drop behind it.

## The picture

`node scripts/plan.mjs level.json --out plan.svg` draws the level from above and from the side, in
one scale. Broken links are red and dashed, findings carry the numbers of the list below the
picture, closed places are hatched. Show it to the person before you build: a wrong layout is easier
to see than to read. With `--built built.json` it draws what stands in the engine.
