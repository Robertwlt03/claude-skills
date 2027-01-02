"""Breaks a good model once for every check in check_model.py and expects the check to notice.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_check_model.py
Needs:  Blender 5.0 or newer; check_model.py and modelkit.py beside it
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import json
import math
import random
import sys
import tempfile
import time
import unittest
from itertools import combinations
from pathlib import Path
from unittest import mock

import bmesh
import bpy
from mathutils import Vector

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit

FOLDER = tempfile.TemporaryDirectory()
kit.SESSION.replace = True  # the tests write their palette again and again
OPTIONS = ["--size", "2,2.1,1", "--triangles", "200", "--origin", "bottom", "--symmetric", "X",
           "--front", "Latch"]


def good_model(folder=Path(FOLDER.name)):
    """A chest with a latch on its front, on a rig of two bones. Passes every check."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material = kit.palette_material("Palette", ["AA7744", "DDBB55"], folder)
    parts = []
    for name, low, high in (("Chest", (-1, -1, 0), (1, 1, 1)),
                            ("Latch", (-0.2, -1.1, 0.4), (0.2, -0.95, 0.7))):
        bm = kit.new_bmesh()
        kit.box(bm, low, high)
        parts.append(kit.finish(bm, name, material))
    rig = two_bone_rig()
    for part in parts:
        part.vertex_groups.new(name="Lid").add(range(8), 1.0, "REPLACE")
        part.vertex_groups.new(name="Root")
        part.modifiers.new("Rig", "ARMATURE").object = rig
        part.parent = rig
    return [*parts, rig]


def two_bone_rig():
    rig = bpy.data.objects.new("Rig", bpy.data.armatures.new("Rig"))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, low, high in (("Root", 0, 0.2), ("Lid", 0.5, 1)):
        bone = rig.data.edit_bones.new(name)
        bone.head, bone.tail = (0, 0, low), (0, 0, high)
    rig.data.edit_bones["Lid"].parent = rig.data.edit_bones["Root"]
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def results_of(*options, file="scene.blend", engine="roblox") -> dict:
    options = check_model.parse([file, "--engine", engine, *(options or OPTIONS)])
    return check_model.run_checks(check_model.read_context(options))


def part(name: str):
    return bpy.data.objects[name]


def edit(name: str, change):
    """Runs a change on the bmesh of a part and writes it back."""
    bm = bmesh.new()
    bm.from_mesh(part(name).data)
    bm.faces.ensure_lookup_table()
    bm.verts.ensure_lookup_table()
    change(bm)
    bm.to_mesh(part(name).data)
    bm.free()


def add_part(name: str, build):
    bm = kit.new_bmesh()
    build(bm)
    kit.finish(bm, name, bpy.data.materials["Palette"])


# One way or more to break the model for every check


def add_dense_ball(bm):
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=0.5)


def add_loose_edge(bm):
    bm.edges.new((bm.verts.new((0, 0, 0.5)), bm.verts.new((0, 0, 0.6))))


def add_inner_wall(bm):
    x_side = [vert for vert in bm.verts if vert.co.x < 0]
    y_side = [vert for vert in bm.verts if vert.co.x > 0]
    low = [next(vert for vert in side if vert.co.y < 0 and vert.co.z == 0)
           for side in (x_side, y_side)]
    high = [next(vert for vert in side if vert.co.y > 0 and vert.co.z == 1)
            for side in (y_side, x_side)]
    bm.faces.new([*low, *high])


def collapse_a_corner(bm):
    edge = bm.faces[0].edges[0]
    _, new = bmesh.utils.edge_split(edge, edge.verts[0], 0.5)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    new.co = new.link_edges[0].other_vert(new).co


def split_a_corner(bm):
    _, new = bmesh.utils.edge_split(bm.faces[0].edges[0], bm.faces[0].edges[0].verts[0], 0.5)


def push_through(bm):
    corner = max(bm.verts, key=lambda vert: vert.co.length)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    corner.co = -3 * corner.co


def same_plane_box(bm):
    kit.box(bm, (0.5, -1.0, 0.2), (0.9, 0.0, 0.6))


