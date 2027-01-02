"""Writes clips to a GLB, reads them back and expects the same motion.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_blender_clip.py
Needs:  Blender 5.0 or newer; the other scripts of this folder beside it; Node 22 or newer for the
        check of the written file, which is skipped without it
Writes only into a temporary folder that it deletes. Nothing is rendered.
"""

import copy
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # Blender does not look here itself
import blender_clip
import make_examples as examples
import rotation as rot
from clip import load, sample, save
from rigs import R15, place_parts
from strike import strike_clips, weapon


HERE = Path(__file__).resolve().parent
LOOPS = "idle", "walk", "jog", "run", "sprint", "crouch", "crouch-walk"
TRAVEL = "combo-1", "combo-2", "combo-3", "death-back", "jump"


class RoundTrip(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.here = Path(self.folder.name)

    def written(self, name, clips) -> Path:
        paths = []
        for clip in clips:
            paths.append(self.here / f"{clip['name']}.json")
            save(clip, paths[-1])
        out = self.here / name
        options = Namespace(clips=paths, out=out, blend=None, force=False)
        self.assertEqual(blender_clip.write(options), 0)
        with self.assertRaisesRegex(ValueError, "exists"):  # and not a second time
            blender_clip.write(options)
        return out

    def test_swing_survives_export_and_reading(self):
        clip = strike_clips(["cut"], examples.HORIZONTAL, weapon(roll=30))[0]
        file = self.written("cut.glb", [clip])
        names = self.here / "names.json"
        names.write_text(json.dumps({part: part for part in R15.parts}), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "one of the inputs"):
            blender_clip.read(Namespace(file=file, out=names, name=None, motion=None,
                                        map=names, in_place=False, force=True))
        out = self.here / "again.json"
        blender_clip.read(Namespace(file=file, out=out, name=None, motion=None, map=names,
                                    in_place=False, force=False))
        again = load(out)
        self.assertAlmostEqual(again["plan"]["turned"], 0, places=2)
        for key in clip["keys"]:
            pose, shift = sample(again, key["time"])
            first = place_parts(R15, key["joints"], key["root"])
            second = place_parts(R15, pose, shift)
            for part in ("RightHand", "LeftFoot", "Head"):
                self.assertLess(rot.length(rot.sub(first[part][1], second[part][1])), 0.08, part)

    def checked(self, clips, loops=LOOPS) -> subprocess.CompletedProcess:
        """What glb-check.mjs says about these clips after their way through a GLB."""
        file = self.written(f"{len(list(self.here.iterdir()))}.glb", clips)
        names = [clip["name"] for clip in clips]
        options = [f"--loops={','.join(name for name in loops if name in names)}",
                   f"--travel={','.join(name for name in TRAVEL if name in names)}"]
        for clip in clips:
            plan = clip["plan"]
            if plan.get("kind") == "gait":
                options.append(f"--speed={clip['name']}={plan['speed']}")
            if "contact" in plan:
                options.append(f"--strike={clip['name']}={plan['contact']:.3f}")
        return subprocess.run([shutil.which("node"), HERE / "glb-check.mjs", file, *options],
                              capture_output=True, text=True, check=False)

    @unittest.skipUnless(shutil.which("node"), "needs Node")
    def test_the_written_file_passes_the_check_of_foreign_clips(self):
        """Measured by other code than check_clip.py: what is good in one is good in the other."""
        light = ("idle", "walk", "jog", "run", "sprint", "jump", "hits", "horizontal", "overhead",
                 "thrust", "two-handed", "transitions", "low", "death")
        good = self.checked([clip for name in light for clip in examples.EXAMPLES[name]()])
        self.assertEqual(good.returncode, 0, good.stdout)

    @unittest.skipUnless(shutil.which("node"), "needs Node")
    def test_gaits_that_nobody_named_as_loops_do_not_slide(self):
        clips = [examples.EXAMPLES[name]()[0] for name in ("walk", "sprint")]
        result = self.checked(clips, loops=())
        self.assertEqual(result.returncode, 0, result.stdout)

    def test_planted_faults_are_found_in_the_written_file(self):
        idle, walk = (examples.EXAMPLES[name]()[0] for name in ("idle", "walk"))

        def planted(clip, change):
            broken = {**copy.deepcopy(clip), "name": change.__name__}
            broken["keys"] = [copy.deepcopy(key) for key in clip["keys"]]
            for key in broken["keys"]:
                change(key)
            return self.checked([broken]).stdout

        def jump(key):
            if 2 < key["time"] < 3.9:
                key["joints"]["UpperTorso"] = rot.multiply(key["joints"]["UpperTorso"],
                                                           rot.turn((0, 1, 0), 30))

        def reverse(key):
            key["joints"]["LeftLowerLeg"] = rot.inverse(key["joints"]["LeftLowerLeg"])

        def slide(key):
            key["root"] = rot.add(key["root"], (0.15 * abs(2 - key["time"]), 0, 0))
        self.assertRegex(planted(idle, jump), "jump: jumps: UpperTorso")
        self.assertRegex(planted(walk, reverse), "reverse: knees and elbows: leftLowerLeg")
        self.assertRegex(planted(idle, slide), r"slide: feet: \w+Foot slides")

    def test_a_missing_ending_replaces_nothing(self):
        """The exporter adds the ending by itself, after everybody has stopped looking."""
        file = self.written("moves.glb", examples.EXAMPLES["walk"]())
        before, clips = file.read_bytes(), [self.here / "walk.json"]
        for out, blend in ((self.here / "moves", None), (self.here / "moves.x", None),
                           (self.here / "new.glb", self.here / "new.glb"),
                           (self.here / "new.glb", self.here / "scene")):
            with self.assertRaisesRegex(ValueError, "ending"):
                blender_clip.write(Namespace(clips=clips, out=out, blend=blend, force=True))
        self.assertEqual(file.read_bytes(), before)
        self.assertFalse((self.here / "new.glb").exists())

    def test_all_rigs_can_be_written(self):
        self.written("creature.glb", examples.EXAMPLES["creature"]())
        self.written("r6.glb", [*examples.EXAMPLES["r6"](), *examples.EXAMPLES["jab"]()])

    def test_another_motion_is_noticed(self):
        run, walk = (examples.EXAMPLES[name]()[0] for name in ("run", "walk"))
        file = self.written("run.glb", [run])
        self.assertGreater(blender_clip.compare([{**walk, "name": "run"}], file)[0], 5)

    def test_missing_bones_are_named(self):
        file = self.written("walk.glb", examples.EXAMPLES["walk"]())
        with self.assertRaisesRegex(ValueError, "Hips"):
            blender_clip.read(Namespace(file=file, out=self.here / "x.json", name=None,
                                        motion=None, map=None,
                                        in_place=False, force=False))

    def test_a_map_names_only_the_odd_bones(self):
        file, names = self.written("walk.glb", examples.EXAMPLES["walk"]()), self.here / "map.json"
        names.write_text(json.dumps({"LowerTorso": "LowerTorso"}), encoding="utf-8")
        with self.assertRaises(ValueError) as caught:
            blender_clip.read(Namespace(file=file, out=self.here / "x.json", name=None,
                                        motion=None, map=names,
                                        in_place=False, force=False))
        self.assertIn("Spine2", str(caught.exception))  # the usual names still stand
        self.assertNotIn("Hips", str(caught.exception))
        names.write_text(json.dumps({"Tail": "Tail"}), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "parts of the rig"):
            blender_clip.read(Namespace(file=file, out=self.here / "x.json", name=None,
                                        motion=None, map=names,
                                        in_place=False, force=False))

    def test_a_file_with_several_motions_needs_a_name(self):
        clips = [examples.EXAMPLES[name]()[0] for name in ("run", "walk")]
        file, names = self.written("both.glb", clips), self.here / "names.json"
        names.write_text(json.dumps({part: part for part in R15.parts}), encoding="utf-8")

        def read(motion):
            out = self.here / f"read-{motion}.json"
            blender_clip.read(Namespace(file=file, out=out, name=None, motion=motion, map=names,
                                        in_place=False, force=False))
            return load(out)["keys"][-1]["time"]

        with self.assertRaisesRegex(ValueError, "2 motions.*run, walk"):
            read(None)
        for clip in clips:
            self.assertAlmostEqual(read(clip["name"]), clip["keys"][-1]["time"], delta=0.04)

    def test_two_clips_of_one_name_are_refused(self):
        clip = examples.EXAMPLES["walk"]()[0]
        paths = [self.here / "a.json", self.here / "b.json"]
        for path in paths:
            save(clip, path)
        with self.assertRaisesRegex(ValueError, "same name"):
            blender_clip.write(Namespace(clips=paths, out=self.here / "x.glb", blend=None,
                                         force=False))


if __name__ == "__main__":
    result = unittest.main(argv=["test"], exit=False).result
    sys.exit(0 if result.wasSuccessful() else 1)
