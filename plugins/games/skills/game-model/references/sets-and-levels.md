# Sets and detail levels

Contents: a set that belongs together · the list · what the sheet shows · detail levels · judging
levels · into the engine. Every limit here is a judgment of this skill, set on its own examples.

## A set that belongs together

One game, one look. Two good models can still clash: a mug as wide as a stool, a chest with four
times the triangles of the table under it, a green that no other model has. So look at all
of them at one scale, from the second blocked-out model on.

## The list

Write `set.json` beside the models and run `S/check_set.py` with it.

```json
{
  "unit": "m",
  "models": {
    "Crate": { "file": "Crate.glb", "size": 1.0 },
    "Table": { "file": "Table.glb", "size": [1.6, 0.9, 0.8] },
    "Hound": { "file": "Hound.blend", "size": 1.4, "group": "creatures" }
  },
  "palette": ["8A5A33", "6E7378", "3F6B3A"],
  "allow": ["palette:Hound"]
}
```

| Field | Meaning |
|---|---|
| `unit` | `m` or `stud`; decides how tall the person on the sheet is (1.8 or 5). `person` gives another height |
| `size` | of the real thing: one number for the largest side, or X, Y, Z. Look it up; do not read it off the model |
| `group` | only equals are compared for detail: creatures need more triangles than walls |
| `palette` | the colors of the game. Without it, models are compared with each other |
| `allow` | `check:Name` for a finding you accept; it stays in the report as a note |

| Check | A model fails when |
|---|---|
| size | a side is more than 5 % off |
| detail | its triangles for each unit of width are more than 2.5 times the middle of the others |
| palette | a color on 2 % or more of it is not in the palette; without one, when less than half of its surface has a color that another model has too |

Without real sizes, or with every model alone in its group, the verdict is NOT RUN. A model that is
much plainer than the others is only a note: a flat wall needs no triangles.

## What the sheet shows

`set.png` has a person first, then the models from low to high, colors above and outlines below.
Look for what numbers miss:

- Can each outline be named, and can two be mixed up?
- Do edges have the same softness, and thin parts the same thickness?
- Is one model so loud that the eye never leaves it? That belongs to the hero, not to a barrel.
- Does a door fit the person, and a handle the hand?

## Detail levels

Roblox and Godot make levels themselves. Unity and Unreal can, or take yours; on the web you
switch them yourself. Make none for things of a few hundred triangles.

**The build script makes the best levels**: fewer sides and rings, no small parts. Name them
`Crate_LOD0`, `Crate_LOD1` and run `S/make_lods.py <file> --judge`.

**Without the script**, `S/make_lods.py Crate.glb --engine unity --out levels` reduces the model. It
keeps simple shells such as boxes whole, holds on to the borders between colors, gives each face
its own swatch back, and keeps the bone weights. It works well for one grown skin such as a
creature. It works badly for things made of many small closed pieces: in the log cabin of this
skill, a quarter of the triangles left gaps between the logs. Then the check fails, and the answer
is the build script, not a looser limit.

`--levels 0.5,0.25` gives the shares of the full model. Simple shells may keep the result above it.

## Judging levels

| Check | A level fails when |
|---|---|
| triangles | it has more than 80 % of the level before |
| outline | more than 0.5 % of it lies further off than 1.5 % of the picture, from any of eight sides, or one can look through a hole |
| surface | more than 5 % of what one sees has another color, or, for an unwrapped model, slid on its picture |

Look at `levels.png`, one row for each level: eyes, windows, letters and thin bars go first. It
shows every level at the same size, though a player sees the later ones small, so small flaws there
are fine.

Fewer rings at a joint fold harder, so bend each level again: `S/bend_test.py` tests only the
finest one in a file, and `--engine unreal` gives one file for each.

## Into the engine

From the documentation, not yet run in an engine.

- **Unity:** one file with all levels under one parent. The names `_LOD0`, `_LOD1` make the LOD
  Group on import. Set the distances there.
- **Unreal:** Blender's FBX export cannot write a LOD group, so each level is a file of its own,
  with the name of the mesh that is there already. Import the full model, then add the levels in
  the Static Mesh Editor, or in Python with
  `StaticMeshEditorSubsystem.import_lod(mesh, 1, "C:/Crate_LOD1.fbx")`, which gives −1 on failure.
- **Web:** one GLB; your code finds the names and switches, for example with the `LOD` object of
  three.js.
- `S/model-manifest.mjs` counts the levels and checks their sizes; `compare` then tells whether the
  engine has all of them.
