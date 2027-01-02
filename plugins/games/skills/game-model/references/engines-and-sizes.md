# Engines and sizes

Contents: limits per engine · Roblox avatars · size and origin · how much detail is visible ·
budgets · export settings · import traps. Official facts were read on 2026-12-29, those for Unreal
(5.9) on 2027-01-01. Numbers marked "starting value" come from the experience of single makers:
begin there and measure.

## Limits per engine

`check_model.py` holds these in its `ENGINES` table. Change them only when the official page
changed, and put the date beside it.

| | Roblox | Unity | Unreal | Godot | Web (glTF) |
|---|---|---|---|---|---|
| Triangles in one mesh | 20,000 at most | no official limit | no official limit | no official limit | no official limit |
| Materials in one mesh | 1 | several, each a draw call | several, each a draw call | several, each a draw call | several |
| UV sets | 1, inside 0 to 1 | several | several | several | several |
| Faces with more than 4 corners | not allowed | cut on import | cut them before export | cut them before export | exporter cuts them |
| Bone weights per point | 4 at most, none on the root | 4 is the safe choice | 4 is the safe choice | 4 is the safe choice | 4 is the safe choice |
| Format to give | FBX or GLB | FBX; GLB needs a package | FBX, one model per file | GLB, recommended by Godot | GLB |

Further Roblox rules: watertight mesh, bones with scale 1 and rotation 0, the root bone at the
origin, one animation per file. Avatar bodies and things that are worn have limits of their own:
see the next part.

Godot reads name endings as orders: `-col`, `-convcol`, `-colonly`, `-convcolonly`, `-noimp`,
`-rigid`, `-navmesh`, `-occ`, `-occonly`, `-vehicle`, `-wheel`. They also work with `_` or `$` in
place of the hyphen, so a part named `Cart_Wheel` becomes a vehicle's wheel. The check warns.

## Roblox avatars and what they wear

Read on 2027-01-02 on the official pages named below. `check_model.py --engine roblox` checks them
with `--profile`; its table is in `S/roblox_worn.py`. Sizes are studs, wide × high × deep.

**A body**, `--profile roblox-avatar`: 15 closed meshes, pivots at 0, named `Head_Geo`,
`UpperTorso_Geo`, `LowerTorso_Geo`, and for `Left` and `Right` `UpperArm`, `LowerArm`, `Hand`,
`UpperLeg`, `LowerLeg`, `Foot`.

| Asset | Triangles | Smallest | Largest |
|---|---|---|---|
| Head | 4,000 | 0.5 × 0.5 × 0.5 | 3 × 3 × 3 |
| Torso, two meshes | 1,750 | 0.4 × 0.65 × 0.4 | 4 × 4 × 4 |
| Each arm, each leg, three meshes | 1,248 | 0.15 × 0.5 × 0.15 | 2 × 4.5 × 2 |
| Whole body | 10,742 | 1 × 4 × 0.5 | 8 × 10 × 4 |

It also needs an outer cage for each part (`Head_OuterCage`), 19 attachments (`Hat_Att`), and the
bones `Root`, `HumanoidRootNode` and one per part, `Root` and `LowerTorso` at 0, 0, 0. Take cages,
attachments and bones from Roblox's template and change shapes only: cages are matched by their UVs,
so no point may go. At most 4 bones per point, none on the root. Nothing see-through.

**A rigid accessory**, `--profile roblox-rigid --worn hat:normal`: one closed mesh, 4,000
triangles, one attachment, and a size that counts from it. The body is `normal`, `slender` or
`classic`; for example a hat 1.87 × 2.5 × 1.87, 1.78 × 2.5 × 1.78 or 3 × 4 × 3. All kinds are in the
script. The page contradicts itself for slender hair (2.08 deep, but 1.892 in front alone); the
script uses 2.08.

**Layered clothes**, `--profile roblox-layered`: one closed mesh, 4,000 triangles, 8 × 8 × 8 at
most, bound to the bones, with `Shirt_InnerCage` and `Shirt_OuterCage` that keep the same UVs.

Pictures of all three: 2,048 pixels at most on the Marketplace. Not checked here: whether a limb
fills half of its box, how well a cage wraps, and the content rules. Roblox's own UGC Validation in
Studio decides; its old Blender add-ons are no longer developed.

## Size and origin

- One Blender unit becomes one stud in Roblox when the importer's Scale Unit is Studs. It is one
  meter in Unity, Godot and glTF, and 100 units in Unreal, which counts in centimeters. Build in
  meters there too; `--size` stays in meters.
- A Roblox character is about 5 studs tall, a person 1.8 meters. Doors come first in a building:
  about 4 × 7.5 studs or 1 × 2.1 meters (starting values).
- Size is measured on the finished model, never guessed from the script: pass it as `--size`.

