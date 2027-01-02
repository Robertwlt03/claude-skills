"""Makes levels of small models, then breaks a level in every way the comparison must notice.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_make_lods.py
Needs:  Blender 5.0 or newer; the other scripts of this folder. Under a minute, no render
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

import bmesh
import bpy

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import make_lods
import modelkit as kit

kit.SESSION.replace = True
FOLDER = tempfile.TemporaryDirectory(prefix="stufen \u00fc ")
HERE = Path(FOLDER.name)
MADE = {}  # good levels by the function that builds the model; each takes seconds
STRIPES = ["AA3322", "3355AA", "DDCC55"]


def post():
    """A round post with three colored rings, a box on top, and one bone that carries all."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material = kit.palette_material("Paint", STRIPES, HERE)
    bpy.data.images["Paint"].pack()
    bm = kit.new_bmesh()
    steps = [step / 48 for step in range(49)]
    kit.tube(bm, [(0, 0, 2 * step) for step in steps], [0.5] * 49, sides=12)
    for face in bm.faces:
        kit.paint(bm, [face], min(2, int(face.calc_center_median().z * 1.5)))
    kit.box(bm, (-0.3, -0.3, 1.9), (0.3, 0.3, 2.3), 2)
    model = kit.finish(bm, "Post", material)
    rig = bpy.data.objects.new("PostRig", bpy.data.armatures.new("PostRig"))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    rig.data.edit_bones.new("Base").tail = (0, 0, 2)
    bpy.ops.object.mode_set(mode="OBJECT")
    model.vertex_groups.new(name="Base").add(range(len(model.data.vertices)), 1.0, "REPLACE")
    model.modifiers.new("Rig", "ARMATURE").object = rig
    model.parent = rig
    return model


def globe():
    """A ball with a picture of its own around it, seam and poles included."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1, calc_uvs=True)
    mesh = bpy.data.meshes.new("Globe")
    bm.loops.layers.uv.verify()
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    material = kit.palette_material("Map", ["336699"], HERE)
    image = bpy.data.images.new("Land", 256, 128)
    image.pack()
    next(node for node in material.node_tree.nodes if node.type == "TEX_IMAGE").image = image
    mesh.materials.append(material)
    model = bpy.data.objects.new("Globe", mesh)
    bpy.context.scene.collection.objects.link(model)
    return model


def wall():
    """Forty bricks with a gap between them, each a simple shell."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = kit.new_bmesh()
    for number in range(40):
        x, z = number % 8, number // 8
        kit.box(bm, (x, 0, z), (x + 0.9, 0.5, z + 0.9), number % 3)
    material = kit.palette_material("Paint", STRIPES, HERE)
    bpy.data.images["Paint"].pack()
    return kit.finish(bm, "Wall", material)


def run(path: Path, *options) -> dict:
    """What make_lods says about a file, as it is written to check-result.json."""
    with redirect_stdout(io.StringIO()):
        code = make_lods.main([str(path), "--report", str(HERE / "report"), "--replace", *options])
    said = json.loads((HERE / "report" / "check-result.json").read_text())
    assert code == {"PASS": 0, "FAIL": 1, "NOT RUN": 2}[said["verdict"]]
    return said


def save(name: str) -> Path:
    path = HERE / f"{name}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
    return path


def edit(name: str, change):
    bm = bmesh.new()
    bm.from_mesh(bpy.data.objects[name].data)
    bm.faces.ensure_lookup_table()
    change(bm)
    bm.to_mesh(bpy.data.objects[name].data)
    bm.free()


def crush(bm):
    for vert in bm.verts:
        vert.co.z *= 0.8


def cut_open(bm):
    """Takes out one band on both sides, so that one can look through."""
    bmesh.ops.delete(bm, geom=[face for face in bm.faces
                               if 0.5 < face.calc_center_median().z < 0.9], context="FACES")


def one_color(bm):
    uv = bm.loops.layers.uv.active
    for corner in (corner for face in bm.faces for corner in face.loops):
        corner[uv].uv.x = corner[uv].uv.x % (1 / 3)


def slide(bm):
    uv = bm.loops.layers.uv.active
    for corner in (corner for face in bm.faces for corner in face.loops):
        corner[uv].uv.y += 0.1


def double(bm):
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)


