"""Renders a model from eight sides with Blender's Eevee, one picture after the other.

Start:  blender -b --factory-startup --python-exit-code 1 --python render_turntable.py --
        <model.blend|.glb|.fbx> --out <folder> [--views front,right] [--side 640]
        [--patience 20] [--dry-run] [--replace]
Needs:  Blender 5.0 or newer; a graphics card; preview.py, check_model.py and modelkit.py
        beside it
For metal, glass, glow and smooth shading, which preview.py cannot show. Ask before a long run:
it stops by itself when the first picture took longer than --patience seconds. --dry-run sets
everything up, checks that the model fits each picture, and renders nothing. Exit code 0: all
pictures made. 2: it could not, or stopped early.
"""

import argparse
import math
import sys
import time
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit
import preview

VIEW_ANGLE = math.radians(35)
SAMPLES = 32


def model_corners() -> list[Vector]:
    return [model.matrix_world @ Vector(corner) for model in bpy.context.scene.objects
            if model.type == "MESH" for corner in model.bound_box]


def set_up(side: int):
    """A plain bright room, one lamp, colors as painted. Returns the camera."""
    scene = bpy.context.scene
    engines = bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
    scene.render.engine = next(name for name in engines if name.startswith("BLENDER_EEVEE"))
    scene.eevee.taa_render_samples = SAMPLES
    scene.render.resolution_x = scene.render.resolution_y = side
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Room")
    background = scene.world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (0.8, 0.82, 0.85, 1)
    background.inputs["Strength"].default_value = 0.7
    lamp = bpy.data.objects.new("Lamp", bpy.data.lights.new("Lamp", "SUN"))
    lamp.data.energy = 2.5
    lamp.rotation_euler = (math.radians(45), 0, math.radians(-40))
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    camera.data.angle = VIEW_ANGLE
    for thing in (lamp, camera):
        scene.collection.objects.link(thing)
    scene.camera = camera
    return camera


def aim(camera, corners: list[Vector], view: str):
    """Far enough away that a ball around the model fits the picture from every side."""
    low, high = check_model.bounds(corners)
    middle, radius = (low + high) / 2, (high - low).length / 2
    toward = Vector(preview.VIEWS[view]).normalized()
    distance = 1.05 * radius / math.sin(VIEW_ANGLE / 2)
    camera.location = middle + toward * distance
    camera.rotation_euler = toward.to_track_quat("Z", "Y").to_euler()
    camera.data.clip_end = distance + 4 * radius
    bpy.context.view_layer.update()


def fits(camera, corners: list[Vector]) -> bool:
    places = [world_to_camera_view(bpy.context.scene, camera, corner) for corner in corners]
    return all(0 <= x <= 1 and 0 <= y <= 1 and z > 0 for x, y, z in places)


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="render_turntable.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--views", default=",".join(preview.VIEWS))
    parser.add_argument("--side", type=int, default=640)
    parser.add_argument("--patience", type=float, default=20, help="seconds for one picture")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--replace", action="store_true", help="write over older pictures")
    options = parser.parse_args(arguments)
    files = {view: options.out / f"{view}.png" for view in options.views.split(",")}
    if not files.keys() <= preview.VIEWS.keys():
        parser.error(f"--views takes {', '.join(preview.VIEWS)}")
    if not options.dry_run:
        kit.keep_files(files.values(), options.replace)
    check_model.open_model(options.model)
    check_model.drop_helpers()
    corners, camera = model_corners(), set_up(options.side)
    for view, file in files.items():
        aim(camera, corners, view)
        if not fits(camera, corners):
            print(f"render_turntable: {view}: the model does not fit the picture")
            return 2
        if options.dry_run:
            print(f"render_turntable: {view}: fits, nothing rendered")
        elif render(file) > options.patience:
            print("render_turntable: too slow on this computer, stopped after this picture")
            return 2
    return 0


def render(path: Path) -> float:
    """Seconds for one picture."""
    started = time.monotonic()
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    seconds = time.monotonic() - started
    print(f"render_turntable: {path} in {seconds:.1f} s")
    return seconds


if __name__ == "__main__":
    kit.run(main)
