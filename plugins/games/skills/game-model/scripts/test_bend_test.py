"""Bends a good hound and a good person, then spoils their weights and expects the test to see it.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_bend_test.py
Needs:  Blender 5.0 or newer; the other scripts of this folder. Under 30 seconds, no render
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

import bpy

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bend_test
import build_creature as creatures
import modelkit as kit

FOLDER = tempfile.TemporaryDirectory(prefix="biege test \u00fc ")
HERE = Path(FOLDER.name)
# A plain person of 1.8 m, arms half raised, from the same tables as the hound.
PERSON = creatures.Creature(
    name="Person", scale=1.0, faces=1800,
    profiles=[(0, [(-0.09, 1.72, 1.60, 0.05), (-0.03, 1.79, 1.54, 0.085), (0.05, 1.79, 1.53, 0.085),
                   (0.10, 1.72, 1.57, 0.05)])],
    tubes=[
        ([(0, 0, 0.86), (0, 0, 1.0), (0, 0, 1.18), (0, 0, 1.36), (0, 0, 1.46)],
         [0.10, 0.12, 0.11, 0.125, 0.08], 1.3),
        ([(0, 0, 1.40), (0, 0, 1.50), (0, 0, 1.62)], [0.06, 0.055, 0.055], 1.0),
        ([(0, 0.13, 1.41), (0, 0.22, 1.36), (0, 0.38, 1.20), (0, 0.55, 1.03), (0, 0.63, 0.95)],
         [0.06, 0.058, 0.045, 0.035, 0.03], 1.0),
        ([(0, 0.09, 0.95), (0, 0.10, 0.72), (0, 0.105, 0.48), (0, 0.105, 0.25), (0, 0.105, 0.06)],
         [0.095, 0.08, 0.055, 0.052, 0.04], 1.0),
        ([(-0.05, 0.105, 0.045), (0.05, 0.105, 0.045), (0.17, 0.105, 0.03)],
         [0.04, 0.045, 0.03], 1.0),
    ],
    regions=[], ears=[], inlays=[], details=[],
    bones=[
        ("Root", (0, 0, 0), (0, 0, 0.15), None, 0),
        ("Hips", (0, 0, 0.92), (0, 0, 1.02), "Root", 0.15),
        ("Spine", (0, 0, 1.02), (0, 0, 1.20), "Hips", 0.15),
        ("Chest", (0, 0, 1.20), (0, 0, 1.44), "Spine", 0.17),
        ("Neck", (0, 0, 1.44), (0, 0, 1.56), "Chest", 0.07),
        ("Head", (0, 0, 1.56), (0, 0, 1.78), "Neck", 0.11),
        ("UpperArm_L", (0, 0.19, 1.37), (0, 0.38, 1.20), "Chest", 0.06),
        ("LowerArm_L", (0, 0.38, 1.20), (0, 0.55, 1.03), "UpperArm_L", 0.05),
        ("Hand_L", (0, 0.55, 1.03), (0, 0.63, 0.95), "LowerArm_L", 0.04),
        ("Thigh_L", (0, 0.095, 0.90), (0, 0.105, 0.48), "Hips", 0.09),
        ("Shin_L", (0, 0.105, 0.48), (0, 0.105, 0.09), "Thigh_L", 0.06),
        ("Foot_L", (0, 0.105, 0.09), (0.15, 0.105, 0.03), "Shin_L", 0.05),
    ],
)


def build(creature):
    """The finished creature, in the scene and not in a file."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    skin = creatures.build_skin(creature, kit.palette_material("P", creatures.COLORS, HERE))
    rig = creatures.build_rig(creature)
    creatures.bind(creature, skin, rig)
    return skin


def spoil(name: str):
    """Breaks the weights of the model that is open, in one known way."""
    model = next(one for one in bpy.data.objects if one.type == "MESH")
    groups, points = model.vertex_groups, model.data.vertices
    if name == "swapped sides":
        groups["Shin_L"].name = "Other"
        groups["Shin_R"].name = "Shin_L"
        groups["Other"].name = "Shin_R"
        return
    for point in points:
        shares = {groups[one.group]: one.weight for one in point.groups}
        for group, weight in SPOILED[name](point, shares, groups).items():
            group.add([point.index], weight, "REPLACE")


def one_point_astray(point, shares: dict, groups) -> dict:
    """The highest point of the model hangs on a shin."""
    highest = max(point.id_data.vertices, key=lambda one: one.co.z).index
    if point.index != highest:
        return {}
    return dict.fromkeys(shares, 0) | {groups["Shin_L"]: 1}