def jaw_with_a_loose_tooth():
    """A hook whose sharp tip points at a small box in the air. Each corner of the box lies behind
    one of the two faces that meet in the tip, which is no proof that it lies inside."""
    outline = [(-3, 0), (3, 0), (3, 4), (0.5, 3.9), (2.6, 3.4), (2.6, 0.4), (-2.6, 0.4),
               (-2.6, 5), (-3, 5)]
    add_part("Jaw", lambda bm: kit.slab(bm, outline, 1, kit.turn("X", 90)))
    add_part("Tooth", lambda bm: kit.box(bm, (-0.9, -0.1, 3.5), (-0.5, 0.1, 4.3)))


def second_material():
    part("Chest").data.materials.append(bpy.data.materials.new("Second"))
    part("Chest").data.polygons[0].material_index = 1


def lose_the_picture():
    image = bpy.data.images["Palette"]
    image.source, image.filepath = "FILE", str(Path(FOLDER.name) / "gone.png")
    image.reload()


def swap_in_picture(width: int):
    nodes = bpy.data.materials["Palette"].node_tree.nodes
    next(node for node in nodes if node.type == "TEX_IMAGE").image = (
        bpy.data.images.new("Wide", width, 1) if width else None)


def picture_for(use: str, space: str):
    """Feeds one input of the surface from a picture, through a node where the use needs one."""
    tree = bpy.data.materials["Palette"].node_tree
    picture = tree.nodes.new("ShaderNodeTexImage")
    picture.image = bpy.data.images.new("Map", 4, 4)
    picture.image.colorspace_settings.name = space
    source, surface = picture.outputs["Color"], tree.nodes["Principled BSDF"]
    if use == "Normal":
        between = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(source, between.inputs["Color"])
        source = between.outputs["Normal"]
    tree.links.new(source, surface.inputs[use])


def move_uvs(change):
    for corner in part("Chest").data.uv_layers[0].uv:
        corner.vector = change(corner.vector)


def spread_over_five_bones():
    for number in range(5):
        name = f"Extra{number}"
        add_bone(name)
        part("Chest").vertex_groups.new(name=name).add([0], 0.2, "REPLACE")
    part("Chest").vertex_groups["Lid"].remove([0])


def add_bone(name: str):
    rig = part("Rig")
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    bone = rig.data.edit_bones.new(name)
    bone.head, bone.tail = (0, 0, 0.5), (0, 0, 1)
    bone.parent = rig.data.edit_bones["Lid"]
    bpy.ops.object.mode_set(mode="OBJECT")


def let_go_of_the_rig(name="Latch"):
    part(name).modifiers.clear()


def loose_part_hides_bad_weights():
    """A part that hangs on a bone has no weights. The bad weights of the other still count."""
    let_go_of_the_rig()
    part("Latch").parent_type, part("Latch").parent_bone = "BONE", "Lid"
    weigh("Lid", 0.5)


def weigh(name: str, weight: float):
    for group in part("Chest").vertex_groups:
        group.remove([0])
    part("Chest").vertex_groups[name].add([0], weight, "REPLACE")


def shift(name: str, step):
    edit(name, lambda bm: bmesh.ops.translate(bm, vec=Vector(step), verts=bm.verts[:]))


def scale_part():
    part("Chest").scale = (1, 1, 1.02)


def two_color_layers():
    for name in ("Shade", "Tint"):
        part("Chest").data.color_attributes.new(name, "BYTE_COLOR", "CORNER")


def rename(new: str):
    part("Chest").name = new


