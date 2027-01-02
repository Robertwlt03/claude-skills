"""Makes the detail levels of a model for an engine and compares each with the full model.

Start:  blender -b --factory-startup --python-exit-code 1 --python make_lods.py --
        <model.blend|.glb|.fbx> --engine unity|unreal|web --out <folder>
        [--levels 0.5,0.25] [--report <folder>] [--replace]
        or, for levels that were made by hand: <file with Crate_LOD0, Crate_LOD1 ...> --judge
Needs:  Blender 5.0 or newer; preview.py, check_model.py, modelkit.py and verdict.py beside it
Checks: fewer triangles at every level, the same outline from eight sides, colors or UVs in their
        place. Roblox and Godot make levels themselves and need no file.
Writes: unity, web: <name>_LODs with all levels; unreal: one <name>_LOD1, <name>_LOD2 ... each,
        as .blend, GLB and FBX into --out. levels.png, check-result.json and check.log into
        --report (default: checks/levels). Exit code 0: passed. 1: findings. 2: not run.
"""

import argparse
import math
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit
import preview
import verdict

LEVEL = re.compile(r"^(.+)_LOD(\d+)$")
# These are judgment.
LESS = 0.8  # a level has at most this share of the triangles of the one before
FAR = 0.015  # share of the picture that an outline may be off
OFF = 0.005  # share of the outline that may be further off than that
HOLE = 0.0005  # share of the outline that may be open inside
MOVED = 0.02  # of the picture's width that a point of the surface may slide
SLID = 0.05  # share of the surface that may slide further, or change its color
OTHER_COLOR = 0.1  # of full brightness
SIMPLE = 24  # triangles; a box has 12, a bent board 20
HOLD = 0.1  # how much harder points between two colors are to remove; tried on three models
FREE = "points inside one color"
NUMBER = "number in the full mesh"
WORTH = 500  # triangles; under this, levels save nothing that counts
SIDE = 256  # pixels of a compared outline
SWATCHES = 64  # pixels; a picture this low is a palette


@dataclass
class Surface:
    """The skin of one level: what it looks like, and which place of the picture lies where."""

    drawn: preview.Triangles
    uvs: np.ndarray | None  # n x 3 corners x 2; None for a palette or plain colors

    @property
    def areas(self) -> np.ndarray:
        a, b, c = self.drawn.points.transpose(1, 0, 2)
        return np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2


def surface_of(models: list) -> Surface:
    drawn = preview.triangles_of(models)
    images = [check_model.color_picture(slot.material) for model in models
              for slot in model.material_slots]
    if any(image and min(image.size) > SWATCHES for image in images):
        return Surface(drawn, np.concatenate([uvs_of(model) for model in models]))
    return Surface(drawn, None)


def uvs_of(model) -> np.ndarray:
    mesh = model.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    layer = mesh.uv_layers.active
    if not layer:
        return np.zeros((len(mesh.loop_triangles), 3, 2))
    places = np.array([corner.vector[:] for corner in layer.uv])
    return places[np.array([triangle.loops[:] for triangle in mesh.loop_triangles])]


# Making the levels


def visible_parts() -> list:
    """The parts a player sees, at rest. Collision parts stay in the file they came from."""
    check_model.drop_helpers()
    for model in bpy.context.scene.objects:
        if model.type == "ARMATURE":
            model.data.pose_position = "REST"
    bpy.context.view_layer.update()
    return [model for model in bpy.context.scene.objects if model.type == "MESH"]


def prepare(model, weld: bool):
    """Applies what shapes the mesh, except the bones, and closes the seams an import has cut."""
    bones = [modifier for modifier in model.modifiers if modifier.type == "ARMATURE"]
    for modifier in bones:
        modifier.show_viewport = False
    mesh = kit.evaluated_mesh(model)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if weld:
        check_model.weld(bm)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    model.data = mesh
    for modifier in [one for one in model.modifiers if one not in bones]:
        model.modifiers.remove(modifier)
    for modifier in bones:
        modifier.show_viewport = True