def hard(_, shares: dict, __) -> dict:
    """Every point follows one bone only, so a joint folds like paper."""
    strongest = max(shares, key=shares.get)
    return {group: float(group == strongest) for group in shares}


def half_on_thigh(_, shares: dict, groups) -> dict:
    shin = groups["Shin_L"]
    return {shin: 0.5, groups["Thigh_L"]: 0.5} if shares.get(shin, 0) > 0.5 else {}


SPOILED = {"one point astray": one_point_astray, "hard weights": hard,
           "half on the thigh": half_on_thigh}


def failures() -> list[str]:
    """Runs the test on what is open and returns what it found, as it is written to the file."""
    path = HERE / "now.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(path))
    code, said = run(path)
    assert code == int(bool(said["failures"])), said
    return [one["message"] for one in said["failures"]]


def run(path: Path, *options) -> tuple[int, dict]:
    with contextlib.redirect_stdout(io.StringIO()):
        code = bend_test.main([str(path), "--report", str(HERE / "report"), "--replace", *options])
    return code, json.loads((HERE / "report" / "check-result.json").read_text())


class Bends(unittest.TestCase):
    def test_good_ones_pass(self):
        for creature, kind in ((creatures.HOUND, "four-legs"), (PERSON, "person")):
            build(creature)
            with self.subTest(creature=creature.name):
                self.assertEqual(failures(), [])
                notes = json.loads((HERE / "report" / "check-result.json").read_text())["notes"]
                self.assertTrue(any(f"bent as {kind}" in note for note in notes), notes)
                self.assertTrue((HERE / "report" / "poses.png").is_file())

    def assert_found(self, creature, fault: str, pattern: str):
        build(creature)
        spoil(fault)
        with self.subTest(fault=fault):
            self.assertRegex("\n".join(failures()), pattern)

    def test_each_fault_is_found_by_its_own_number(self):
        self.assert_found(creatures.HOUND, "swapped sides", "Shin_L moves the skin beside Shin_R")
        self.assert_found(creatures.HOUND, "one point astray", r"Shin_L.*an edge grows by 1\d")
        self.assert_found(PERSON, "hard weights", "Shin_L back.*of the flesh there is gone")
        self.assert_found(PERSON, "hard weights", "Shin_L back.*runs through itself")
        self.assert_found(PERSON, "half on the thigh", "Shin_L back.*an edge grows")

    def test_allowed_and_own_poses(self):
        build(PERSON)
        spoil("half on the thigh")
        path = HERE / "allowed.blend"
        bpy.ops.wm.save_as_mainfile(filepath=str(path))
        own = HERE / "own.json"
        own.write_text(json.dumps({"Shin_L": [["back", 10]]}))
        _, said = run(path, "--poses", str(own), "--allow", "Shin_L")
        found = "\n".join(one["message"] for one in said["failures"])
        self.assertNotIn("Shin_L back", found)
        self.assertIn("crouch", found)  # other joints take part, so it still counts
        for wrong in ({"Shin_L": [["sideways", 10]]}, {"Beak": [["pitch", 10]]}):
            own.write_text(json.dumps(wrong))
            with self.subTest(wrong=wrong), self.assertRaises(SystemExit) as end:
                run(path, "--poses", str(own))
            self.assertEqual(end.exception.code, 2)

    def test_without_bones_it_did_not_run(self):
        build(PERSON)
        bpy.data.objects.remove(bpy.data.objects["PersonRig"])
        with self.assertRaises(SystemExit) as end:
            failures()
        self.assertEqual(end.exception.code, 2)
        self.assertFalse((HERE / "report" / "check-result.json").exists())  # no old pass is left

    def test_names_of_the_usual_rigs(self):
        names = {"lowerarm": ("LeftLowerArm", "LowerArm_L", "lowerarm_l", "mixamorig:LeftForeArm",
                              "DEF-forearm.L.001", "J_Bip_L_LowerArm"),
                 "upperleg": ("LeftUpperLeg", "thigh_r", "mixamorig:RightUpLeg", "DEF-thigh.L"),
                 "spine": ("UpperTorso", "spine_03", "Chest"), None: ("Jaw", "Ear_L", "ThumbTip")}
        for joint, bone in ((joint, bone) for joint, bones in names.items() for bone in bones):
            with self.subTest(bone=bone):
                self.assertEqual(bend_test.joint_of(bone), joint)


outcome = unittest.main(argv=["test_bend_test.py"], exit=False).result
FOLDER.cleanup()
sys.exit(not outcome.wasSuccessful())