BROKEN = {
    "triangles": [lambda: add_part("Ball", add_dense_ball),
                  lambda: add_part("Nothing", lambda bm: None)],
    "loose": [lambda: edit("Chest", add_loose_edge),
              lambda: edit("Chest", lambda bm: bm.verts.new((0, 0, 0.5)))],
    "open": [lambda: edit("Chest", lambda bm: bm.faces.remove(bm.faces[0])),
             lambda: edit("Chest", add_inner_wall)],
    "normals": [lambda: edit("Chest", lambda bm: bm.faces[0].normal_flip()),
                lambda: edit("Chest", lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))],
    "zero-area": [lambda: edit("Chest", collapse_a_corner)],
    "ngons": [lambda: edit("Chest", split_a_corner)],
    "doubles": [lambda: edit("Chest", lambda bm: bmesh.ops.split_edges(bm, edges=bm.edges[:]))],
    "self-crossing": [lambda: edit("Chest", push_through)],
    "floating": [lambda: shift("Latch", (0, -0.5, 0)), jaw_with_a_loose_tooth],
    "z-fighting": [lambda: add_part("Plate", same_plane_box)],
    "symmetry": [lambda: shift("Latch", (0.3, 0, 0))],
    "transforms": [scale_part],
    "size": [lambda: shift("Latch", (0, -0.5, 0))],
    "origin": [lambda: [shift(name, (0, 0, 0.5)) for name in ("Chest", "Latch")]],
    "front": [lambda: shift("Latch", (0, 2.05, 0))],
    "materials": [lambda: part("Chest").data.materials.clear(), second_material],
    "pictures": [lose_the_picture, lambda: swap_in_picture(4097), lambda: swap_in_picture(0)],
    "color-space": [lambda: picture_for("Roughness", "sRGB"), lambda: picture_for("Normal", "sRGB"),
                    lambda: picture_for("Base Color", "Non-Color")],
    "uvs": [lambda: part("Chest").data.uv_layers.remove(part("Chest").data.uv_layers[0]),
            lambda: part("Chest").data.uv_layers.new(name="Second"),
            lambda: move_uvs(lambda uv: uv + Vector((2, 0))),
            lambda: move_uvs(lambda uv: Vector((0.5, 0.5)))],
    "color-layers": [two_color_layers],
    "names": [lambda: rename("Cube"), lambda: rename("Chest.001"), lambda: rename("Chest_Att"),
              lambda: rename("LATCH")],
    "weights": [spread_over_five_bones, lambda: weigh("Lid", 0.5), lambda: weigh("Lid", 0),
                lambda: weigh("Root", 1.0), let_go_of_the_rig, loose_part_hides_bad_weights],
}


