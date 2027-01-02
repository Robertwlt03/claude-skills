# Creatures

Contents: what to expect · the way · rules for the body · changing the tables · weights · the bend
test · what goes wrong · handing over.

## What to expect

A creature is the hardest thing to make by code. Say this before you start:

- Good results: stylized four-legged animals, fish, birds with folded wings, slimes, robots,
  stone and wood beings.
- Weak results: human faces, hands, cloth, fur, anything realistic. Suggest a library, a
  generator plus rework, or an artist.
- Plan several rounds. The first build has the parts in the right place and the wrong charm.

## The way

`build_creature.py` does this, driven by one `Creature` table:

1. **Side view first.** All numbers are (forward, side, height) in design units where the animal is
   about 1.3 tall. One function places them, for skin and bones alike, so they cannot disagree.
2. **Overlapping shells.** Body and head are lofts from rows of (forward, top, bottom, half width).
   Legs, neck and tail are tubes that start well inside the body.
3. **Fuse.** All shells melt into one skin on a fine grid, get smoothed and reduced. What is
   thinner than two cells disappears, so ears, eyes, nose and toes come later.
4. **Halve.** From here only the left half is worked on.
5. **Color.** Regions are tilted ellipsoids; later ones paint over earlier ones. The mesh is cut
   along each border first, which gives clean lines.
6. **Facets**, then mirror the half. Both sides agree exactly.
7. **Ears, inlays, details** are separate small shells. Ears are lofts that end in a point. Inlays
   (the eye and its pupil) are pressed into the nearest skin and turned with it. Details (nose,
   toes) sit half inside.
8. **Rig and weights**, then `S/bend_test.py` on the finished file.

Look at the picture after step 3 without colors. If the gray shape is not the animal, colors will
not save it.

## Rules for the body

Each rule names the fault it prevents and how to see it in the pictures.

| Rule | Check |
|---|---|
| **Joint widths.** Along a leg thick and thin take turns: upper leg wide, elbow narrower, forearm muscle, thin above the wrist, wrist a little wider, thin again. Widest to thinnest is at least 2 to 1 | Side and front view: name shoulder, elbow, wrist, hip, knee and heel by pointing at them |
| **Joint angles.** No two leg pieces in one line. In front the elbow lies behind the wrist, behind the heel is the point furthest back | Side view: the middle line of each leg bends at least twice |
| **Color borders on limbs** follow the limb: a tilted, narrow region runs up it and ends in an arch. A level border makes trousers | Front and side view: no horizontal cut around a leg |
| **Skull, neck, withers** are one line. The skull starts as a small ring inside the neck, the neck tube reaches deep into skull and chest | Side outline: no step or notch between ear and back |
| **Tail root.** The top of the tail's first point lies on the back line, and the tube starts inside the rump. Thickest near the middle, the last radius nearly 0 | Side outline: the back runs into the tail without a notch; the tip is a point |
| **Hips and shoulders** start lower and further in than the back line | Top view: no lumps above the body |
| **Paws** are wedges, high behind and low in front, with toes as separate bumps | Front view: count the toes |
| **Face.** Muzzle at least two thirds as deep as long, a step at the brow, eyes with a pupil, ears wide at the base with an inner color | High front view: the eyes do not break the outline of the head |

## Changing the tables

| To get | Change |
|---|---|
| Another size | `scale` only |
| Longer legs | the height of the body rows and the first tube points, together with the bones |
| Heavier look | half widths of the chest rows, leg radii, a shorter neck |
| Cute | head larger by a third, eyes lower and wider apart, legs shorter |
| Dangerous | head lower than the shoulders, chest deep, legs longer behind |
| No tail | remove the tube, its bones and its bends |
| No ears | `ears=[]` and remove the ear bones |
| Fewer triangles | `faces`; the result has three to four times as many with this many colors |

Proportions of the hound: ear tips at 1.42, back at 0.9, belly at 0.5, body length 0.95.
Measure your animal in a side picture the same way before you touch the table.

Hind legs carry the likeness: thigh forward, shin back, then the long foot goes straight down.
The joint that looks like a backward knee is the heel. An animal with four equal posts for legs
reads as a table.

## Weights

Automatic weights from Blender mix the two legs of a fused skin, because they lie close. The
example gives each point at most two bones, chosen by distance divided by the bone's `reach`, and
never mixes left with right.

- A leg pulls the belly along: smaller `reach` for the upper leg, larger one for the spine.
- A joint folds like paper: larger `reach` for both bones there.
- The root bone carries no weight and stands at the origin (a Roblox rule).
- Four weights per point at most. The check counts them and their sum.

## The bend test

`S/bend_test.py Hound.blend --kind four-legs` works for any skinned model, also one from a library
or a generator. It bends each joint to what it must bear and measures the skin. `--kind` is
`person`, `avatar` (arms overhead) or `four-legs`; it knows the joint names of the usual rigs and
turns all others by 15 degrees.

| Number | Fails when | Usual cause |
|---|---|---|
| bones | the skin that a bone moves lies far from it | sides swapped, weights under a wrong name |
| stretch | an edge grows by more than 3.5 average edges | one point hangs on a far bone |
| loss | more than 60 % of the flesh around the joint is gone | every point hangs on one bone only, or no ring of points at the joint |
| crossing | more than 4 % of the skin runs through itself, for each bent joint | `reach` too small, limb too thick for its bend |

The limits are judgment, set on the hound and on a plain person made of tubes. Look at `poses.png`:
it shows the eight poses nearest to a limit. Shoulders, hips and elbows lose the most.

For a jaw, a wing or a joint that bends further, give own angles with `--poses poses.json`. They
replace the built-in ones of that bone:

```json
{ "Jaw": [["pitch", 30]], "LeftUpperArm": [["front", 120], ["out", 90]] }
```

A way is `front`, `back`, `out`, `up` or `down` (the limb swings toward it), or `pitch`, `yaw` or
`roll` with a sign. Accept a finding with `--allow <bone>` and say why. A passed test does not mean
that a run looks good. Only an animation in the engine shows that.

## What goes wrong

| You see | Cause | Fix |
|---|---|---|
| Dent or collar where neck or tail starts | the tube starts too near the surface, or the head begins with a full-size ring | start it deeper, begin the head small |
| Ears or tips vanish | thinner than two grid cells | a shell of its own after the fusing |
| Teeth along color borders | painted without cutting | `cut_borders` |
| Eyes like beads | sitting on the skin | an inlay: flat, turned with the skin, mostly hidden |
| Sausage look | all radii change evenly | the joint widths above |
| Legs merge | gap smaller than two cells | larger side distance, or a finer grid |
| Nice from the side, flat from the front | widths never checked | look at front and top as well |

## Handing over

Give the `.blend` with the rig, the `.glb` and the `.fbx`, the list of bones, and the size. Say
that animations are not included, and that a rig of its own cannot play the animations made for
Roblox characters.

---

Parts adapted from the notes "Low-Poly Creature From a Flat Reference Sheet" and "Procedural
Creatures - Fused Shells, Quad Cages and Faceting" and from the script `build_wolf_v3.py` of the
fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened,
reworded, the script restructured into a builder driven by tables, with another animal, own
coloring, weights and tests. Not reviewed or endorsed by fwjelaa.