class Levels(unittest.TestCase):
    def levels(self, build) -> Path:
        if build not in MADE:
            name = build().name
            said = run(save(name), "--engine", "unity", "--out", str(HERE / "out"))
            self.assertEqual(said["verdict"], "PASS", said["failures"])
            MADE[build] = HERE / "out" / f"{name}_LODs.blend"
        return MADE[build]

    def test_advice_for_a_level_with_too_many_triangles(self):
        """A wall of boxes keeps them all: there a smaller share changes nothing."""
        for build, shares, text in ((wall, "0.5", "a smaller share does not help: 480 of them"),
                                    (globe, "0.95", "give a smaller share")):
            said = run(save(build().name), "--engine", "unity", "--out", str(HERE / "many"),
                       "--levels", shares)
            with self.subTest(text=text):
                self.assertIn(text, "\n".join(one["message"] for one in said["failures"]))

    def test_good_levels_keep_shape_color_picture_and_bones(self):
        for build, name in ((globe, "Globe"), (post, "Post")):
            check_model.open_model(self.levels(build))
            parts = [bpy.data.objects[f"{name}_LOD{number}"] for number in range(3)]
            counts = [len(part.data.polygons) for part in parts]
            with self.subTest(name=name):
                self.assertLess(counts[1], counts[0] * 0.6)
                self.assertLess(counts[2], counts[1] * 0.6)
                self.assertNotIn(make_lods.NUMBER, parts[2].data.attributes)
        last = bpy.data.objects["Post_LOD2"]
        self.assertTrue(all(vert.groups for vert in last.data.vertices))
        self.assertEqual(check_model.rig_of(check_model.Part(last, None)).name, "PostRig")

    def test_exported_file_works_too(self):
        said = run(self.levels(post).with_suffix(".glb"), "--judge")
        self.assertEqual(said["verdict"], "PASS", said["failures"])

    def test_each_broken_level_is_found(self):
        faults = [(post, "Post_LOD2", crush, "outline of level 2: front"),
                  (post, "Post_LOD1", cut_open, "looks through a hole"),
                  (post, "Post_LOD1", one_color, "surface of level 1: .*another color"),
                  (post, "Post_LOD2", double, "triangles: level 2 has"),
                  (globe, "Globe_LOD1", slide, "another place of its picture")]
        for build, name, fault, pattern in faults:
            check_model.open_model(self.levels(build))
            edit(name, fault)
            said = run(save("broken"), "--judge")
            with self.subTest(fault=fault.__name__):
                self.assertEqual(said["verdict"], "FAIL")
                self.assertRegex("\n".join(one["message"] for one in said["failures"]), pattern)

    def test_colors_without_their_picture_did_not_run(self):
        post()
        image = bpy.data.images["Paint"]
        image.unpack(method="REMOVE")
        image.source, image.filepath = "FILE", str(HERE / "gone.png")
        said = run(save("bare"), "--engine", "web", "--out", str(HERE / "bare"))
        self.assertEqual(said["verdict"], "NOT RUN")
        self.assertIn("picture missing: Paint", said["notRun"][0])

    def test_unreal_gets_one_file_for_each_level(self):
        post()
        run(save("crate"), "--engine", "unreal", "--out", str(HERE / "unreal"))
        self.assertEqual({file.name for file in (HERE / "unreal").glob("*.fbx")},
                         {"crate_LOD1.fbx", "crate_LOD2.fbx"})
        check_model.open_model(HERE / "unreal" / "crate_LOD1.glb")
        self.assertIn("Post", bpy.data.objects)  # the name that the engine knows already

    def test_unusable_input_did_not_run(self):
        post()
        plain = save("plain")
        bpy.data.objects["Post"].name = "Post_LOD0"
        for path, options in ((plain, ["--judge"]), (save("gap"), ["--judge"]), (plain, []),
                              (plain, ["--engine", "web", "--out", "x", "--levels", "0.2,0.5"])):
            with self.subTest(options=options), redirect_stderr(io.StringIO()), \
                    self.assertRaises(SystemExit) as end:
                run(path, *options)
            self.assertEqual(end.exception.code, 2)

    def test_a_part_hangs_on_its_own_level(self):
        door = post()
        knob = door.copy()
        bpy.context.scene.collection.objects.link(knob)
        knob.parent = door
        make_lods.prepare(door, weld=False)
        knob.data = door.data
        levels = make_lods.make_levels([door, knob], [0.5])
        self.assertEqual(levels[1][1].parent, levels[1][0])

    def test_simple_shells_stay_whole(self):
        model = post()
        small, large = make_lods.split_shells(model.data)
        self.assertEqual(len(small.polygons), 6)  # the box, before it is cut into triangles
        self.assertEqual(len(small.polygons) + len(large.polygons), len(model.data.polygons))
        heights = [vert.co.z for vert in small.vertices]
        self.assertAlmostEqual(max(heights) - min(heights), 0.4, places=5)


outcome = unittest.main(argv=["test_make_lods.py"], exit=False).result
FOLDER.cleanup()
sys.exit(not outcome.wasSuccessful())
