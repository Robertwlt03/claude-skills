"""Bakes a bump whose shape is known onto a flat plane, then breaks the input in several ways.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_bake.py
Needs:  Blender 5.0 or newer with Cycles; the other scripts of this folder. Two minutes, at
        most four threads, pictures of 64 pixels
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import contextlib
import io
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

import bmesh
import bpy
import numpy as np

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bake
import check_model
import modelkit as kit

FOLDER = tempfile.TemporaryDirectory(prefix="backen \u00fc ")
HERE = Path(FOLDER.name)
SIZE = 64
RED = (0.6, 0.1, 0.05, 1.0)


def plane(height=0.0, uvs=True, flip=False, twice=False, width=0.9):
    """Two units wide. With a height, a pyramid without a tip rises in the middle."""
    bm = bmesh.new()
    square = (-1, -1), (1, -1), (1, 1), (-1, 1)
    rings = [[bm.verts.new((x * side, y * side, z)) for x, y in square]
             for side, z in ([(1, 0), (0.7, 0), (0.3, height)] if height else [(1, 0)])]
    for outer, inner in zip(rings, rings[1:]):
        for start in range(4):
            end = (start + 1) % 4
            bm.faces.new((outer[start], outer[end], inner[end], inner[start]))
    bm.faces.new(rings[-1])
    if flip:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    layer = bm.loops.layers.uv.new("UVMap") if uvs else None
    for corner in (corner for face in bm.faces for corner in face.loops if layer):
        corner[layer].uv = [value / 2 * width + 0.5 for value in corner.vert.co.xy]
    if twice:
        bmesh.ops.duplicate(bm, geom=[*bm.verts, *bm.edges, *bm.faces])
    mesh = bpy.data.meshes.new("Plate")
    bm.to_mesh(mesh)
    bm.free()
    model = bpy.data.objects.new("Plate", mesh)
    bpy.context.scene.collection.objects.link(model)
    return model


def save(name: str, move=0.0, **shape) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    model = plane(**shape)
    for vert in model.data.vertices:
        vert.co.z += move
    material = bpy.data.materials.new("Clay")
    surface = material.node_tree.nodes["Principled BSDF"]
    surface.inputs["Base Color"].default_value = RED
    surface.inputs["Roughness"].default_value = 0.25
    model.data.materials.append(material)
    path = HERE / f"{name}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
    return path


def monkey(name: str, levels=0) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_monkey_add()
    finer = bpy.context.object.modifiers.new("Finer", "SUBSURF")
    finer.levels = finer.render_levels = levels
    path = HERE / f"{name}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
    return path


def run(low: Path, high: Path, *options) -> dict:
    """What bake.py says, as it is written to check-result.json."""
    with contextlib.redirect_stdout(io.StringIO()):
        code = bake.main(["--low", str(low), "--high", str(high), "--out", str(HERE / "out"),
                          "--report", str(HERE / "report"), "--size", str(SIZE), "--reach", "0.5",
                          "--samples", "4", "--name", "Plate", "--replace", *options])
    said = json.loads((HERE / "report" / "check-result.json").read_text())
    assert code == {"PASS": 0, "FAIL": 1, "NOT RUN": 2}[said["verdict"]]
    return said


def picture(name: str) -> np.ndarray:
    image = bpy.data.images.load(str(HERE / "out" / f"Plate_{name}.png"), check_existing=False)
    return bake.values_of(image)


def at(values: np.ndarray, x: float, y: float) -> np.ndarray:
    """The color at a place on the plate."""
    column, row = (int((value / 2 * 0.9 + 0.5) * SIZE) for value in (x, y))
    return values[row, column]


class Bake(unittest.TestCase):
    def setUp(self):
        self.low = save("low")
        self.high = save("high", height=0.2)

    def test_known_bump_gives_known_normals_and_values(self):
        said = run(self.low, self.high, "--maps", "normal,shading,roughness,metal,color")
        self.assertEqual(said["verdict"], "PASS", said["failures"])
        normal = picture("Normal") * 2 - 1
        slope = 0.2 / np.hypot(0.2, 0.4)  # of the pyramid's sides
        for place, wanted in (((0.5, 0), (slope, 0)), ((-0.5, 0), (-slope, 0)),
                              ((0, 0.5), (0, slope)), ((0, -0.5), (0, -slope)),
                              ((0, 0), (0, 0)), ((0.85, 0.85), (0, 0))):
            with self.subTest(place=place):  # red to the right, green up
                np.testing.assert_allclose(at(normal, *place)[:2], wanted, atol=0.03)
        np.testing.assert_allclose(at(picture("Roughness"), 0.5, 0), 0.25, atol=0.01)
        np.testing.assert_allclose(at(picture("Metal"), 0.5, 0), 0, atol=0.01)
        screen = [1.055 * value ** (1 / 2.4) - 0.055 for value in RED[:3]]
        np.testing.assert_allclose(at(picture("Color"), 0.5, 0), screen, atol=0.01)
        self.assertGreater(at(picture("Shading"), 0, 0).min(), 0.9)

    def test_exported_model_uses_the_maps_as_what_they_are(self):
        run(self.low, self.high)
        for ending in ("blend", "glb"):
            check_model.open_model(HERE / "out" / f"Plate.{ending}")
            uses = {use: image.colorspace_settings.is_data for material in bpy.data.materials
                    for use, image in check_model.pictures_by_use(material)}
            with self.subTest(ending=ending):
                self.assertEqual(uses, {"Base Color": False, "Normal": True, "Roughness": True}
                                 | ({"Metallic": True} if ending == "glb" else {}))
        surface = next(iter(bpy.data.materials)).node_tree.nodes["Principled BSDF"]
        self.assertEqual(len(surface.inputs["Metallic"].links), 1)  # one picture holds three maps

    def test_each_fault_is_found(self):
        faults = [((self.low, save("far", height=0.2, move=2)), "reach: 100.0%"),
                  ((self.low, self.low), "normal: it is flat"),
                  ((self.low, save("flipped", height=0.2, flip=True)), "turn them outward"),
                  ((save("small", width=0.3), self.high), "scale them up"),
                  ((save("double", twice=True), self.high), "islands: 100.0%")]
        for files, text in faults:
            said = run(*files, "--maps", "normal,color")
            with self.subTest(text=text):
                self.assertEqual(said["verdict"], "FAIL")
                self.assertIn(text, "\n".join(one["message"] for one in said["failures"]))
                self.assertIn("color: not baked", said["notRun"][0])

    def test_advice_for_rays_that_start_inside_another_part(self):
        """A monkey's ears stand beside its head: 0.3 outside the head lies inside an ear."""
        low, high = monkey("monkey"), monkey("fine", levels=2)
        options = "--maps", "normal", "--unwrap", "--size", "128"
        self.assertEqual(run(low, high, *options, "--reach", "0.076")["verdict"], "PASS")
        said = run(low, high, *options, "--reach", "0.3")
        text = "\n".join(one["message"] for one in said["failures"])
        self.assertIn("normal: ", text)
        self.assertNotIn("larger", text)
        better = re.search(r"give a smaller --reach: ([\d.]+)", text)
        self.assertEqual(run(low, high, *options, "--reach", better[1])["verdict"], "PASS")

    def test_advice_for_detail_that_stands_out_further(self):
        said = run(self.low, self.high, "--maps", "normal", "--reach", "0.05")
        better = re.search(r"give a larger --reach: ([\d.]+)", said["failures"][0]["message"])
        said = run(self.low, self.high, "--maps", "normal", "--reach", better[1])
        self.assertEqual(said["verdict"], "PASS", said["failures"])

    def test_advice_where_no_reach_helps(self):
        """Detail 0.4 high needs more than 0.4, but from 0.3 on a shelf is in the way."""
        shelf = [((-1, -1, -0.1), (1, 0, 0.4)), ((-1, 0, -0.1), (1, 1, 0)),
                 ((-1, 0, 0.3), (1, 1, 0.5))]
        above = [((-1, -1, 2), (1, 1, 3))]
        for boxes, reach, text in ((shelf, "0.35", "no single --reach .* fits"),
                                   (above, "0.5", "no --reach .* helps; check that both")):
            high = HERE / "boxes.blend"
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bm = kit.new_bmesh()
            for low, top in boxes:
                kit.box(bm, low, top)
            kit.finish(bm, "Boxes", kit.palette_material("Paint", ["AA3322"], HERE))
            bpy.data.images["Paint"].pack()
            bpy.ops.wm.save_as_mainfile(filepath=str(high))
            said = run(self.low, high, "--maps", "normal", "--reach", reach)
            with self.subTest(text=text):
                self.assertRegex("\n".join(one["message"] for one in said["failures"]), text)

    def test_palette_strip_does_not_squeeze_the_islands(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bm = kit.new_bmesh()
        kit.ball(bm, (0, 0, 0), (1, 1, 1), sides=16, bands=12)
        material = kit.palette_material("Paint", ["AA3322"] * 12, HERE)
        bpy.data.images["Paint"].pack()
        kit.finish(bm, "Ball", material).select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(HERE / "ball.glb"))
        said = run(HERE / "ball.glb", HERE / "ball.glb", "--maps", "shading,color", "--unwrap")
        self.assertEqual(said["verdict"], "PASS", said["failures"])

    def test_data_marked_as_color_and_black_maps_are_found(self):
        pictures = {name: bpy.data.images.new(name, 4, 4, is_data=is_data)
                    for name, is_data in (("normal", False), ("roughness", True), ("color", True))}
        self.assertEqual([fault.split(":")[0] for fault in bake.space_faults(pictures)],
                         ["normal", "color"])
        self.assertEqual(bake.picture_faults(pictures, np.ones((4, 4), dtype=bool)),
                         ["color is black"])

    def test_unwrap_gives_islands_with_hard_edges_only_at_their_ends(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        for x in (0, 3):
            bm = kit.new_bmesh()
            kit.box(bm, (x, 0, 0), (x + 1, 1, 1))
            mesh = bpy.data.meshes.new(f"Box{x}")
            bm.to_mesh(mesh)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(f"Box{x}", mesh))
        low = HERE / "boxes.blend"
        bpy.ops.wm.save_as_mainfile(filepath=str(low))
        said = run(low, low, "--maps", "shading,color", "--unwrap")
        self.assertEqual(said["verdict"], "PASS", said["failures"])
        check_model.open_model(HERE / "out" / "Plate.blend")
        mesh = bpy.data.objects["Box3"].data
        self.assertEqual(sum(edge.use_edge_sharp for edge in mesh.edges), 12)

    def test_unusable_input_did_not_run(self):
        bare = save("bare", uvs=False)
        for files in ((bare, self.high), (self.low, HERE / "gone.blend")):
            with self.subTest(files=files), self.assertRaises(SystemExit) as end:
                run(*files)
            self.assertEqual(end.exception.code, 2)


outcome = unittest.main(argv=["test_bake.py"], exit=False).result
FOLDER.cleanup()
sys.exit(not outcome.wasSuccessful())
