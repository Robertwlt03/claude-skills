# Pictures on a model

Contents: which kind · pixels per unit · a picture of its own · the bake script ·
data on the object · what the
checks do. Skip this file for a palette model; it needs none of it.

## Which kind

Choose by how often the surface comes back, and take the first that fits.

| Surface | Picture |
|---|---|
| Plain colors, the whole set in one look | palette, one small picture for everything |
| Large and even: wall, floor, ground | one tile that repeats |
| Edges, frames, beams, pipes | a strip sheet: bands that repeat along one direction |
| One special thing seen close | its own unwrapped picture, with or without a baked normal map |

One set uses one density and as few materials as possible. A single prop should not pull in a
large shared sheet; give it a small one of its own. See-through parts get their own material,
because blending changes how everything that shares it is drawn.

## Pixels per unit

Do not copy a number from a studio: theirs fits their camera. Calculate yours.

`pixels per unit = screen height ÷ (2 × distance × tan(vertical field of view ÷ 2))`

Take the closest distance of normal play. One picture pixel is then one screen pixel there.

| Camera (1,080 pixels high, 60° vertical) | Pixels per meter |
|---|---|
| 10 m away | 94 |
| 5 m | 187 |
| 2 m | 468 |
| 1 m | 935 |

- The view angle only lowers the need: a surface seen at a slant shows fewer pixels along its
  depth. So the formula is the upper limit, and the nearest visible spot decides, which for a
  floor is the one at the lower edge of the screen, not the middle of the room.
- Engines also give a horizontal field of view. Turn it first:
  `vertical = 2 × atan(tan(horizontal ÷ 2) × height ÷ width)`.
- Round up to what a picture of 256, 512, 1,024 or 2,048 pixels gives. A tile of 1,024 pixels at
  256 per meter covers 4 m.
- Keep everything in the set within a quarter of the chosen value (starting value). Allowed
  exceptions, named in the report: faces, and things held in front of a first-person camera.

`--density 256` measures the exported file against it and also reports a stretched surface. Repeat
counts set in the engine instead of the file are not seen; include them in your number.

## A picture of its own

Order: final mesh → triangles → UVs → bake → look. Changing the mesh after the bake ruins it.

- **Every hard edge needs a UV seam.** Otherwise a bright or dark line runs along it in the baked
  normal map. The other way round is free: a seam may lie on a soft edge.
- **Bake exactly the triangles you export.** Two programs may cut a four-sided face along
  different diagonals, which shows as an X in the light.
- **Padding:** the color runs over the edge of each island by width ÷ 128: 8 pixels at 1,024, 16
  at 2,048. Gaps are twice as wide. Too small looks fine up close and shows lines from afar,
  where the picture is used in a smaller version.
- Mirrored halves that share one place: move one of them by exactly one whole unit before the
  bake, or both bake over each other.
- Green of the normal map: up in glTF, Godot, Unity and Roblox; down in Unreal. Dents that look
  like bumps mean the wrong one.
- Only color pictures are sRGB. Roughness, metal and normal maps are plain data; they look washed
  out or too shiny when the import treats them as color.
- Bake the normal map alone and small first. If that is wrong, nothing after it will be right.

## The bake script

`S/bake.py --low Crate.glb --high Crate_detailed.blend --out baked --size 256` puts the detail of
one model onto another that lies in the same place. It bakes in this order and stops when the
normal map is wrong: normal, shading, roughness, metal, color. Name the ones you need with
`--maps`. It writes a PNG for each and the light model with them as `.blend`, `.glb` and `.fbx`.

- First 256 pixels, look at the normal map, then the final size. It runs on the processor, and the
  time grows with pixels and triangles; ask before a long run.
- `--unwrap` makes UVs when there are none: islands split at 66 degrees, gaps as above, hard edges
  only at their ends. Good enough for props; a face or a hero piece deserves seams set by hand.
- `--high` may be the same file as `--low`. That turns several materials or a palette into one
  picture; leave `normal` out of the maps then.
- `--reach` is how far outside the light model the rays start. Too small leaves empty pixels, too
  large picks up the neighbor: a finger bakes onto the next one. Spread such parts before the bake.
  On a fault the script bakes small trials at other reaches and names one that passed, or says
  that none did.

| Finding | Usual cause |
|---|---|
| reach: pixels stay empty | detail stands out further than `--reach`, or the models lie apart |
| normal: it is flat | the detailed model has nothing more; was the right file given? |
| normal: points into the surface | `--reach` starts inside another part, or faces are inside out |
| islands: belong to two faces | mirrored halves on one place; move one by a whole unit |
| use: little of the picture carries surface | islands too small, or too many: weld, unwrap larger pieces |
| color space | a picture was marked wrongly; the same check runs in `check_model.py` |

Shading goes into the glTF as occlusion. Roblox has no place for it; leave it out there, or mix a
little into the color and say so. After the bake run `S/model-manifest.mjs write` with `--baked`.

Often no bake is needed: a bevel of one or two steps with normals weighted by face size
(`finish(..., smooth_angle=30)`) catches the light like a rounded edge.

`--baked` checks hard edges and gaps. It reports gaps below width ÷ 128, half of the recommended
width, because some makers work with that; aim for the full one.

## Data on the object

What a thing *is* (door, wood, can be climbed) belongs in a custom property, not in its name:
`model["surface"] = "wood"` in the build script. A renamed part then keeps its meaning.

The kit exports these to both formats. In the GLB they are called `extras`; the manifest lists
them per part under `properties`. In the engine an import script of the game must read them: none
does anything with them by itself. Check one value after the import.

## What the checks do not see

Blurred or ugly pictures, baked-in light, a normal map from elsewhere with its green turned, a tile
whose repetition shows, and KTX2 or WebP pictures (their size is not read). Look at the model in the
engine at play distance. Without an engine, `S/render_turntable.py` shows metal, glass and smooth
shading, which `preview.py` cannot; it needs a graphics card, so ask first.