def reduce(model, share: float):
    """A copy with about this share of the triangles, still hanging on the same bones."""
    level = model.copy()
    bpy.context.scene.collection.objects.link(level)
    small, large = split_shells(model.data)
    by_color = surface_of([model]).uvs is None
    wanted = share * len(model.data.polygons) - len(small.polygons)
    level.data = large
    name_groups(level, model)
    if large.polygons:
        level.modifiers.clear()
        less = level.modifiers.new("Less", "DECIMATE")
        less.ratio = max(share / 2, wanted / len(large.polygons))
        if by_color:
            less.vertex_group = free_points(level).name
            less.vertex_group_factor = HOLD
        level.data = kit.evaluated_mesh(level)
        level.modifiers.clear()
        if by_color:
            level.vertex_groups.remove(level.vertex_groups[FREE])
    for modifier in model.modifiers:  # only the bones are left there
        level.modifiers.new(modifier.name, "ARMATURE").object = modifier.object
    level.data = joined(small, level.data)
    for material in model.data.materials:
        level.data.materials.append(material)
    name_groups(level, model)
    if by_color:
        color_like(model.data, level.data)
    shade_like(model.data, level.data)
    level.data.attributes.remove(level.data.attributes[NUMBER])
    return level


def free_points(model):
    """All points but those where two colors meet: on a straight post a ring of color costs the
    reducer nothing, so it would go first."""
    mesh, colors = model.data, defaultdict(set)
    layer = mesh.uv_layers.active
    for face in mesh.polygons:
        middle = sum((layer.uv[corner].vector for corner in face.loop_indices), Vector((0, 0))) \
            / len(face.vertices) if layer else Vector((0, 0))
        for corner in face.vertices:
            colors[corner].add((face.material_index, round(middle.x, 2), round(middle.y, 2)))
    free = model.vertex_groups.new(name=FREE)
    for corner, seen in colors.items():  # 0 would forbid it, and nothing could get smaller
        free.add([corner], 1.0 if len(seen) == 1 else 0.1, "REPLACE")
    return free


def name_groups(level, model):
    """A new mesh knows the weights of its points, but not the names of the bones."""
    for group in model.vertex_groups[len(level.vertex_groups):]:
        level.vertex_groups.new(name=group.name)


