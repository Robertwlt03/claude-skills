<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

The texts are reworded. The kit, the cabin and the creature are adapted from published scripts, and
the sword follows published notes, as named below. The check, the preview, the outline comparison
and the turntable were written for this skill; several of their checks and limits come from the same
notes. Claude does not load this file; it records where the ideas come from, for anyone who wants to
read further. All sources were read in December 2026, those marked 2027 on January 1, 2027.

Parts adapted from the notes "Low-Poly Creature From a Flat Reference Sheet", "Blender 5 Python
Gotchas for Headless Builds", `Stylised Log Cabin Worked Example`,
`Stylised Weapons From a Concept`, "Mesh Gates for Generated Models - Symmetry, Seating and Caps",
"Modeling Weapons and Props", "Exporting and Validating Models for Roblox",
`Curve-Based Modelling in Blender for Roblox`, "Procedural Creatures - Fused Shells, Quad Cages and
Faceting", "Modular Environment Kits", "Retopology and Decimation", "AI 3D Model Generation Outside
Roblox", "Roblox Generative AI - Cube Mesh and Texture Generation", "Evaluating AI Tools - A
Practical Rubric", "Meshing Voxels for Roblox - Greedy Meshing and Export", "The Gradient Palette
Texture Workflow", `Clean Stylised Shading - Weighted and Custom Normals`,
`Modelling to the Roblox Camera and Player Scale`, "Spending Triangles Where the Camera Looks" and
"Shape Language and Silhouette Testing" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS),
https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened,
reworded, checked against the official documentation; the scripts restructured as told below. Not
reviewed or endorsed by fwjelaa.

Scripts adapted from the same vault, under the same license and terms:

- `build_wolf_v3.py` became `build_creature.py` and the base of `modelkit.py`. Kept: rings and
  lofts, fusing and reducing with their settings, facets, colors by region, the palette picture, the
  order of the bones, weights by reach. Changed: functions driven by one table, a hound instead of
  the wolf, cut color borders, one half mirrored; no walk cycle and no renders.
- `build_log_cabin.py` became `build_cabin.py`. Kept: crossed log courses half a course apart,
  their variation in radius and the seed, the function for the underside of the roof, the outline of
  the roof. Changed: sizes and colors, logs cut along the slope, shingles instead of snow, another
  door, windows and chimney, seven modules on the kit; no porch, smoke or scene.

The scripts for sets, bending, levels, baking and Roblox's avatar limits (January 2, 2027) are
written for this skill, without a model to copy from.

