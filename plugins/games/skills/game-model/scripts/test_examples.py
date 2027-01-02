"""Builds the three worked examples, checks each file they export, and tests the pictures.

Start:  blender -b --factory-startup --python-exit-code 1 --python test_examples.py
Needs:  Blender 5.0 or newer; the other scripts of this folder. Under 20 seconds, no render
Writes only into a temporary folder that it deletes. Exit code 1 when a test fails.
"""

import contextlib
import io
import runpy
import sys
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

import bpy
import numpy as np

SCRIPTS = Path(__file__).resolve().parent
sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(SCRIPTS))
import build_creature
import check_model
import compare_outline
import modelkit as kit
import preview
import render_turntable

FOLDER = tempfile.TemporaryDirectory()
OUT = Path(FOLDER.name)
EXAMPLES = {
    "Longsword": ("build_longsword.py", ["--size", "0.3,1.6,5.2", "--origin", "Handle",
                                         "--symmetric", "X,Y", "--triangles", "2500"]),
    "Cabin": ("build_cabin.py", ["--size", "17.2,20.7,19.4", "--origin", "bottom",
                                 "--front", "Door", "--triangles", "6000"]),
    "Hound": ("build_creature.py", ["--size", "2.2,9.4,7.1", "--origin", "ground",
                                    "--symmetric", "X", "--front", "Head",
                                    "--triangles", "6500"]),
}


def run_with(arguments: list[str], action):
    """Runs a build script as the command line would, with its own arguments after --."""
    before, sys.argv = sys.argv, ["blender", "--", *arguments]
    try:
        action()
    finally:
        sys.argv = before


def build(name: str):
    script = SCRIPTS / EXAMPLES[name][0]
    with contextlib.chdir(OUT.parent):  # a relative folder must work too
        run_with(["--out", OUT.name, "--replace"],
                 lambda: runpy.run_path(str(script), run_name="__main__"))


def check(name: str, ending: str, options: list[str], *more: str) -> int:
    return check_model.main([str(OUT / f"{name}{ending}"), "--engine", "roblox", *options, *more])


class Examples(unittest.TestCase):
    def test_every_example_passes_before_and_after_export(self):
        for name, (_, options) in EXAMPLES.items():
            build(name)
            report = str(OUT / f"{name}.json")
            with self.subTest(name=name):
                self.assertEqual(check(name, ".blend", options, "--json", report), 0)
                self.assertEqual(check(name, ".glb", options, "--same-as", report), 0)
                self.assertEqual(check(name, ".fbx", options, "--same-as", report), 0)

    def test_creature_tables_make_another_animal(self):
        hound = build_creature.HOUND
        stub = replace(
            hound, name="Stub", scale=2.0, faces=1200, tubes=hound.tubes[:-1],
            bones=[bone for bone in hound.bones if not bone[0].startswith("Tail")])
        run_with(["--out", str(OUT)], lambda: build_creature.main(stub))
        options = ["--symmetric", "X", "--front", "Head", "--origin", "ground"]
        self.assertEqual(check("Stub", ".glb", options), 0)