def split_shells(mesh) -> tuple:
    """Two meshes: shells that are simple already, such as boxes, and the rest. A reducer takes a
    corner from a box and leaves a splinter. Each face remembers its number in the full mesh."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    number = bm.faces.layers.int.new(NUMBER)
    for face in bm.faces:
        face[number] = face.index
    waiting, simple = set(bm.faces), set()
    while waiting:
        shell = check_model.grow_shell(waiting)
        simple |= {face.index for face in shell} if len(shell) <= SIMPLE else set()
    every = set(range(len(bm.faces)))
    parts = without(bm, every - simple), without(bm, simple)
    bm.free()
    return parts


def without(bm, numbers: set) -> bpy.types.Mesh:
    rest = bm.copy()
    rest.faces.ensure_lookup_table()
    bmesh.ops.delete(rest, geom=[rest.faces[number] for number in numbers], context="FACES")
    mesh = bpy.data.meshes.new("Level")
    rest.to_mesh(mesh)
    rest.free()
    return mesh


def joined(small, large) -> bpy.types.Mesh:
    bm = bmesh.new()
    bm.from_mesh(large)
    bm.from_mesh(small)
    bm.to_mesh(large)
    bm.free()
    large.validate()  # a thin shell may have folded into two faces on the same corners
    return large


def color_like(full, mesh):
    """The reducer mixes the places of two swatches, which gives a third color. So each face that
    is left gets back the swatch it had."""
    before, after = full.uv_layers.active, mesh.uv_layers.active
    for face, number in zip(mesh.polygons, mesh.attributes[NUMBER].data, strict=True):
        if not before:
            return
        corners = full.polygons[number.value].loop_indices
        for new_corner, old_corner in zip(face.loop_indices, corners, strict=True):
            after.uv[new_corner].vector = before.uv[old_corner].vector


def shade_like(full, mesh):
    """Flat stays flat; otherwise the same rule as in the kit: sharp from 30 degrees on."""
    faces = np.array([normal.vector[:] for normal in full.polygon_normals])
    corners = np.array([normal.vector[:] for normal in full.corner_normals])
    owners = np.array([corner for face in full.polygons for corner in [face.index] * 3])
    is_flat = np.abs(corners - faces[owners]).max() < 1e-3
    if "custom_normal" in mesh.attributes:
        mesh.attributes.remove(mesh.attributes["custom_normal"])
    if is_flat:
        mesh.shade_flat()
        return
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(30))


def make_levels(models: list, shares: list[float]) -> list[list]:
    """Level 0 first. Each level comes from the full model, so errors do not add up."""
    levels = [models, *([reduce(model, share) for model in models] for share in shares)]
    for level, model in ((level, model) for level in levels[1:] for model in level):
        if model.parent in models:  # a knob hangs on the door of its own level
            model.parent = level[models.index(model.parent)]
    return levels


def write_levels(levels: list[list], options):
    """One file for Unity and the web; one file per level for Unreal, which takes them singly."""
    name = options.model.stem
    rigs = [one for one in bpy.context.scene.objects if one.type == "ARMATURE"]
    names = [model.name for model in levels[0]]
    for number, level in enumerate(levels):
        give_names(level, [f"{part}_LOD{number}" for part in names])
    if options.engine != "unreal":
        group = bpy.data.objects.new(name if name not in names else f"{name}_Levels", None)
        bpy.context.scene.collection.objects.link(group)
        for model in (one for one in sum(levels, []) if not one.parent):
            model.parent = group
        kit.export([*sum(levels, []), *rigs, group], options.out, f"{name}_LODs")
        return
    for number, level in enumerate(levels[1:], start=1):
        give_names(level, names)  # the mesh is in the engine under this name already
        kit.export([*level, *rigs], options.out, f"{name}_LOD{number}")
        give_names(level, [f"{part}_LOD{number}" for part in names])


def give_names(level: list, names: list[str]):
    for model, name in zip(level, names, strict=True):
        model.name = name


def find_levels() -> list[list]:
    """Levels that are in the file already, by their names."""
    levels = {}
    for model in bpy.context.scene.objects:
        match = LEVEL.match(model.name) if model.type == "MESH" else None
        if match:
            levels.setdefault(int(match[2]), []).append(model)
    if sorted(levels) != list(range(len(levels))) or len(levels) < 2:
        kit.stop("needs parts called <name>_LOD0, <name>_LOD1 and so on, without a gap")
    return [levels[number] for number in sorted(levels)]


# Comparing them


def triangle_faults(counts: list[int], full: list) -> list[str]:
    faults = []
    for number, (before, now) in enumerate(zip(counts, counts[1:], strict=False), start=1):
        if now <= LESS * before:
            continue
        kept = sum(len(split_shells(model.data)[0].loop_triangles) for model in full)
        cure = "give a smaller share" if kept <= LESS * before else (
            f"a smaller share does not help: {kept} of them are simple shells such as boxes, "
            "which stay whole; leave some out in the build script")
        faults.append(f"level {number} has {now} triangles, the one before {before}; {cure}")
    return faults


def judge(levels: list[list], surfaces: list[Surface], found: verdict.Findings):
    full = surfaces[0]
    counts = [len(surface.drawn.points) for surface in surfaces]
    found.check("triangles", triangle_faults(counts, levels[0]))
    full_views = views_of(full.drawn, full.drawn)
    for number, level in enumerate(surfaces[1:], start=1):
        views = views_of(level.drawn, full.drawn)
        found.check(f"outline of level {number}", outline_faults(full_views, views))
        by_color = full.uvs is None or level.uvs is None
        found.check(f"surface of level {number}", color_faults(full_views, views)
                    if by_color else surface_faults(full, level))
    found.notes.append(f"triangles: {', '.join(map(str, counts))}")


def views_of(drawn: preview.Triangles, full: preview.Triangles) -> dict:
    """(colors without the lamp, filled?) from every side, at the scale of the full model."""
    return {view: preview.draw(drawn, view, SIDE, framed=full, lit=False)
            for view in preview.VIEWS}


def outline_faults(full: dict, level: dict) -> list[str]:
    faults = []
    for view, (_, before) in full.items():
        now = level[view][1]
        reach = round(FAR * SIDE)
        off = (before & ~widened(now, reach)).sum() + (now & ~widened(before, reach)).sum()
        if off > OFF * before.sum():
            faults.append(f"{view}: {off / before.sum():.1%} of the outline is off by more than "
                          f"{FAR:.1%} of the picture")
        inner = ~widened(~before, reach)
        if (inner & ~now).sum() > HOLE * before.sum():
            faults.append(f"{view}: one looks through a hole that the full model does not have")
    return faults


def widened(filled: np.ndarray, reach: int) -> np.ndarray:
    for axis in (0, 1):
        spread = filled.copy()
        for step in range(1, reach + 1):
            spread |= np.roll(filled, step, axis) | np.roll(filled, -step, axis)
        filled = spread
    return filled


def color_faults(full: dict, level: dict) -> list[str]:
    """Each point must find its color close by. So a border may move a little,
    but no hole, no beam pushed through the roof and no lost eye passes."""
    faults = []
    for view, (before, filled) in full.items():
        now = level[view][0]
        reach = range(-round(FAR * SIDE), round(FAR * SIDE) + 1, 2)
        wrong = np.full(filled.shape, np.inf)
        for step in ((up, right) for up in reach for right in reach):
            wrong = np.minimum(wrong, np.abs(before - np.roll(now, step, (0, 1))).max(axis=2))
        share = (wrong[filled] > OTHER_COLOR).mean()
        if share > SLID:
            faults.append(f"{view}: {share:.0%} of what one sees has another color")
    return faults


def surface_faults(full: Surface, level: Surface) -> list[str]:
    """Looks up the middle of every face of the level on the full model: does the same place of
    the picture lie there?"""
    points = full.drawn.points
    tree = BVHTree.FromPolygons(points.reshape(-1, 3).tolist(),
                                np.arange(len(points) * 3).reshape(-1, 3).tolist())
    slack = 1e-4 * np.linalg.norm(np.ptp(points, axis=(0, 1)))
    areas, slid = level.areas, 0.0
    for middle, uv, area in zip(level.drawn.points.mean(axis=1), level.uvs.mean(axis=1), areas,
                                strict=True):
        *_, distance = tree.find_nearest(middle.tolist())
        near = [hit[2] for hit in tree.find_nearest_range(middle.tolist(), distance + slack)]
        if min(np.linalg.norm(uv - uv_at(full, one, middle)) for one in near) > MOVED:
            slid += area
    share = slid / areas.sum()
    return [f"{share:.0%} of the surface shows another place of its picture"] \
        if share > SLID else []


def uv_at(full: Surface, face: int, place: np.ndarray) -> np.ndarray:
    corners, uvs = full.drawn.points[face], full.uvs[face]
    return np.array(barycentric_transform(
        Vector(place), *map(Vector, corners), *(Vector((*uv, 0)) for uv in uvs)))[:2]


def draw_levels(surfaces: list[Surface]) -> np.ndarray:
    """One row per level, seen from four sides."""
    views = ("high-front", "front", "right", "high-back")
    return preview.sheet([preview.draw(surface.drawn, view, 320, framed=surfaces[0].drawn)[0]
                          for surface in surfaces for view in views])


def shares(text: str) -> list[float]:
    numbers = [float(value) for value in text.split(",")]
    if not all(0 < low < high <= 1 for high, low in zip([1.0, *numbers], numbers, strict=False)):
        raise argparse.ArgumentTypeError("give falling shares between 0 and 1, such as 0.5,0.25")
    return numbers


def parse(arguments: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="make_lods.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("--engine", choices=("unity", "unreal", "web"))
    parser.add_argument("--out", type=Path, help="folder for the levels")
    parser.add_argument("--levels", type=shares, default=[0.5, 0.25],
                        help="share of the triangles of the full model, one for each level")
    parser.add_argument("--judge", action="store_true", help="only compare levels in the file")
    parser.add_argument("--report", type=Path, default=Path("checks/levels"))
    parser.add_argument("--replace", action="store_true", help="write over files of that name")
    options = parser.parse_args(arguments)
    if not options.judge and not (options.engine and options.out):
        parser.error("give --engine and --out, or --judge for a file that holds levels")
    return options


def main(arguments: list[str]) -> int:
    options = parse(arguments)
    picture = options.report / "levels.png"
    kit.keep_files([picture], options.replace)
    verdict.clear_result(options.report)
    picture.unlink(missing_ok=True)
    kit.SESSION.replace = options.replace
    check_model.open_model(options.model)
    found = verdict.Findings()
    if options.judge:
        levels = find_levels()
    else:
        models = visible_parts()
        for model in models:
            prepare(model, options.model.suffix.lower() != ".blend")
        levels = make_levels(models, options.levels)
    missing = check_model.unreadable_pictures(levels[0])
    if missing:
        found.not_run.append(f"colors: picture missing: {', '.join(missing)}")
    surfaces = [surface_of(level) for level in levels]
    judge(levels, surfaces, found)
    if len(surfaces[0].drawn.points) < WORTH:
        found.notes.append(f"a model under {WORTH} triangles hardly needs levels")
    if not options.judge:
        options.out.mkdir(parents=True, exist_ok=True)
        write_levels(levels, options)
    preview.save(draw_levels(surfaces), picture)
    found.notes.append(f"look at {picture}: one row for each level, the full model first")
    return verdict.report("make_lods", f"{len(levels)} levels", found, options.report)


if __name__ == "__main__":
    kit.run(main)