| Object | Origin | `--origin` |
|---|---|---|
| Thing that stands on the ground | bottom center | `bottom` |
| Animal or character | on the ground under the hips | `ground` |
| Hand-held thing | center of the grip | name of the grip part |
| Door, lid, lever | on the hinge | name of the hinge part |
| Kit piece | center of its footprint, on the floor | see `kits.md`; `bottom` only when nothing sticks out on one side |

The front of a model is −Y in Blender. That becomes +Z in glTF, which Godot also treats as the
front of a model. Check it with `--front <part>`: mirrored or turned models are found only there.

## How much detail is visible

Pixels on screen = size × screen height ÷ (2 × distance × tan(field of view ÷ 2)).

With Roblox's 70° camera and 720 pixels of height, one pixel at distance `d` is about `d / 520`
units. From that:

- smaller than two pixels, `d / 260`: leave it out, or make it a color;
- three pixels, `d / 170`: comfortable to see;
- a bevel should be two to three pixels wide at the usual distance;
- the outline carries further than anything inside it, so triangles go to the outline first.

Example: a sword seen from 15 units. Smallest useful detail 0.06, bevel 0.06 to 0.09. The same
sword in the player's own hand in first person is 2 units away and can show detail about seven
times finer.

How round is round enough: a circle of radius `r` with `n` sides misses the true circle by
`r × (1 − cos(180° ÷ n))`. Below one pixel nobody sees it. Eight sides for a grip, 12 to 16 for a
barrel, 24 for a big wheel are starting values.

## Budgets

Triangles for the whole object, starting values:

| Object | Phone or many copies | Usual | Seen close |
|---|---|---|---|
| Small prop | 50 to 300 | 300 to 1,000 | 2,000 |
| Weapon in the hand | 500 | 1,000 to 2,500 | 5,000 |
| Small building | 1,500 | 3,000 to 8,000 | 15,000 |
| Animal | 1,500 | 3,000 to 6,000 | 10,000 |

These count triangles; what the engine draws are vertices, counted after the export (see
`after-import.md`). One object with one palette material is worth more than saving 200 triangles.
Many copies must share one mesh.

Pictures for Roblox: 256 pixels for something of 5 × 5 studs, 512 for 10 × 10, 1,024 for 20 × 20.
A palette picture needs only a few pixels per color. For every other engine and for tiles,
calculate the size from the camera, as `textures.md` shows.

## Export settings

`modelkit.export` sets them; check them when you export in another way.

| Format | Setting | Why |
|---|---|---|
| GLB | `export_apply=True` | the default leaves modifiers out |
| GLB | `export_yup=True` | glTF is Y-up |
| FBX | `apply_scale_options="FBX_SCALE_UNITS"` | otherwise 100 times too large in some engines |
| FBX | `add_leaf_bones=False` | the default adds end bones nobody wants |
| FBX | `bake_anim=False` for a still model | otherwise an empty track is written |
| FBX | `path_mode="COPY"`, `embed_textures=True` | the picture travels in the file |

## Import traps

- **Roblox:** a glTF comes in with one more Model around it, and one MeshPart per material. A
  node and a mesh with the same name get `_Node` added. MeshParts from the importer are not
  anchored unless you tick it. Set the collision fidelity: boxes for props, never the precise
  mode for many copies.
- **Unity:** GLB needs the package `com.unity.cloud.gltfast`. For FBX, look at Convert Units and
  Bake Axis Conversion in the Model tab when the size or the direction is off.
- **Unreal:** hulls and names are in `after-import.md`. Nanite takes opaque and masked materials
  only, no morph targets, and does not run with forward rendering or in VR. A rig made in
  meters arrived in 5.8.4 with an extra root bone scaled by 100 (one tester, December 2026);
  working in centimeters cured it. Look at the root's scale in the skeleton before you import a
  second clip. Flip the green of a normal map.
- **Godot:** tick nothing by habit; the levels of detail are made on import. A material is
  two-sided unless backface culling was on in Blender (the kit turns it on).
- **Web:** glTF multiplies the first color layer with the material. A forgotten layer makes a
  model dark; the check counts them.

Official pages: `create.roblox.com/docs/art/modeling/specifications`,
`create.roblox.com/docs/studio/importer`,
`create.roblox.com/docs/avatar/character-bodies/specifications`, and beside it
`rigid-accessories/specifications` and `layered-accessories/specifications`, `docs.godotengine.org`
under "Importing 3D scenes", `docs.unity3d.com/Manual/FBXImporter-Model.html`,
`dev.epicgames.com/documentation/unreal-engine` under "FBX Static Mesh Pipeline" and "Nanite
Virtualized Geometry", `registry.khronos.org/glTF/specs/2.0`.

---

Parts adapted from the notes `Modelling to the Roblox Camera and Player Scale`, "Spending Triangles
Where the Camera Looks" and "Exporting and Validating Models for Roblox" of the fwjelaa vault, ©
2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened,
reworded, checked against the official documentation. Not reviewed or endorsed by fwjelaa.