class EveryCheck(unittest.TestCase):
    def setUp(self):
        self.models = good_model()

    def test_good_model_passes(self):
        results = results_of()
        states = {name: result["state"] for name, result in results.items()}
        self.assertEqual(states.pop("same-as-built"), "skipped")
        self.assertEqual(set(states.values()), {"passed"}, results)

    def test_every_check_has_a_broken_model(self):
        self.assertEqual(set(BROKEN) | {"same-as-built"}, set(check_model.CHECKS))

    def test_each_break_is_found(self):
        for check, number in ((name, i) for name in BROKEN for i in range(len(BROKEN[name]))):
            good_model()
            BROKEN[check][number]()
            with self.subTest(check=check, number=number):
                self.assertEqual(results_of()[check]["state"], "failed")

    def test_exports_pass_and_match_the_report(self):
        built, *exported = kit.export(self.models, Path(FOLDER.name), "Chest")
        report = Path(FOLDER.name) / "chest.json"
        common = ["--engine", "roblox", *OPTIONS]
        self.assertEqual(check_model.main([str(built), *common, "--json", str(report)]), 0)
        for file in exported:
            with self.subTest(file=file.suffix):
                self.assertEqual(
                    check_model.main([str(file), *common, "--same-as", str(report)]), 0)

    def test_changed_export_is_found(self):
        report = Path(FOLDER.name) / "other.json"
        numbers = {"triangles": {"Chest": 99}, "parts": 2, "materials": ["Palette"],
                   "bones": [], "size": [2, 2.1, 3]}
        report.write_text(json.dumps({"measured": numbers}))
        result = results_of("--same-as", str(report))["same-as-built"]
        self.assertEqual(result["state"], "failed")
        self.assertEqual(len(result["findings"]), 3)  # triangles, bones, size Z

    def test_moved_export_is_found(self):
        report = Path(FOLDER.name) / "moved.json"
        results_of()
        options = check_model.parse(["scene.blend", "--engine", "roblox"])
        numbers = check_model.measured(check_model.read_context(options))
        report.write_text(json.dumps({"measured": numbers}))
        self.assertEqual(results_of("--same-as", str(report))["same-as-built"]["state"], "passed")
        for name in ("Chest", "Latch"):  # turned by half a turn: every size stays the same
            edit(name, lambda bm: bmesh.ops.rotate(
                bm, verts=bm.verts[:], matrix=kit.turn("Z", 180).to_3x3()))
        result = results_of("--same-as", str(report))["same-as-built"]
        self.assertEqual(result["state"], "failed")

    def test_data_maps_marked_as_data_pass(self):
        for use in ("Roughness", "Metallic", "Normal"):
            picture_for(use, "Non-Color")
        self.assertEqual(results_of()["color-space"]["state"], "passed")
        self.assertEqual(results_of(file="scene.fbx")["color-space"]["state"], "skipped")

    def test_part_on_a_bone_needs_no_weights(self):
        let_go_of_the_rig()
        part("Latch").parent_type, part("Latch").parent_bone = "BONE", "Lid"
        self.assertEqual(results_of()["weights"]["state"], "passed")

    def test_helpers_of_the_engine_are_left_out(self):
        for engine, name in (("unreal", "UCX_Chest_01"), ("godot", "Chest01-convcolonly")):
            good_model()
            self.assertEqual(kit.hull(part("Chest"), engine).name, name)
            with self.subTest(engine=engine):
                results = results_of(engine=engine)
                self.assertEqual([check for check, result in results.items()
                                  if result["state"] == "failed"], [])
                self.assertEqual(results_of(engine="web")["materials"]["state"], "failed")

    def test_helpers_alone_are_no_model(self):
        for name in ("Chest", "Latch"):
            part(name).name = f"UCX_{name}_01"
        with self.assertRaises(SystemExit) as end:
            results_of(engine="unreal")
        self.assertEqual(end.exception.code, 2)

    def test_allowed_finding_stays_visible(self):
        edit("Chest", lambda bm: bm.faces.remove(bm.faces[0]))
        result = results_of("--allow", "open:Chest")["open"]
        self.assertEqual((result["state"], len(result["allowed"])), ("passed", 1))

    def test_allow_means_exactly_one_name(self):
        edit("Chest", lambda bm: bm.faces.remove(bm.faces[0]))
        rename("Chest-2")
        self.assertEqual(results_of("--allow", "open:Chest")["open"]["state"], "failed")
        self.assertEqual(results_of("--allow", "open:Chest-2")["open"]["state"], "passed")

    def test_unusable_options_are_refused(self):
        for option, value in (("--size", "5,2"), ("--size", "nan"), ("--size", "0"),
                              ("--triangles", "0"), ("--symmetric", "Q"),
                              ("--allow", "opne:Chest"), ("--allow", "open")):
            with self.subTest(option=option, value=value), self.assertRaises(SystemExit) as end:
                results_of(option, value)
            self.assertEqual(end.exception.code, 2)

    def test_unknown_part_name_is_a_finding(self):
        result = results_of("--front", "Nose", "--origin", "Nose")
        self.assertEqual([result[name]["state"] for name in ("front", "origin")], ["failed"] * 2)

    def test_engine_decides(self):
        edit("Chest", split_a_corner)
        second_material()
        unity = results_of(engine="unity")
        self.assertEqual(unity["ngons"]["state"], "skipped")
        self.assertEqual(unity["materials"]["state"], "passed")
        rename("Cart_Wheel")  # Godot would turn it into a vehicle's wheel
        self.assertEqual(results_of(engine="godot")["names"]["state"], "failed")
        self.assertEqual(results_of(engine="unity")["names"]["state"], "passed")


def plate(name: str, corner, size: float, turn: float, pieces: int):
    """A flat square of small quads in the plane z = 0."""
    bm = kit.new_bmesh()
    bmesh.ops.create_grid(bm, x_segments=pieces, y_segments=pieces, size=size)
    bmesh.ops.rotate(bm, verts=bm.verts[:], matrix=kit.turn("Z", turn).to_3x3())
    bmesh.ops.translate(bm, verts=bm.verts[:], vec=(*corner, 0))
    kit.finish(bm, name, bpy.data.materials["Palette"])


