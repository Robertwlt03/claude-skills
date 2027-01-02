"""Builds a plain avatar body, a hat and a shirt, then breaks each of Roblox's rules once.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_roblox_worn.py
Needs:  Blender 5.0 or newer; the other scripts of this folder. Under 30 seconds, no render
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit
import roblox_worn

BOXES = {  # middle and size of each part: wide, deep, high
    "Head": ((0, 0, 2.6), (1.2, 0.9, 1.2)),
    "UpperTorso": ((0, 0, 1.2), (2, 1, 1.6)), "LowerTorso": ((0, 0, 0.2), (2, 1, 0.4)),
    "LeftUpperArm": ((1.45, 0, 1.5), (0.9, 0.9, 1)),
    "LeftLowerArm": ((1.45, 0, 0.5), (0.9, 0.9, 1)),
    "LeftHand": ((1.45, 0, -0.2), (0.9, 0.9, 0.4)),
    "LeftUpperLeg": ((0.5, 0, -0.5), (0.9, 0.9, 1)),
    "LeftLowerLeg": ((0.5, 0, -1.5), (0.9, 0.9, 1)), "LeftFoot": ((0.5, 0, -2.2), (0.9, 1, 0.4)),
}
BOXES |= {name.replace("Left", "Right"): ((-x, y, z), size)
          for name, ((x, y, z), size) in BOXES.items() if name.startswith("Left")}
SHIFT = {"top": (0, 0, 0.1), "front": (0, -0.1, 0), "back": (0, 0.1, 0), "left": (0.2, 0, 0),
         "right": (-0.2, 0, 0)}


def material():
    return bpy.data.materials.get("Skin") or bpy.data.materials.new("Skin")


def add_box(name: str, middle, size):
    bm = kit.new_bmesh()
    half = Vector(size) / 2
    kit.box(bm, Vector(middle) - half, Vector(middle) + half)
    mesh = bpy.data.meshes.new(name)
    mesh.uv_layers.new(name="UVMap")
    bm.to_mesh(mesh)
    bm.free()
    mesh.uv_layers.active or mesh.uv_layers.new(name="UVMap")
    mesh.materials.append(material())
    return add(name, mesh)


def add(name: str, mesh=None, place=(0, 0, 0)):
    model = bpy.data.objects.new(name, mesh)
    model.location = place
    bpy.context.scene.collection.objects.link(model)
    return model


def skeleton():
    rig = add("Skeleton", bpy.data.armatures.new("Skeleton"))
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, above in roblox_worn.BONES.items():
        bone = rig.data.edit_bones.new(name)
        start = Vector(BOXES[name][0]) if name in BOXES and name != "LowerTorso" else Vector()
        bone.head, bone.tail = start, start + Vector((0, 0, 0.2))
        bone.parent = rig.data.edit_bones.get(above) if above else None
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def follow(model, rig, bone: str):
    model.vertex_groups.new(name=bone).add(range(len(model.data.vertices)), 1.0, "REPLACE")
    model.modifiers.new("Rig", "ARMATURE").object = rig


def body():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = skeleton()
    for name, (middle, size) in BOXES.items():
        follow(add_box(f"{name}_Geo", middle, size), rig, name)
        add_box(f"{name}_OuterCage", middle, [side + 0.1 for side in size])
    for name, (owner, where) in roblox_worn.ATTACHMENTS.items():
        place = Vector() if where == "origin" else Vector(BOXES[owner][0])
        add(f"{name}_Att", place=sum((Vector(SHIFT[one]) for one in where.split()
                                      if one in SHIFT), place))


def hat():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    add_box("Cap", (0, 0, 3.5), (1.6, 1.6, 1))
    add("Hat_Att", place=(0, 0, 3.3))


def shirt():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    follow(add_box("Shirt", (0, 0, 1), (2.2, 1.2, 2)), skeleton(), "UpperTorso")
    add_box("Shirt_InnerCage", (0, 0, 1), (2, 1, 1.9))
    add_box("Shirt_OuterCage", (0, 0, 1), (2.4, 1.4, 2.1))


def results(*options) -> dict:
    options = check_model.parse(["scene.blend", "--engine", "roblox", *options])
    bpy.context.view_layer.update()
    return check_model.run_checks(check_model.read_context(options))


def one(name: str):
    return bpy.data.objects[name]


def remove(name: str):
    bpy.data.objects.remove(one(name))


def rename(old: str, new: str):
    one(old).name = new


def move(name: str, *step):
    one(name).location += Vector(step)


def stretch(name: str, *times):
    """Around the middle of the part."""
    points = [vert.co for vert in one(name).data.vertices]
    middle = sum(points, Vector()) / len(points)
    one(name).data.transform(Matrix.Translation(middle) @ Matrix.Diagonal((*times, 1))
                             @ Matrix.Translation(-middle))


def fill_up(name: str, count: int):
    """Exactly this many triangles: each new corner in a triangle adds two."""
    bm = bmesh.new()
    bm.from_mesh(one(name).data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    while len(bm.faces) < count:
        face = max(bm.faces, key=lambda one_face: one_face.calc_area()) if len(bm.faces) < 200 \
            else next(iter(bm.faces))
        bmesh.ops.poke(bm, faces=[face])
    bm.to_mesh(one(name).data)
    bm.free()


def add_triangle(name: str):
    mesh = bmesh.new()
    mesh.from_mesh(one(name).data)
    mesh.faces.new([mesh.verts.new((0, 0, 1 + step / 100)) for step in range(3)])
    mesh.to_mesh(one(name).data)
    mesh.free()


def add_picture(side: int):
    node = material().node_tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.new("Large", side, 8)


def edit_bones(change):
    rig = one("Skeleton")
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    change(rig.data.edit_bones)
    bpy.ops.object.mode_set(mode="OBJECT")


def set_parent(bones, name: str, above: str):
    bones[name].parent = bones[above]


def move_uv(name: str):
    one(name).data.uv_layers.active.uv[0].vector = (0.3, 0.7)


def see_through():
    material().node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.5


BROKEN = {
    (body, "roblox-avatar"): {
        "body-parts": [(lambda: remove("LeftHand_Geo"), "LeftHand_Geo: this part is missing"),
                       (lambda: rename("LeftHand_Geo", "LeftPalm_Geo"), "LeftPalm_Geo: not one"),
                       (lambda: rename("Head_Geo", "Head"), "Head: not one")],
        "body-triangles": [(lambda: (fill_up("UpperTorso_Geo", 1738),
                                     add_triangle("UpperTorso_Geo")), "Torso: 1751 triangles")],
        "body-size": [(lambda: stretch("Head_Geo", 3, 1, 1), "Head: 3.6 x"),
                      (lambda: stretch("Head_Geo", 1, 0.2, 1), "Head: 1.2 x 1.2 x 0.18"),
                      (lambda: move("RightFoot_Geo", 0, 0, -6), "whole body")],
        "body-pivots": [(lambda: move("Head_Geo", 0, 0, 0.1), "Head_Geo: its pivot")],
        "body-cages": [(lambda: remove("Head_OuterCage"), "Head_OuterCage: this cage")],
        "body-attachments": [
            (lambda: remove("Hat_Att"), "Hat_Att: this attachment is missing"),
            (lambda: move("LeftCollar_Att", -0.6, 0, 0), "LeftCollar_Att: must lie in"),
            (lambda: move("FaceFront_Att", 0, 0.3, 0), "in the front half of Head_Geo"),
            (lambda: move("LeftGrip_Att", 3, 0, 0), "inside the box of LeftHand_Geo"),
            (lambda: move("Root_Att", 0, 0, 0.1), "Root_Att: must lie at 0, 0, 0")],
        "body-bones": [
            (lambda: edit_bones(lambda bones: bones.remove(bones["LeftHand"])),
             "LeftHand: this bone is missing"),
            (lambda: edit_bones(lambda bones: set_parent(bones, "LeftHand", "LeftUpperArm")),
             "LeftHand: hangs on LeftUpperArm"),
            (lambda: edit_bones(lambda bones: setattr(bones.new("Tail"), "tail", (0, 1, 0))),
             "Tail: no bone"),
            (lambda: edit_bones(lambda bones: setattr(bones["Root"], "head", (0, 1, 0))),
             "Root: this bone must start"),
            (lambda: remove("Skeleton"), "0 rigs")],
        "body-opaque": [(see_through, "Skin: see-through")],
        "worn-pictures": [(lambda: add_picture(2049), "Large: 2049 x 8")]},
    (hat, "roblox-rigid", "--worn", "hat:normal"): {
        "worn-mesh": [(lambda: add_box("Feather", (0, 0, 4), (0.1, 0.1, 0.3)), "2 meshes"),
                      (lambda: (fill_up("Cap", 4000), add_triangle("Cap")), "4001 triangles")],
        "worn-size": [(lambda: remove("Hat_Att"), "no attachment"),
                      (lambda: move("Hat_Att", 0.3, 0, 0), "1.10 studs left from Hat_Att"),
                      (lambda: move("Hat_Att", 0, 0, -1), "1.70 studs up")],
        "worn-pictures": [(lambda: add_picture(4096), "Large: 4096 x 8")]},
    (shirt, "roblox-layered"): {
        "worn-mesh": [(lambda: add_box("Button", (0, -0.6, 1), (0.1, 0.1, 0.1)), "2 meshes")],
        "worn-size": [(lambda: stretch("Shirt", 4, 1, 1), "whole model: 8.8 x")],
        "worn-cages": [(lambda: remove("Shirt_InnerCage"), "Shirt_InnerCage: this cage"),
                       (lambda: move_uv("Shirt_OuterCage"), "the two cages differ")],
        "worn-bones": [(lambda: remove("Skeleton"), "no bones")],
        "worn-pictures": [(lambda: add_picture(4096), "Large: 4096 x 8")]},
}


class Worn(unittest.TestCase):
    def test_good_ones_pass(self):
        for build, profile, *worn in BROKEN:
            build()
            found = results("--profile", profile, *worn)
            with self.subTest(profile=profile):
                faults = {name: result["findings"] for name, result in found.items()
                          if result["state"] == "failed"}
                self.assertEqual(faults, {})
                self.assertEqual(found["weights"]["state"], "skipped" if build is hat else "passed")

    def test_exported_files_pass_too(self):
        for build, profile, *worn in BROKEN:
            build()
            folder = tempfile.TemporaryDirectory()
            self.addCleanup(folder.cleanup)
            for file in kit.export(bpy.data.objects[:], Path(folder.name), profile):
                self.assert_passes(file, "--profile", profile, *worn)

    def assert_passes(self, file: Path, *options):
        said = io.StringIO()
        with self.subTest(file=file.name), contextlib.redirect_stdout(said):
            code = check_model.main([str(file), "--engine", "roblox", *options])
            self.assertEqual(code, 0, said.getvalue())

    def test_every_rule_has_a_broken_model(self):
        for (_, profile, *_), faults in BROKEN.items():
            self.assertEqual(set(faults), set(roblox_worn.PROFILES[profile]))

    def test_each_break_is_found_by_its_own_rule(self):
        faults = [(*case, check, *fault) for case, checks in BROKEN.items()
                  for check, both in checks.items() for fault in both]
        for build, profile, *worn, check, fault, text in faults:
            build()
            fault()
            found = results("--profile", profile, *worn)[check]
            with self.subTest(profile=profile, text=text):
                self.assertEqual(found["state"], "failed")
                self.assertIn(text, "\n".join(found["findings"]))

    def test_exact_limit_and_arms_held_out_pass(self):
        body()
        fill_up("UpperTorso_Geo", 1738)  # with 12 of the lower torso 1,750
        for name, x in (("LeftUpperArm", 1.5), ("LeftLowerArm", 2.5), ("LeftHand", 3.2)):
            model = one(f"{name}_Geo")
            _, (_, deep, high) = BOXES[name]
            remove(model.name)
            follow(add_box(f"{name}_Geo", (x, 0, 1.5), (high, deep, 0.9)), one("Skeleton"), name)
        found = results("--profile", "roblox-avatar")
        self.assertEqual(found["body-triangles"]["findings"], [])
        self.assertEqual(found["body-size"]["findings"], [])

    def test_optional_bones_may_lie_between(self):
        body()

        def add_spine(bones):
            bones.new("Spine").tail = (0, 0, 1)
            set_parent(bones, "Spine", "UpperTorso")
            set_parent(bones, "Head", "Spine")

        edit_bones(add_spine)
        self.assertEqual(results("--profile", "roblox-avatar")["body-bones"]["findings"], [])

    def test_profile_only_where_it_belongs(self):
        hat()
        self.assertNotIn("worn-size", results())
        for options in (["--engine", "unity", "--profile", "roblox-avatar"],
                        ["--engine", "roblox", "--profile", "roblox-rigid"],
                        ["--engine", "roblox", "--worn", "hat"],
                        ["--engine", "roblox", "--profile", "roblox-rigid", "--worn", "shoe"]):
            with self.subTest(options=options), contextlib.redirect_stderr(io.StringIO()), \
                    self.assertRaises(SystemExit) as end:
                check_model.parse(["scene.blend", *options])
            self.assertEqual(end.exception.code, 2)


sys.exit(not unittest.main(argv=["test_roblox_worn.py"], exit=False).result.wasSuccessful())