class NothingIsLost(unittest.TestCase):
    """Files of the same name stay as they are until --replace is given."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def assert_kept(self, names: list[str], action):
        for name in names:
            (self.folder / name).write_text("mine")
        said = io.StringIO()
        with contextlib.redirect_stdout(said), self.assertRaises(SystemExit) as end:
            action()
        self.assertEqual(end.exception.code, 2)
        for name in names:
            self.assertEqual((self.folder / name).read_text(), "mine")
            self.assertIn(name, said.getvalue())

    def test_build_scripts(self):
        for script, name in ((script, name) for name, (script, _) in EXAMPLES.items()):
            files = [name + ending for ending in (".blend", ".glb", ".fbx", "Palette.png")]
            with self.subTest(name=name):
                self.assert_kept(files, lambda path=str(SCRIPTS / script): run_with(
                    ["--out", str(self.folder)],
                    lambda: runpy.run_path(path, run_name="__main__")))
                self.assertEqual({path.name for path in self.folder.iterdir()}, set(files))
            for file in files:
                (self.folder / file).unlink()

    def test_export_and_palette_alone(self):
        kit.SESSION.replace = False
        self.assert_kept(["Chair.glb"], lambda: kit.export([], self.folder, "Chair"))
        bm = kit.new_bmesh()
        kit.box(bm, (0, 0, 0), (1, 1, 1))
        chair = kit.finish(bm, "Seat", kit.palette_material("Red", ["FF0000"], self.folder))
        self.assert_kept(["Red.png"], lambda: kit.export([chair], self.folder, "Stool"))

    def test_pictures(self):
        build("Longsword")
        model, out = str(OUT / "Longsword.glb"), ["--out", str(self.folder)]
        self.assert_kept(["outlines.png"], lambda: preview.main([model, *out]))
        self.assert_kept(["left.png"], lambda: render_turntable.main(
            [model, *out, "--views", "front,left"]))
        self.assertEqual(preview.main([model, *out, "--side", "60", "--replace"]), 0)


class Pictures(unittest.TestCase):
    def setUp(self):
        build("Longsword")

    def outline_of(self, model: str, view: str) -> np.ndarray:
        return preview.draw(preview.read_triangles(OUT / model), view, 300)[1]

    def save_picture(self, filled: np.ndarray, name: str, paper=1.0) -> str:
        """The outline off center on a larger sheet, as a drawing would show it."""
        larger = np.pad(filled, ((10, 90), (120, 30)))
        pixels = np.where(larger[:, :, None], 0.2, paper)
        preview.save(np.repeat(pixels, 3, axis=2), OUT / name)
        return str(OUT / name)

    def test_preview_writes_two_sheets(self):
        preview.main([str(OUT / "Longsword.glb"), "--out", str(OUT / "seen"), "--side", "120",
                      "--replace"])
        for name in ("views.png", "outlines.png"):
            self.assertEqual(tuple(bpy.data.images.load(str(OUT / "seen" / name)).size), (480, 240))

    def test_colors_come_from_the_palette(self):
        colors = preview.read_triangles(OUT / "Longsword.glb").colors
        steel = np.array([0xC9, 0xD3, 0xDC]) / 255
        self.assertTrue((np.abs(colors - steel).max(axis=1) < 0.01).any())

    def test_outline_fits_its_own_picture(self):
        picture = self.save_picture(self.outline_of("Longsword.glb", "left"), "own.png")
        self.assertEqual(self.compare(picture, "left"), 0)

    def test_outline_notices_another_shape(self):
        filled = self.outline_of("Longsword.glb", "left")
        filled[60:90, 60:240] = True  # a second, wider guard
        self.assertEqual(self.compare(self.save_picture(filled, "other.png"), "left"), 1)

    def test_picture_without_an_object_is_refused(self):
        picture = self.save_picture(np.zeros((300, 300), dtype=bool), "empty.png")
        with self.assertRaises(SystemExit) as stopped:
            self.compare(picture, "left")
        self.assertEqual(stopped.exception.code, 2)

    def test_unreadable_picture_and_limit(self):
        (OUT / "text.png").write_text("this is no picture")
        self.assertEqual(self.code_of(str(OUT / "text.png"), "--view", "left"), 2)
        own = self.save_picture(self.outline_of("Longsword.glb", "left"), "own2.png")
        self.assertEqual(self.code_of(own, "--view", "left", "--limit", "nan"), 2)

    def code_of(self, *options) -> int:
        with self.assertRaises(SystemExit) as end:
            run_with([str(OUT / "Longsword.glb"), *options],
                     lambda: kit.run(compare_outline.main))
        return end.exception.code

    def compare(self, picture: str, view: str) -> int:
        return compare_outline.main([str(OUT / "Longsword.glb"), picture, "--view", view])


outcome = unittest.main(argv=["test_examples.py"], exit=False).result
FOLDER.cleanup()
sys.exit(not outcome.wasSuccessful())