| Source | License | What this skill draws on |
|---|---|---|
| The fwjelaa vault, notes and scripts named above | CC BY 4.0 | The order from silhouette to detail, checks between the steps, fused shells and weights by reach for creatures, half a course of offset for logs, one function for the underside of a roof, one frame for weapons, visible size from camera distance, the palette picture, when to reduce a generated mesh and when to rebuild it |
| [Roblox Creator Documentation](https://create.roblox.com/docs): general mesh specifications, texture specifications, the 3D importer | CC BY 4.0 (text), MIT (code) | The limits for Roblox in the check, picture sizes, export settings, what the importer does with names and units |
| [Godot documentation](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_3d_scenes/index.html): formats, export considerations, name suffixes | CC BY 3.0 | The front of a model, GLB as the format, cutting faces before export, the endings that act as orders |
| [Unity manual](https://docs.unity3d.com/Manual/FBXImporter-Model.html), model import settings | Unity's terms, facts only | Units, Convert Units, Bake Axis Conversion |
| [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html), Khronos Group | Khronos specification license, facts only | Meters, axes, the front of an asset, color layers |
| [Blender Python API](https://docs.blender.org/api/current/) | Documentation CC BY-SA 4.0, facts only | Every call used, tried in Blender 5.3.1 |
| Licenses of [Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1), [Roblox Cube](https://github.com/Roblox/cube), [TRELLIS.2](https://github.com/microsoft/TRELLIS.2), [nvdiffrast](https://github.com/NVlabs/nvdiffrast), [SAM 3D Objects](https://github.com/facebookresearch/sam-3d-objects), and the license pages of Meshy, Stability AI, Poly Haven, ambientCG, Kenney and Quaternius | Facts only | What may be used where |
| [FBX Static Mesh Pipeline](https://dev.epicgames.com/documentation/unreal-engine/fbx-static-mesh-pipeline-in-unreal-engine) and [Nanite](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine), Unreal 5.9; Python pages of `StaticMesh` and `StaticMeshEditorSubsystem`, 5.8 (2027) | Epic's terms, facts only | Collision names, one mesh with collision per file, triangulation, what Nanite takes, the reader for Unreal |
| [UCX collision and LODs in 5.5](https://forums.unrealengine.com/t/ucx-collisions-not-importing-with-lods-in-unreal-engine-5-5/2382620), forum, March and April 2025 (2027) | One report, facts only | The LOD group that must not share a mesh's name |
| [Extra root bone at scale 100](https://forums.unrealengine.com/t/blender-to-ue-5-8-extra-root-bone-at-scale-100-is-renaming-the-armature-enough/2886290), forum, December 2026 | One tester, facts only | Rigs in meters in Unreal 5.8.4 |
| [Unity: importing LOD meshes](https://docs.unity3d.com/6/Documentation/Manual/importing-lod-meshes.html), 6.0, and the Model tab, 6.7 (2027) | Unity's terms, facts only | `_LOD0` names, Generate Mesh LODs |
| [Godot: node type customization](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_3d_scenes/node_type_customization.html), 4.8 (2027) | CC BY 3.0 | What each collision ending makes |
| [Android: geometry](https://developer.android.com/games/optimize/geometry), with Arm (2027) | Facts only | 65,535 vertices per mesh, half the triangles per level, no levels for simple things |
| [Polycount wiki: edge padding](http://wiki.polycount.com/wiki/Edge_padding) (2027), polygon count, texture baking; [hard edges and UVs](https://forums.polycount.com/discussion/107196/making-sense-of-hard-edges-uvs-normal-maps-and-vertex-counts), 2012 | Facts only | Padding, doubled points, hard edges on seams |
| [3D Artist's Handbook](https://sidney-eliot.github.io/3d-artists-handbook/texturing/uv-mapping), Sidney Eliot | No license: facts only | Half of the usual padding as the lower bound |
| [Marmoset: baking](https://marmoset.co/posts/toolbag-baking-tutorial/), Joe Wilson | Facts only | Triangles before the bake, the X in the light |
| [Frozenbyte wiki: 3D asset workflow](https://wiki.frozenbyte.com/index.php/3D_Asset_Workflow:_Completed_asset_checklist) | No license: ideas in own words | Choice of picture by reuse, a small bake first |
| [Skyrim's modular approach](https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design), Joel Burgess, 2013 (2027) | Facts only | Footprint, blank pieces, rings, filler pieces; seven kits, ten people, over 400 interiors |
| [Modular level kit geometry](https://ianlondon.github.io/posts/modular-level-kit-geometry), Ian London, August 14, 2025 (2027) | Facts only | The cell of 3 m, walls of 0.125 m, origin at the center of the footprint, door holes |
| [Breachers, Unity blog](https://unity.com/blog/games/rapid-design-iteration-in-breachers-using-assetpostprocessor-and-blender), April 18, 2023 | Facts only | Properties instead of names, one closed mesh for baked light |
| [Blender 5.0](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.0/python_api.md) and [5.2](https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/5.2/python_api.md) Python notes | License not checked, facts only | Changed names and calls |
| [3DCodeBench](https://arxiv.org/html/2606.01057v1), June 2026 | Facts only | Old calls as the main first failure, loose parts as the one that stays |
| [Roblox texture specifications](https://create.roblox.com/docs/art/modeling/texture-specifications) (2027) | CC BY 4.0 (text) | Normal maps in OpenGL form |
| Roblox: [character bodies](https://create.roblox.com/docs/avatar/character-bodies/specifications) and [rigid accessories](https://create.roblox.com/docs/avatar/rigid-accessories/specifications), both changed December 8, 2026; [layered accessories](https://create.roblox.com/docs/avatar/layered-accessories/specifications), October 13, 2026 (read January 2, 2027) | CC BY 4.0 (text) | Every limit in `roblox_worn.py`: parts, triangles, sizes, cages, attachments, bones |
| [Unreal: FBX static mesh LODs](https://dev.epicgames.com/documentation/unreal-engine/importing-static-mesh-lods-using-fbx-in-unreal-engine), 5.9, and the Python page of `StaticMeshEditorSubsystem`, 5.8 (read January 2, 2027) | Epic's terms, facts only | One file for each level, `import_lod` |
| sRGB and CIELAB as the CIE and IEC 61966-2-1 define them | Formulas | Distance between two colors as eyes see it |
| Porcelain Line, project files and work log of a Roblox horror game by FWJ Studios, published as a free package; read as research notes, 2 January 2027 | None stated, ideas only, nothing copied | One project's experience behind "Automatic steps": an automatic rig that swapped color pictures, a floor turned black by its material, finger bones called missing that were there, copies that did not take the pose. Not repeated by this skill |

Judgment of this skill, no source: density within a quarter, a tenth of the surface as the limit for
stretching, one percent for sizes, a thousandth of the grid for kits, the formula for pixels per
unit at the nearest distance.

Also judgment, set on the examples of this skill: 2.5 times the detail, a color distance of 12 and
half of the surface for a set; the angles, 3.5 edges of stretch, 60 percent of lost flesh and 4
percent of crossing skin for bending; outline, holes and colors of the levels; empty pixels, a
fifth of the picture in use and islands at 66 degrees for baking.

## Deliberate differences

- One script with 23 checks and one table of limits per engine, instead of a check inside each
  model's script. It runs on the built model and again on each exported file, and it compares the
  two.
- Every check has at least one model that must fail and one that must pass.
- What the engine gets is read from the exported file by plain Node, without Blender. So it can be
  repeated on any computer and in a pipeline, and its tests need no Blender either.
- Whether a part lies inside another is decided by three rays, not by the nearest face, and a part
  that follows no bone no longer hides bad weights of the others.
- A check without the option it needs is listed as skipped, so nobody reads it as passed.
- The preview is drawn by a small script on the processor. It needs no graphics card, takes a few
  seconds and gives a black outline for a reviewer who is not told what it should be.
- The creature is cut along its color borders before painting, which removes the ragged edges
  that painting whole faces leaves.
- Paid model packs that the notes describe were not opened. What the notes tell about method is
  part of the credit above.
- Generators are described by what their license allows, without prices, because prices change
  faster than this file.

<p align="center">
  <img src="../../../../assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="../../../../README.md">Overview</a> ·
  <a href="../../../../CONTRIBUTING.md">Contributing</a> ·
  <a href="../../../../SECURITY.md">Security</a> ·
  <a href="../../../../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../../../../CHANGELOG.md">Changelog</a> ·
  <a href="../../../../LICENSE">License</a>
</sub></p>
