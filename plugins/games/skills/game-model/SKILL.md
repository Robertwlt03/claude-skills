---
name: game-model
description: Makes game-ready 3D models (props, weapons, buildings, voxel and low-poly pieces, creatures, modular kits) with Blender Python scripts. It fixes size and engine limits first, blocks out the silhouette, then builds from coarse to fine with a check before each step, and exports GLB and FBX for Roblox, Unity, Unreal, Godot or the web. Scripts check the mesh, origin, names and weights on the built and the exported file, Roblox's limits for avatars and accessories, whether several models fit together and how a rig bends; they make detail levels and bake normal, shading and color maps. Use it whenever a model for a game is wanted or a mesh must be made fit for an engine, such as "make me a low-poly treasure chest for Roblox", "build this sword from the picture", "do these props match?" or "is this GLB ready for Godot?", even when the user does not name the skill. Not for animating a finished rig, not for laying out levels, and not for 3D printing or photoreal product pictures.
---

# Game model

A model made by code can pass every number and look wrong, or look right and break in the engine.
So work from coarse to fine, measure, and let fresh eyes name the outline.

## Ground rules

- **The build script is the source.** Change the script and build again; never repair the
  exported file by hand. Same script, same model.
- **No step is skipped**; each waits for the check before it.
- **A number is not a look.** Look at the picture, and say who judged it.
- **An accepted finding is named.** Pass it with `--allow` and give the reason in the report.
  Never loosen a limit.
- **The user's files stay.** The scripts stop when a file of the same name exists, and name it.
  Give `--replace` only for files you made in this task; otherwise choose a new name.
- **The license comes before the work.** Record tool, plan, date and license of anything not made
  here before you clean it up.
- **Go easy on the computer.** One Blender process at a time, the preview instead of a render, and
  a question before a long run.
- **Nothing leaves the machine** unless the user asks: no upload, publish, commit or push. Ask
  before you install software (Blender is about 360 MB) or spend money on a generator.

## Steps

`S` is `${CLAUDE_SKILL_DIR}/scripts`. Start each `.py` with
`blender -b --factory-startup --python-exit-code 1 --python <script> -- <options>`, each `.mjs`
with `node`. The checking scripts end with 0 for passed, 1 for findings and 2 when something was
not checked, which is never a result about the model.

1. **Choose the way.** Hard-edged things, kits, voxels and simple creatures: code. Organic or
   realistic things: a library or a generator. Read `references/generated-meshes.md` before you
   name or use one, and for any mesh that comes from outside.
2. **Read the reference.** Write a facts list: parts, colors, symmetry, and each main length as a
   share of the whole. Mark what the picture hides as a guess. Without a picture, take the
   proportions of the real thing.
3. **Fix size and limits.** Engine, size in its units, triangle budget, origin, front, names. Read
   `references/engines-and-sizes.md` now. Take the user's numbers where there are any, and name the
   ones you chose. Pieces that must join: `references/kits.md`, and blank pieces through
   `S/kit-check.mjs` before any detail. Pictures beyond a palette: `references/textures.md`. For a
   Roblox body or something worn, give `check_model.py` its `--profile`.
4. **Block out the silhouette** with the fewest shapes, in the final size. Read
   `references/blender-python.md` before the first line of code and
   `references/shapes-and-styles.md` for the kind of object. Run `S/preview.py` and look at
   `outlines.png`: the object must be readable in black. With a picture from one straight side,
   run `S/compare_outline.py`.
5. **Main forms.** Replace blocks by lofts, tubes, slabs and mirrored parts. Check the outline
   again: it must not have drifted.
6. **Joints.** Parts that touch sink into each other a little; nothing floats, nothing lies in
   the same plane. Run `S/check_model.py` on the `.blend`.
7. **Bevels, detail, color**, in this order, and only what shows at play distance. Each detail
   needs a reason: size, color or material. Detail from a finer model goes into pictures with
   `S/bake.py` (`references/textures.md`).
8. **Origin, front and names**, then for a creature the rig and weights. Read
   `references/creatures.md` before you start one; it is the hardest case. Run `S/bend_test.py` on
   anything with bones and look at `poses.png`.
9. **Collision, export, import again.** Add collision where the engine reads it from the file
   (`references/after-import.md`), and detail levels with `S/make_lods.py` when many copies or far
   views need them (`references/sets-and-levels.md`). Delete old reports. Run the check on the
   `.blend` with `--json`, on every exported file with `--same-as` and that report, then
   `S/model-manifest.mjs write <file.glb> --engine <engine>`. With a second model of the same game,
   run `S/check_set.py` and look at `set.png`.
10. **In the engine**, when it is there: import, read the values back and run
    `S/model-manifest.mjs compare`; the same reference tells how.

Then **have it judged**: give `outlines.png` to a fresh reviewer (a subagent if you have one) and
ask only "what is this?". Do not say what it should be. A wrong answer: back to step 4. Then the
reviewer compares `views.png` with the reference and names the three biggest differences. After
three rounds, show the user where it stands. Without one, look yourself; say so.

Worked examples to start from: `S/build_longsword.py` (hand-held, four parts),
`S/build_cabin.py` (a building of seven modules) and `S/build_creature.py` (rigged animal, driven
by tables). Copy the nearest one and `S/modelkit.py` into the user's project.

Before you answer, check your own result: did every exported file go through the check, did
someone look at the picture, is every chosen number named, and did the values read back in the
engine match the manifest? Say what you could not check, above all the import if no engine ran.

## Report

In the user's language:

```text
<status line: what was made, for which engine, checks passed or not>

Files: <paths>
Size: <x × y × z units>, <n> triangles, origin <where>, front <where>
| Check | .blend | .glb | .fbx | in the engine |
<failed, allowed and skipped ones with the reason; the passed ones as one number>
Looked at by: <reviewer or me>, what was named, what still differs
Chosen by me: <numbers the user did not give>
Not checked: <import into the engine, metal and glow, animation, ...>
```

## Example

❌ "Your sword is ready!" after one script run: a gray stick with a guard that floats 0.02 units
above the grip, the origin in the middle of the blade, 40,000 triangles, and nobody opened a
picture.

✅ (made up) "The longsword for Roblox is ready: 848 triangles, 5.2 studs, origin
in the grip. 18 to 20 of 23 checks passed on each file, the others were skipped (no front given, no
bones, and what a file type cannot tell). Looked at by me only, because I had no second reviewer;
the outline reads as a sword. I chose the length, since you gave none. Not checked: the import into
Studio."
