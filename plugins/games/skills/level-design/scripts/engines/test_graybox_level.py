"""Runs the Unreal builder against a small stand-in for the editor: build, read back, hand changes.

Start:  python3 test_graybox_level.py   (from this folder)
Needs:  Python 3.11 or later, no packages and no Unreal. It proves the logic of the script, not that
        the names of the Unreal API are right. Writes into the system's temp folder only.
"""

import json
import sys
import tempfile
import types
import unittest
from contextlib import nullcontext
from pathlib import Path
from types import SimpleNamespace

sys.dont_write_bytecode = True
PLAN = {
    "engine": "unreal",
    "nodes": [{"id": "a", "at": [0, 0, 0], "size": [800, 400, 50]},
              {"id": "b", "at": [1100, 0, 100], "size": [800, 400, 50], "yaw": 30}],
    "blocks": [{"at": [0, 300, 200], "size": [50, 50, 200]}],
}


class Actor:
    """A cube in the level, as far as the builder asks it."""

    def __init__(self, place, turn):
        self.place, self.turn, self.tags, self.hung = place, turn, [], []
        self.static_mesh_component = SimpleNamespace(static_mesh=None)
        self.static_mesh_component.set_static_mesh = self._set_mesh

    def _set_mesh(self, mesh):
        self.static_mesh_component.static_mesh = mesh

    def set_actor_scale3d(self, scale):
        self.scale = scale

    def set_actor_label(self, label):
        self.label = label

    def set_folder_path(self, path):
        self.folder = path

    def get_actor_label(self):
        return self.label

    def get_actor_location(self):
        return self.place

    def get_actor_rotation(self):
        return self.turn

    def get_actor_scale3d(self):
        return self.scale

    def get_components_by_class(self, _kind):
        return [self.static_mesh_component]

    def get_attached_actors(self):
        return self.hung


def stand_in(actors):
    """The module `unreal` with a level that is the list `actors`."""
    editor = SimpleNamespace(get_all_level_actors=lambda: list(actors), destroy_actor=actors.remove)

    def spawn(_kind, place, turn):
        actors.append(Actor(place, turn))
        return actors[-1]

    editor.spawn_actor_from_class = spawn
    module = types.ModuleType("unreal")
    module.EditorActorSubsystem = module.StaticMeshActor = module.ActorComponent = object
    module.get_editor_subsystem = lambda _kind: editor
    module.load_asset = lambda path: SimpleNamespace(get_path_name=lambda: path)
    module.Vector = lambda x, y, z: SimpleNamespace(x=x, y=y, z=z)
    module.Rotator = lambda roll, pitch, yaw: SimpleNamespace(roll=roll, pitch=pitch, yaw=yaw)
    module.Name = str
    module.ScopedEditorTransaction = lambda _name: nullcontext()
    module.log = lambda _text: None
    return module


class BuilderTest(unittest.TestCase):
    def setUp(self):
        self.actors = []
        sys.modules["unreal"] = stand_in(self.actors)
        sys.modules.pop("graybox_level", None)
        sys.path.insert(0, str(Path(__file__).parent))
        import graybox_level
        self.addCleanup(sys.path.pop, 0)
        self.tool = graybox_level
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.level = Path(folder.name) / "one.json"
        self.built = Path(folder.name) / "built.json"
        self.level.write_text(json.dumps(PLAN), "utf-8")
        self.tool.build(self.level)

    def read(self):
        self.tool.read(self.level, self.built)
        return json.loads(self.built.read_text("utf-8"))

    def test_what_is_built_is_read_back(self):
        built = self.read()
        boxes = {box["id"]: box for box in built["boxes"]}
        wanted = {raw.get("id", "block0"): raw for raw in PLAN["nodes"] + PLAN["blocks"]}
        self.assertEqual(sorted(boxes), sorted(wanted))
        for name, raw in wanted.items():
            self.assertEqual([boxes[name]["at"], boxes[name]["size"]], [raw["at"], raw["size"]])
            self.assertEqual(boxes[name]["yaw"], raw.get("yaw", 0))

    def test_an_untouched_level_is_built_again_without_doubles(self):
        self.tool.build(self.level)
        self.assertEqual(len(self.actors), 3)

    def test_handwork_stops_the_builder(self):
        changes = {
            "moved": lambda: setattr(self.actors[0].place, "x", 40),
            "scaled": lambda: setattr(self.actors[0].scale, "y", 9),
            "turned": lambda: setattr(self.actors[0].turn, "yaw", 10),
            "a lamp hung on it": lambda: self.actors[0].hung.append("lamp"),
            "one removed": lambda: self.actors.pop(),
        }
        for name, change in changes.items():
            self.doCleanups()
            self.setUp()
            change()
            before = list(self.actors)
            with self.assertRaisesRegex(RuntimeError, "changed by hand", msg=name):
                self.tool.build(self.level)
            self.assertEqual(self.actors, before, name)

    def test_another_mesh_is_not_measured(self):
        self.actors[0].static_mesh_component.static_mesh = None
        self.assertEqual(self.read()["unread"], ["a"])

    def test_a_level_for_another_engine_is_refused(self):
        self.level.write_text(json.dumps({**PLAN, "engine": "unity"}), "utf-8")
        with self.assertRaisesRegex(ValueError, "not a level file for unreal"):
            self.tool.build(self.level)


if __name__ == "__main__":
    unittest.main()
