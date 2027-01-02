# Shapes and styles

Contents: silhouette · shape language · weapons · buildings and kits · ends and joins · voxels · low
poly · color · comparing with a picture. Shares and widths are starting values unless a source is
named.

## Silhouette

People name a thing by its outline before they see a color. Test it early: black on white, small
(64 pixels high), from the side the player sees. When it is unclear, exaggerate the one feature
that makes the thing what it is, and drop what competes with it.

Vary the sizes: one big form, a few middle ones, small ones only as accents. Equal sizes and equal
gaps look like a machine made them. Leave quiet areas.

## Shape language

Round reads friendly, square reads steady, pointed reads dangerous. Choose one as the main form
and keep it through the whole set. Chunky styles thicken thin parts by a third to a half, and use
bevels of 3 to 6 % of the part's width; crisp styles use 1 to 2 %.

## Weapons

- Build in one frame: grip at the origin, blade up (+Z), edges along Y, flat sides along X.
  Everything mirrors on two axes, and `--symmetric X,Y` proves it.
- Parts: grip, pommel, guard, blade. Each is its own object, so its origin and name can be used
  in the engine.
- Longsword proportions of the example: blade about 70 % of the length, grip about a fifth, guard
  about 30 % of the length across. For a hero look, widen the blade and shorten it.
- Blade: cross-sections along the length, width and thickness shrinking together, the tip on one
  point. A flat plate with a triangle on top reads as a toy.
- The edge is a color of its own: a light strip along the ground bevel reads at any distance.
- The hand needs room: a grip of about 1 stud for one hand in Roblox, and a radius the hand can
  close around.
- Axes and hammers: the head sits on the shaft with material on both sides of it. A shaft that
  ends at the head's underside looks glued.

## Buildings and kits

- The door comes first, then the wall height, then the roof. Compute each number from the one
  before it, so a change moves everything along.
- One function gives the underside of the roof at any place. Gable walls, chimney and shingles
  all ask it.
- Log walls: courses on the side walls and on the gable walls differ by half a course, and the
  distance between courses is smaller than two radii, so logs lock.
- **A kit** needs one grid, one wall thickness, one origin rule and pieces whose ends agree to the
  last digit. Read `kits.md` before the first piece; it has the test with blank pieces.
- Repeat nothing more than about three times without a variation in turn, size or color.

## Ends and joins

These faults pass every number in the script. Look for them in `views.png`.

| Rule | Check |
|---|---|
| A piece that ends at a slope is cut along the slope, never in steps. Pull its end points back to the slope's own function, a little into the neighbor | Front view: one straight line along the slope, no stairs, no sky |
| Neighbors that end at the same slope go in differently deep | `z-fighting` passes |
| Where one body goes through another, a collar or foot covers the line: chimney and roof, blade and guard, post and floor | Every such place has a third shape around it |
| A groove, stripe or taper runs out over several sections to a point | No line crosses the form where it ends |
| Colors of a strip go by its place in the ring of faces, not by measuring each face | The strip has one color from end to end |
| Whatever should be hollow looks hollow: a dark hole in a chimney or barrel | Top view shows the hole |
| The end of a bar gets a shape of its own: knob, flare, cut face in another color | The outline changes at the end |
| The lowest course rests on the ground on all sides | Side views: no gap under any corner |

## Voxels

- Fill cells in a dictionary (`{(x, y, z): color}`) and call `kit.voxels`. Faces between filled
  cells are never made, and flat neighbors of one color merge.
- One cell size for the whole game. Mixed sizes break the style more than anything else.
- Diagonal cells that touch only at an edge make an edge with four faces. The check reports it;
  add a cell or leave a gap.
- No bevels. Light and small color changes do the work. Three close shades of a color are enough.

## Low poly

- Facets are the style, so they must be chosen: large flat ones on large forms, smaller ones at
  joints and faces. Even noise over everything looks like a broken scan.
- Flat shading: `finish(..., smooth_angle=0)`. For smooth forms with crisp edges give 30 to 40;
  the kit then weights normals by face size, which keeps flat areas flat.
- Vary color a little per plank, log or stone. Never per triangle.

## Color

One small palette picture for the whole object, better for the whole set: one material, one draw
call, and a new color set is a new picture. Five to twelve colors. Order them by role: main,
shade, light, accent, dark. The accent covers a tenth at most and sits where the player should
look.

Do not paint light or shadow into the colors; the engine lights the model. Metal and glass need
their own material in the engine, so make them their own part.

## Comparing with a picture

1. Write down shares measured in the picture (height of the head ÷ whole height) before you
   model. Judge the finished model against that list, not against your memory of it.
2. For a straight view: `compare_outline.py model.glb picture.png --view front`. It compares 12
   bands from the top and names the ones that differ. The limit of 0.06 of the height is one
   maker's experience; differences below 0.05 were noise there.
3. A picture in perspective cannot be compared by numbers. Compare shares and the order of
   overlapping parts instead, and say so.
4. Ask a fresh reviewer who does not know the goal what the outline shows. Whoever built it sees
   what they meant.
5. After three rounds without a clear gain, stop: the way of building is wrong, not the numbers.

## Beside the other models

A model is right when it fits its set: one scale, one shape language, one fineness, one palette.
Write down for the set before the second model: the palette, how thick thin parts are, how wide
bevels are, and the triangles of one middle-sized prop. Then run `S/check_set.py`
(`sets-and-levels.md`).

Do not copy a protected character, logo or a design from another game. Take the idea (a broad
blade, a crossed guard) and make your own shape.

---

Parts adapted from the notes "Shape Language and Silhouette Testing", "Modeling Weapons and Props",
`Stylised Weapons From a Concept`, `Stylised Log Cabin Worked Example`, "Modular Environment Kits",
"Meshing Voxels for Roblox - Greedy Meshing and Export", "The Gradient Palette Texture Workflow" and
`Clean Stylised Shading - Weighted and Custom Normals` of the fwjelaa vault, © 2026 fwjelaa (FWJ
STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened,
reworded, built and measured again with the scripts of this skill, of which `build_cabin.py` is
adapted from the vault's script `build_log_cabin.py`. Not reviewed or endorsed by fwjelaa.
