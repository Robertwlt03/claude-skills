# An effect as data

Contents: the effect, its layers, limits of the check, allowing something, own pictures. The five
files in `examples/` are complete; start from the nearest one.

Lengths are units; 1 unit is 1 stud in Roblox. In a browser game you choose the pixels for a unit.
Keys are pairs of time and value, `[[0, 4], [0.25, 8], [1, 5]]`: time runs from 0 to 1 over the
life of a particle, starts at 0, ends at 1, at most 20 keys.

## The effect

| Field | Meaning |
|---|---|
| `name`, `role` | the role is one sentence: what, how often, from how far, what it says |
| `main` | name of the layer that carries the outline |
| `distance` | units from the camera to the effect in play |
| `repeat` | the most often it starts in a second, all players near you included |
| `duration` | seconds after which everything is gone |
| `palette` | names and `#RRGGBB`; layers use the names |
| `onGround` | optional; the preview then puts the figure's feet at the effect |
| `layers` | drawn in this order, the last on top |

## A layer

| Field | Meaning |
|---|---|
| `name`, `job` | the job in one sentence |
| `texture`, `grid` | `dot`, `ring`, `streak`, `spark`, `slash`, `smoke`, or your own |
| `count`, `low` | particles, and particles on weak devices; `low` 0 leaves the layer out |
| `at`, `over` | start in seconds; `over` spreads the count over that time instead of one burst |
| `life` | `[shortest, longest]` in seconds |
| `size`, `alpha` | keys; one of them ends at 0 |
| `color` | a name, or keys of names |
| `blend` | `normal`, or `add` for added light |
| `lit` | true for matter that takes the light of the scene: smoke, dust |
| `flash` | true for the one short bright layer; the gate may hold it back |
| `direction`, `lift` | `up`, `forward` (the blow), `back`; `lift` raises the last two (degrees) |
| `spread` | degrees away from the direction at most; 180 is every direction |
| `speed`, `drag`, `gravity` | units a second; halvings of the speed a second; units/s² |
| `align` | `camera`; `forward` along the blow; `velocity` along the flight; `flat` on the ground |
| `turn`, `spin` | degrees at the start, and degrees a second |

All directed pictures point up. `flat` takes round pictures only.

## What the check knows

| Check | Limit | Kind |
|---|---|---|
| `rate` | 400 a second per emitter, 100 on phones | documented by Roblox |
| `life` | 20 s | documented by Roblox |
| `flashes` | 3 in any second, repeats included; one per effect | WCAG 2.2, small areas too |
| `red` | no flash in saturated red | WCAG 2.2 |
| `emitters` | 5 for something that happens every second, 12 for something rare | starting value |
| `particles` | 30 and 120 at once, overlapping copies included | starting value |
| `overdraw` | 0.3 and 1 screens of squares on top of each other | starting value, estimated |
| `early` | brightest in the first quarter | usual practice |
| `main` | at 0.1 s there, half solid, and 4 % of the screen's height wide | starting value |
| `colors`, `cleanup`, `fade` | 5 colors; gone within 3 s; no popping | usual practice |
| `light-ground` | early dark normal layer, about as wide as `main`, in `low` too | usual practice |
| `low` | main shape stays; at most 70 % of an overdraw above 0.15 | starting value |

- Overdraw counts whole squares at `distance` on a wide screen of 70 degrees. Empty corners of a
  picture cost too. Half the distance costs four times as much. No source I read gives a limit for
  phones: measure on one.
- A bright layer that lives 0.2 s or less and covers 1 % of the screen counts as a flash. So does
  any light of that size that comes back with every `repeat`. The check sees one effect.
  Other lights, screen flashes and video need their own count.
- It reads the plan. It does not see how the engine draws it.

## Allowing something

`"allow": { "particles": "the one boss of the game, nothing else is on screen" }` turns a finding
into a line of the report. `rate`, `life`, `flashes` and `red` cannot be allowed.

## Own pictures

Save them as `<name>.png` in the folder of `--textures`, 8 bits per channel with transparency, and
give the layer `"grid": 1`, `2`, `4` or `8`. The preview takes `--textures` too. The check looks
for even cells, an empty rim, a first picture that reads alone, gaps, and dark invisible pixels.