class FlatAreas(unittest.TestCase):
    """The flicker check finds what comparing every pair finds, but in a fraction of the time."""

    def setUp(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        kit.palette_material("Palette", ["AA7744"], Path(FOLDER.name))

    def test_same_pairs_as_comparing_all(self):
        chance = random.Random(3)
        for number in range(30):
            corner = chance.uniform(-6, 6), chance.uniform(-6, 6)
            size = chance.choice((0.02, 0.3, 1, 4)) * chance.uniform(0.7, 1.3)
            plate(f"Plate{number}", corner, size, chance.uniform(0, 90), chance.randint(1, 4))
        context = check_model.read_context(check_model.parse(["x.blend", "--engine", "web"]))
        names = {
            f"{one.name} and {other.name}" for one, other in combinations(context.parts, 2)
            if any(check_model.overlap_in_plane(face, facing)
                   for face in one.bm.faces for facing in other.bm.faces)}
        found = check_model.check_z_fighting(context)
        self.assertEqual({finding.partition(":")[0] for finding in found}, names)
        self.assertTrue(5 < len(names) < 400, len(names))

    def test_large_flat_areas_stay_fast(self):
        plate("One", (0, 0), 1, 0, 100)
        plate("Two", (2.5, 0), 1, 0, 100)  # beside it: no early find may end the search
        context = check_model.read_context(check_model.parse(["x.blend", "--engine", "web"]))
        started = time.monotonic()
        self.assertEqual(check_model.check_z_fighting(context), [])
        self.assertLess(time.monotonic() - started, 5)  # 0.2 s here; every pair took minutes


class Files(unittest.TestCase):
    """Broken files end with 2, and files that exist stay as they are."""

    def exit_code(self, main, *arguments) -> int:
        before, sys.argv = sys.argv, ["blender", "--", *map(str, arguments)]
        try:
            with self.assertRaises(SystemExit) as end:
                kit.run(main)
        finally:
            sys.argv = before
        return end.exception.code

    def test_files_that_are_no_model(self):
        folder = Path(FOLDER.name) / "junk"
        folder.mkdir()
        _, *exported = kit.export(good_model(), folder, "Whole")
        for ending in (".glb", ".gltf", ".fbx", ".blend", ".txt"):
            (folder / f"text{ending}").write_text("this is no model")
            (folder / f"empty{ending}").touch()
        for whole in exported:
            content = whole.read_bytes()
            (folder / f"half{whole.suffix}").write_bytes(content[:len(content) // 2])
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / "bare.blend"))
        good_model()
        edit("Chest", lambda bm: setattr(bm.verts[0], "co", (math.nan, 0, 0)))
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / "nan.blend"))
        names = ("text*", "empty*", "half*", "bare*", "nan*", "Whole.jpg")
        broken = [path for name in names for path in folder.glob(name)]
        self.assertEqual(len(broken), 14)
        for path in broken:
            good_model()  # what was open before must not be judged instead
            with self.subTest(path=path.name):
                self.assertEqual(self.exit_code(check_model.main, path, "--engine", "web"), 2)

    def test_failed_export_keeps_the_old_files(self):
        folder = Path(FOLDER.name) / "swap"
        folder.mkdir()
        names = {"Chest.blend", "Chest.glb", "Chest.fbx", "Palette.png"}
        for name in names:
            (folder / name).write_text(f"older {name}")
        failures = {"nothing written": lambda *_: None, "crash": lambda *_: 1 / 0}
        for name, write in failures.items():
            models = good_model(folder)
            with self.subTest(name=name), \
                    mock.patch.object(kit, "export_exchange_files", write), \
                    self.assertRaises((SystemExit, ZeroDivisionError)):
                kit.export(models, folder, "Chest")
            self.assertEqual({file.name: file.read_text() for file in folder.iterdir()},
                             {name: f"older {name}" for name in names})

    def test_exported_files_find_their_picture(self):
        folder = Path(FOLDER.name) / "picture"
        folder.mkdir()
        files = kit.export(good_model(folder), folder, "Chest")
        self.assertEqual({file.name for file in folder.iterdir()},
                         {"Chest.blend", "Chest.glb", "Chest.fbx", "Palette.png"})
        check_model.open_model(files[0])
        image = check_model.pictures(bpy.data.materials["Palette"])[0]
        self.assertEqual(Path(bpy.path.abspath(image.filepath)).resolve(),
                         (folder / "Palette.png").resolve())
        self.assert_palette(image)
        (folder / "Palette.png").unlink()  # the others must carry it inside
        for file in files[1:]:
            check_model.open_model(file)
            with self.subTest(file=file.suffix):
                self.assert_palette(check_model.pictures(bpy.data.materials["Palette"])[0])

    def assert_palette(self, image):
        self.assertEqual(tuple(image.size), (32, 16))
        for now, should in zip(image.pixels[:3], (0xAA, 0x77, 0x44), strict=True):
            self.assertAlmostEqual(now, should / 255, places=2)

    def test_a_crash_is_no_finding(self):
        self.assertEqual(self.exit_code(lambda _: 1 / 0), 2)
        self.assertEqual(self.exit_code(lambda _: 1), 1)

    def test_report_is_not_written_over(self):
        built, *_ = kit.export(good_model(), Path(FOLDER.name), "Kept")
        report = Path(FOLDER.name) / "kept.json"
        report.write_text("mine")
        arguments = [check_model.main, built, "--engine", "web", "--json", report]
        self.assertEqual((self.exit_code(*arguments), report.read_text()), (2, "mine"))
        self.assertEqual(self.exit_code(*arguments, "--replace"), 0)
        self.assertNotEqual(report.read_text(), "mine")


