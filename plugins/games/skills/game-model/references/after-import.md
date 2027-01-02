# After the import

Contents: the manifest · collision and detail levels · comparing with the engine · automatic
steps · one reader per engine. Official pages were read on 2027-01-01. The four readers are from
the documentation, not yet run in an engine, on Windows or elsewhere.

## The manifest

`node S/model-manifest.mjs write Crate.glb --engine unreal --collision 1` reads the exported file
without Blender and writes `Crate.manifest.json`: unit, up axis, size, lowest corner, triangles,
vertices, materials, UV sets, parts with their properties, collision, detail levels, bones, clips
with seconds and frame rate. It also checks them.

It reads GLB and glTF only. When the engine gets the FBX, write the manifest from the GLB of the
same build; `check_model.py --same-as` has shown that both agree.

**Vertices, not triangles, are what the engine pays for.** Every hard edge, UV seam and material
border doubles points: a flat cube has 24, not 8, and a fully flat model up to three per triangle.
Give a budget with `--vertices`. For phones one mesh stays below 65,535 (Android's guide).

## Collision and detail levels

| Engine | Collision | Detail levels |
|---|---|---|
| Roblox | `CollisionFidelity` on the part, no names | made by Roblox |
| Unity | no name for it on the model import page; add box or capsule colliders in the prefab | `Crate_LOD0`, `Crate_LOD1` under one parent, or "Generate Mesh LODs" (6.7) |
| Unreal | `UCX_Crate_01`, one closed convex shape each; `UBX_`, `UCP_`, `USP_` for box, capsule, sphere | Nanite, a LOD group, or levels in the file |
| Godot | `Crate01-convcolonly` beside the mesh, or `-convcol` on the mesh itself | made on import |
| Web | none in the file; the physics library takes simple shapes | `Crate_LOD0`, `Crate_LOD1`; your own code switches them |

- `kit.hull(model, "unreal")` makes such a part. Call it after the origin is set, hand it to
  `kit.export` with the model, and name that file for its engine (`Crate_Unreal`): the names of
  two engines do not fit into one file.
- A hollow or L-shaped thing needs several hulls. Give `hull` the points of one piece at a time.
  Leave a small gap between hulls in Unreal; Epic says crossing ones work worse.
- **Unreal takes custom collision only for the first mesh in a file.** One model, one file.
- Godot's `-colonly` keeps every triangle: fine for ground, slow for props. `-convcolonly` may
  cut one part into several shapes.
- With detail levels and `UCX_` in one Unreal file, hulls came in as visible meshes from 5.5 on,
  when the LOD group had the same name as a mesh inside it (one forum report, 2025).
- How to make levels and what each engine wants: `sets-and-levels.md`. Half the triangles per level
  is Android's advice.

## Comparing with the engine

1. Delete the old `engine.json`, then import the file.
2. Run the reader below for your engine. It writes `engine.json`.
3. `node S/model-manifest.mjs compare Crate.manifest.json engine.json`

| Field | Meaning |
|---|---|
| `engine`, `engineVersion` | text |
| `unit`, `up` | `m`, `cm` or `stud`; `Y` or `Z` |
| `size`, `bottom` | the whole box, and its lowest point seen from the origin, in the engine's unit |
| `scale` | of the root, should be 1, 1, 1 |
| `triangles`, `materials`, `collision`, `bones` | counts of the finest level |
| `detailLevels` | count with the finest; this and `collision` are compared when the file holds some |
| `clips` | list of `name` and `seconds` |

A field the reader cannot give stays out. The comparison then ends with NOT RUN and names it; never
fill it with the number you expect.

| Finding | Usual cause |
|---|---|
| 100 or 0.01 times as large | unit setting of the FBX; export again, do not scale in the engine |
| turned by a quarter | axis conversion, or a front that is not -Y |
| origin moved | parts moved in the engine, or the importer centered it |
| fewer triangles | faces without area dropped; in Unreal the fallback mesh was counted |
| more bones | an extra root from Blender's armature object in Unreal |
| collision 0 | name differs from the mesh, hull not convex, or several meshes in the file |

Before the first model of a project, import a box of exactly 1 × 2 × 3 meters with a knob on its
front. It settles unit, upright axis and front at once.

## Automatic steps

Automatic rigging, conversion and "optimize" buttons change more than they say. In one project an
automatic rig swapped the color pictures and left the figure pale.

- **One picture before and one after**, same camera, same light. Compare color, outline, face and
  hands. Count materials, pictures and bones on both sides.
- **See every material once in bright, plain light.** In a dark scene a surface that is black by
  mistake looks right until something stands on it.
- **Look at the object before you say what it lacks.** "It has no finger bones" is a statement about
  a list you have read, not about the picture.
- Copies that take a pose from another figure: match joints by name, never by their order.

## Readers

**Godot.** `godot --headless --path . --import`, then
`godot --headless --path . --script res://tools/model_report.gd -- res://models/Crate.glb`. Exit
code 0 proves nothing there: look for `engine.json` and for `ERROR` in the output.

```gdscript
extends SceneTree

var box := AABB()
var is_empty := true
var report := {"engine": "godot", "unit": "m", "up": "Y", "triangles": 0, "collision": 0,
	"bones": 0, "clips": []}
var materials := {}

func _initialize() -> void:
	var packed: PackedScene = load(OS.get_cmdline_user_args()[0])
	var scene := packed.instantiate()
	read(scene, Transform3D.IDENTITY)
	var top := scene as Node3D
	report.scale = [top.scale.x, top.scale.y, top.scale.z]
	report.size = [box.size.x, box.size.y, box.size.z]
	report.bottom = box.position.y
	report.materials = materials.size()
	report.engineVersion = Engine.get_version_info().string
	FileAccess.open("res://engine.json", FileAccess.WRITE).store_string(JSON.stringify(report))
	scene.free()
	quit()

func read(node: Node, above: Transform3D) -> void:
	var place := above
	if node is Node3D:
		place = above * (node as Node3D).transform
	if node is MeshInstance3D:
		var mesh: ArrayMesh = node.mesh
		var own := place * mesh.get_aabb()
		box = own if is_empty else box.merge(own)
		is_empty = false
		for surface in mesh.get_surface_count():
			report.triangles += mesh.surface_get_array_index_len(surface) / 3
			materials[node.get_active_material(surface)] = true
	elif node is StaticBody3D:
		report.collision += 1
	elif node is Skeleton3D:
		report.bones += node.get_bone_count()
	elif node is AnimationPlayer:
		for clip in node.get_animation_list():
			report.clips.append({"name": clip, "seconds": node.get_animation(clip).length})
	for child in node.get_children():
		read(child, place)
```

**Unreal**, static meshes, Python (names from the 5.8 pages). Set `PATH` and `OUT`, then run it in
the editor. With Nanite on, the usual triangle count is that of the simplified fallback.

```python
import json
import unreal

PATH, OUT = "/Game/Models/Crate", "C:/Game/engine.json"
mesh = unreal.load_asset(PATH)
tools = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
box = mesh.get_bounding_box()
is_nanite = tools.get_nanite_settings(mesh).get_editor_property("enabled")
shapes = [tools.get_convex_collision_count(mesh), tools.get_simple_collision_count(mesh)]
if min(shapes) < 0:
    raise RuntimeError("collision could not be read, see the log")
report = {
    "engine": "unreal", "engineVersion": unreal.SystemLibrary.get_engine_version(),
    "unit": "cm", "up": "Z", "scale": [1, 1, 1],  # an asset has none; look at the actor
    "size": [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z],
    "bottom": box.min.z,
    "triangles": mesh.get_num_nanite_triangles() if is_nanite else mesh.get_num_triangles(0),
    "materials": tools.get_number_materials(mesh), "collision": sum(shapes),
    "detailLevels": tools.get_lod_count(mesh),
}
with open(OUT, "w", encoding="utf-8") as file:
    json.dump(report, file, indent=2)
```

**Unity**, in an `Editor` folder; start it with `-executeMethod ModelReport.Write` or from a menu.

```csharp
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

public static class ModelReport
{
    [System.Serializable] class Clip { public string name; public float seconds; }
    [System.Serializable] class Report
    {
        public string engine = "unity", engineVersion = Application.unityVersion;
        public string unit = "m", up = "Y";
        public float[] size, scale;
        public float bottom;
        public int triangles, materials, collision, bones, detailLevels;
        public List<Clip> clips;
    }

    const string ModelPath = "Assets/Models/Crate.fbx";

    public static void Write()
    {
        var model = AssetDatabase.LoadAssetAtPath<GameObject>(ModelPath);
        var levels = model.GetComponentInChildren<LODGroup>();
        var seen = levels ? levels.GetLODs()[0].renderers
            : model.GetComponentsInChildren<Renderer>();
        var box = new Bounds();
        var corners = new List<Vector3>();
        var triangles = 0L;
        foreach (var renderer in seen)
        {
            var skin = renderer as SkinnedMeshRenderer;
            var mesh = skin ? skin.sharedMesh : renderer.GetComponent<MeshFilter>().sharedMesh;
            for (var i = 0; i < mesh.subMeshCount; i++) triangles += mesh.GetIndexCount(i) / 3;
            for (var i = 0; i < 8; i++)
            {
                var side = new Vector3(i & 1, (i >> 1) & 1, (i >> 2) & 1) * 2 - Vector3.one;
                corners.Add(renderer.transform.localToWorldMatrix.MultiplyPoint3x4(
                    mesh.bounds.center + Vector3.Scale(mesh.bounds.extents, side)));
            }
        }
        box.SetMinMax(corners.Aggregate(Vector3.Min), corners.Aggregate(Vector3.Max));
        var scale = model.transform.localScale;
        var report = new Report
        {
            size = new[] { box.size.x, box.size.y, box.size.z }, bottom = box.min.y,
            scale = new[] { scale.x, scale.y, scale.z }, triangles = (int)triangles,
            materials = seen.SelectMany(r => r.sharedMaterials).Distinct().Count(),
            collision = model.GetComponentsInChildren<Collider>().Length,
            bones = model.GetComponentsInChildren<SkinnedMeshRenderer>()
                .SelectMany(s => s.bones).Distinct().Count(),
            detailLevels = levels ? levels.lodCount : 1,
            clips = AssetDatabase.LoadAllAssetsAtPath(ModelPath).OfType<AnimationClip>()
                .Where(c => !c.name.StartsWith("__preview__"))
                .Select(c => new Clip { name = c.name, seconds = c.length }).ToList(),
        };
        File.WriteAllText("engine.json", JsonUtility.ToJson(report, true));
    }
}
```

**Roblox**, command bar in Studio, with the imported part selected. Copy the line from the output
into `engine.json`. A part does not tell its triangles or materials, so those stay "not run".

```lua
local part = game:GetService("Selection"):Get()[1]
local bottom = part.PivotOffset:PointToObjectSpace(Vector3.new(0, -part.Size.Y / 2, 0)).Y
print(game:GetService("HttpService"):JSONEncode({
	engine = "roblox", engineVersion = version(), unit = "stud", up = "Y",
	size = { part.Size.X, part.Size.Y, part.Size.Z }, bottom = bottom,
	scale = { part.Size.X / part.MeshSize.X, part.Size.Y / part.MeshSize.Y,
		part.Size.Z / part.MeshSize.Z },
}))
```
