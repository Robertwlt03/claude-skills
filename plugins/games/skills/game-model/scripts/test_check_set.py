"""Builds a small set that fits together, then breaks it in every way check_set.py must notice.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_check_set.py
Needs:  Blender 5.0 or newer; the other scripts of this folder. Under 20 seconds, no render
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import contextlib
import copy
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

import bmesh
import bpy

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_set
import modelkit as kit

FOLDER = tempfile.TemporaryDirectory(prefix="satz \u00fc ")
HERE = Path(FOLDER.name)
PALETTE = ["8A5A33", "6E7378", "3F6B3A"]
SIZES = {"Crate": (1.0, 1.0, 1.0), "Barrel": (0.8, 0.8, 1.1), "Table": (1.6, 0.9, 0.8)}
GOOD = {"models": {name: {"file": f"{name}.glb", "size": size} for name, size in SIZES.items()}}


def save(name: str, file="", times=1.0, cuts=3, colors=None):
    """A box with two colors on it, cut into a grid."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = kit.new_bmesh()
    kit.box(bm, [-side / 2 * times for side in SIZES[name]],
            [side / 2 * times for side in SIZES[name]])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for face in bm.faces:
        kit.paint(bm, [face], int(face.calc_center_median().x > 0))
    model = kit.finish(bm, name, kit.palette_material("Paint", colors or PALETTE[:2], HERE))
    bpy.data.images["Paint"].pack()
    model.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(HERE / f"{file or name}.glb"))


def run(plan: dict) -> dict:
    """What check_set says about a list, as it is written to check-result.json."""
    (HERE / "set.json").write_text(json.dumps(plan), encoding="utf-8")
    with contextlib.redirect_stdout(io.StringIO()):
        code = check_set.main([str(HERE / "set.json"), "--report", str(HERE / "report"),
                               "--replace"])
    said = json.loads((HERE / "report" / "check-result.json").read_text())
    assert code == {"PASS": 0, "FAIL": 1, "NOT RUN": 2}[said["verdict"]]
    return said


def with_crate(**changes) -> dict:
    plan = copy.deepcopy(GOOD)
    plan["models"]["Crate"] |= changes
    return plan


class Set(unittest.TestCase):
    def test_good_set_passes_and_is_drawn(self):
        for plan in (GOOD, GOOD | {"palette": PALETTE}):
            said = run(plan)
            self.assertEqual((said["verdict"], said["passed"]), ("PASS", 3), said["failures"])
        self.assertGreater((HERE / "report" / "set.png").stat().st_size, 1000)

    def test_each_model_that_does_not_fit_is_found(self):
        save("Crate", "large", times=1.5)
        save("Crate", "fine", cuts=7)  # four times the triangles
        save("Crate", "pink", colors=["FF30C0", "30FFE0"])
        faults = [(with_crate(file="large.glb"), "size: Crate: X is 1.50"),
                  (with_crate(file="large.glb", size=1.0), "size: Crate: largest side is 1.50"),
                  (with_crate(file="fine.glb"), "detail: Crate: built 3.9 times"),
                  (with_crate(file="pink.glb"), "palette: Crate: only 0%"),
                  (with_crate(file="pink.glb") | {"palette": PALETTE}, "is not in the palette")]
        for plan, text in faults:
            said = run(plan)
            with self.subTest(text=text):
                self.assertEqual(said["verdict"], "FAIL")
                messages = [one["message"] for one in said["failures"]]
                self.assertIn(text, "\n".join(messages))
                self.assertEqual({one.split(":")[0] for one in messages}, {text.split(":")[0]}
                                 if ":" in text else {"palette"})
                self.assertTrue(all("Crate" in one for one in messages))

    def test_allowed_finding_becomes_a_note(self):
        save("Crate", "fine", cuts=7)
        said = run(with_crate(file="fine.glb") | {"allow": ["detail:Crate"]})
        self.assertEqual(said["verdict"], "PASS")
        self.assertIn("allowed: Crate", "\n".join(said["notes"]))

    def test_what_was_not_checked_is_no_pass(self):
        said = run(with_crate(size=None))
        self.assertEqual(said["verdict"], "NOT RUN")
        self.assertIn("no real size given for Crate", said["notRun"][0])
        plan = copy.deepcopy(GOOD)
        for name, entry in plan["models"].items():
            entry["group"] = name
        self.assertIn("alone in its group", run(plan)["notRun"][0])

    def test_unusable_list_did_not_run(self):
        for plan in ({"models": {}}, [], GOOD | {"colour": []}, GOOD | {"unit": "inch"},
                     with_crate(file="gone.glb"), with_crate(size=[1, 2]), with_crate(size=0)):
            with self.subTest(plan=plan), contextlib.redirect_stderr(io.StringIO()), \
                    self.assertRaises(SystemExit) as end:
                run(plan)
            self.assertEqual(end.exception.code, 2)
        self.assertFalse((HERE / "report" / "check-result.json").exists())  # no old pass is left


for one in SIZES:
    save(one)
outcome = unittest.main(argv=["test_check_set.py"], exit=False).result
FOLDER.cleanup()
sys.exit(not outcome.wasSuccessful())