class Kit(unittest.TestCase):
    """The shapes of modelkit.py, judged by the checks."""

    def setUp(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        kit.palette_material("Palette", ["AA7744", "DDBB55"], Path(FOLDER.name))

    def assert_clean(self, *options):
        results = results_of(*(options or ["--engine", "godot"]))
        failed = {name: result for name, result in results.items() if result["state"] == "failed"}
        self.assertEqual(failed, {})

    def test_curved_tube_with_tip(self):
        path = kit.smooth_path([(0, 0, 0), (0, 0.5, 1), (0.4, 1, 1.5), (1, 1, 1.6)])
        radii = [0.2 * (1 - i / (len(path) - 1)) for i in range(len(path))]
        add_part("Horn", lambda bm: kit.tube(bm, path, radii))
        self.assert_clean()

    def test_concave_slab_with_bevel(self):
        outline = [(0, 0), (3, 0), (3, 1), (1, 1), (1, 3), (0, 3)]
        add_part("Bracket", lambda bm: kit.bevel(
            bm, kit.slab(bm, outline, 0.5, kit.turn("X", 90)), 0.05, segments=2))
        self.assert_clean()

    def test_voxels_share_corners(self):
        cells = {(x, y, z): int(z > 1) for x in range(4) for y in range(4) for z in range(3)}
        del cells[0, 0, 2]
        add_part("Block", lambda bm: kit.voxels(bm, cells, 0.25))
        self.assert_clean("--size", "1,1,0.75")
        self.assertLess(len(part("Block").data.polygons), 40)

    def test_mirrored_part(self):
        def pair(bm):
            kit.mirror(bm, kit.tube(bm, [(0.1, 0, 0), (1, 0, 1)], [0.3, 0.1]))

        add_part("Arms", pair)
        self.assert_clean("--symmetric", "X")

    def test_hull_is_closed_and_convex(self):
        outline = [(0, 0), (3, 0), (3, 1), (1, 1), (1, 3), (0, 3)]
        add_part("Bracket", lambda bm: kit.slab(bm, outline, 0.5, kit.turn("X", 90)))
        bm = bmesh.new()
        bm.from_mesh(kit.hull(part("Bracket"), "unreal").data)
        self.assertTrue(all(len(edge.link_faces) == 2 for edge in bm.edges))
        self.assertTrue(all(edge.calc_face_angle_signed() > -1e-4 for edge in bm.edges))
        self.assertEqual(len(bm.verts), 10)  # the inner corner is gone on both sides
        bm.free()

    def test_old_blender_is_no_finding(self):
        with self.assertRaises(SystemExit) as end:
            kit.start("", "Chair", oldest=(99, 0, 0))
        self.assertEqual(end.exception.code, 2)

    def test_fused_shells_are_one_symmetric_skin(self):
        def body(bm):
            kit.tube(bm, [(0, -1, 0), (0, 1, 0)], [0.4, 0.4], sides=16)
            kit.tube(bm, [(0, 0, 0), (0.8, 0, 0)], [0.3, 0.3], sides=16)
            kit.fuse(bm, 0.05, 800)
            kit.halve(bm)
            kit.facet(bm)
            kit.mirror_half(bm)

        add_part("Body", body)
        self.assert_clean("--symmetric", "X")
        self.assertEqual(len(bpy.data.objects), 1)


outcome = unittest.main(argv=["test_check_model.py"], exit=False).result
FOLDER.cleanup()
sys.exit(not outcome.wasSuccessful())
