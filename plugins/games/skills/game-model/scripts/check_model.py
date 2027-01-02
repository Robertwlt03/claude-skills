"""Checks a game model by its numbers: 23 checks on the built scene or on the exported file.

Start:  blender -b --factory-startup --python-exit-code 1 --python check_model.py --
        <model.blend|.glb|.gltf|.fbx> --engine roblox|unity|unreal|godot|web
        [--size 5.4] [--triangles 2500] [--origin bottom|center|ground|<part>] [--symmetric X,Y]
        [--front <part or bone>] [--allow open:Leaves] [--json report.json] [--same-as report.json]
        [--profile roblox-avatar|roblox-rigid|roblox-layered] [--worn hat:normal] [--replace]
Needs:  Blender 5.0 or newer; modelkit.py and roblox_worn.py beside it; it makes no pictures
        and no network calls
Run it on the .blend first and write a report with --json; then run it on the exported file with
--same-as and that report. Exit code 0: all passed. 1: findings. 2: the check itself failed,
for example on a file that is no model.
Collision parts and detail levels named for the engine are left out and listed; model-manifest.mjs
checks them in the exported file.
Without the option it needs, a check is listed as skipped, never as passed. It cannot see whether
a model looks good.
"""

import argparse
import json
import math
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cached_property
from itertools import chain, product
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import modelkit as kit
import roblox_worn


@dataclass(frozen=True)
class Engine:
    """What an engine takes. None means: no official limit, use --triangles for your budget."""

    triangles_per_mesh: int | None
    materials_per_mesh: int | None
    uv_sets: int | None
    uvs_inside_unit_square: bool
    large_faces_allowed: bool
    picture_side: int | None  # pixels
    root_may_carry_weights: bool
    name_endings: tuple[str, ...]  # endings the importer acts on
    helper: str = r"(?!)"  # names of parts nobody sees beside the model; nothing by default


# Read on 2026-12-29. Roblox: create.roblox.com/docs/art/modeling/specifications and
# /texture-specifications. Godot: "Node type customization" and "Model export considerations".
ENGINES = {
    "roblox": Engine(20_000, 1, 1, True, False, 4096, False, ("_innercage", "_outercage", "_att")),
    "unity": Engine(None, None, None, False, True, None, True, (), r"_LOD[1-9]\d*$"),
    # dev.epicgames.com, "FBX Static Mesh Pipeline", 5.9: triangulate before the import
    "unreal": Engine(None, None, None, False, False, None, True, (),
                     r"^(UBX|UCP|USP|UCX)_|_LOD[1-9]\d*$"),
    "godot": Engine(None, None, None, False, False, None, True,
                    tuple(mark + word for mark in "-_$" for word in (
                        "col", "convcol", "colonly", "convcolonly", "noimp", "rigid", "navmesh",
                        "occ", "occonly", "vehicle", "wheel")),
                    r"(?i)[-_$](convcolonly|colonly|navmesh|occonly)$"),
    "web": Engine(None, None, None, False, True, None, True, (), r"_LOD[1-9]\d*$"),
}
INFLUENCES = 4  # works in all five engines; more needs settings and costs speed
COLOR_LAYERS = 1  # glTF multiplies the first with the material, further ones are dead weight
WEIGHT_SUM_ERROR = 0.01
SIZE_ERROR = 0.05
ORIGIN_ERROR = 0.02  # these four are shares of the model's diagonal
MIRROR_ERROR = 0.01
CONTACT_GAP = 0.002  # a wider gap shows
SAME_PLACE = 1e-5
EXPORT_ERROR = 0.01  # size before and after export
NO_AREA = 1e-10  # share of the squared diagonal
SAME_PLANE = 0.9999  # cosine between two normals
COLOR_INPUTS = ("Base Color", "Emission Color", "Specular Tint", "Coat Tint", "Sheen Tint")
RAYS = ((0.36, 0.48, 0.8), (-0.64, 0.6, 0.48), (0.48, -0.8, -0.36))  # of length 1, no face's way
DEFAULT_NAME = re.compile(
    r"^(cube|sphere|icosphere|cylinder|cone|plane|torus|circle|grid|suzanne|mesh|object|empty)"
    r"([._ ]?\d+)?$", re.IGNORECASE)


@dataclass
class Part:
    """One mesh object in its rest pose, with modifiers applied, in world space."""

    model: bpy.types.Object
    bm: bmesh.types.BMesh
    shells: list = field(default_factory=list)  # lists of faces that hang together by edges

    @property
    def name(self) -> str:
        return self.model.name


@dataclass(eq=False)
class Shell:
    part: Part
    faces: list
    tree: BVHTree
    low: Vector
    high: Vector

    @cached_property
    def closed(self) -> bool:
        return is_closed(self.faces)


@dataclass
class Context:
    engine: Engine
    options: argparse.Namespace
    parts: list[Part]
    rigs: list
    low: Vector
    high: Vector
    imported: bool
    helpers: list[str]

    @property
    def diagonal(self) -> float:
        return (self.high - self.low).length


class Skipped(Exception):
    """Raised by a check that lacks what it needs; its text says what."""


def at(point) -> str:
    return "at (" + ", ".join(f"{value:.3f}" for value in point) + ")"


def report_places(part: Part, elements, what: str) -> list[str]:
    """One finding for all bad elements of a part: how many, and where the first one is."""
    elements = list(elements)
    if not elements:
        return []
    first = elements[0]
    if isinstance(first, bmesh.types.BMVert):
        place = first.co
    else:
        place = sum((vert.co for vert in first.verts), Vector()) / len(first.verts)
    return [f"{part.name}: {len(elements)} {what}, first {at(place)}"]


def for_each_part(check):
    """Turns a check of one part into a check of the whole model."""
    def whole(context: Context) -> list[str]:
        return [finding for part in context.parts for finding in check(context, part)]
    return whole


# Geometry of each mesh


def triangle_count(part: Part) -> int:
    return sum(len(face.verts) - 2 for face in part.bm.faces)


def check_triangles(context: Context) -> list[str]:
    limit, budget = context.engine.triangles_per_mesh, context.options.triangles
    counts = {part.name: triangle_count(part) for part in context.parts}
    findings = [f"{name}: no triangles at all" for name, count in counts.items() if not count]
    if limit:
        findings += [f"{name}: {count} triangles, the engine takes {limit} per mesh"
                     for name, count in counts.items() if count > limit]
    total = sum(counts.values())
    if budget and total > budget:
        findings.append(f"whole model: {total} triangles, the budget is {budget}")
    return findings


def check_loose(_, part: Part) -> list[str]:
    lonely_edges = [edge for edge in part.bm.edges if not edge.link_faces]
    lonely_points = [vert for vert in part.bm.verts if not vert.link_edges]
    return [*report_places(part, lonely_edges, "edges without a face"),
            *report_places(part, lonely_points, "loose points")]


def check_open(context: Context, part: Part) -> list[str]:
    """After import equal corners of touching shells are welded, so 4 faces may share an edge."""
    open_edges = [edge for edge in part.bm.edges if len(edge.link_faces) == 1]
    crowded = [edge for edge in part.bm.edges if len(edge.link_faces) > 2
               and not (context.imported and len(edge.link_faces) % 2 == 0)]
    return [*report_places(part, open_edges, "open edges (a hole)"),
            *report_places(part, crowded, "edges with more than two faces")]


def check_normals(_, part: Part) -> list[str]:
    twisted = [edge for edge in part.bm.edges
               if len(edge.link_faces) == 2 and not edge.is_contiguous]
    findings = report_places(part, twisted, "edges between faces that look opposite ways")
    inside_out = [faces for faces in part.shells if is_closed(faces) and volume(faces) < 0]
    if inside_out and not twisted:
        place = inside_out[0][0].calc_center_median()
        findings.append(f"{part.name}: {len(inside_out)} shells inside out, first {at(place)}")
    return findings


def is_closed(faces) -> bool:
    return all(len(edge.link_faces) > 1 for face in faces for edge in face.edges)


def volume(faces) -> float:
    """Three times the signed volume; measured from the first corner, so that it stays exact."""
    origin = faces[0].verts[0].co
    return sum(face.calc_area() * face.normal.dot(face.verts[0].co - origin) for face in faces)


def check_zero_area(context: Context, part: Part) -> list[str]:
    smallest = NO_AREA * context.diagonal ** 2
    empty = [face for face in part.bm.faces if face.calc_area() <= smallest]
    return report_places(part, empty, "faces without area")


def check_large_faces(context: Context, part: Part) -> list[str]:
    if context.engine.large_faces_allowed:
        raise Skipped("this engine's importer cuts faces with 5 or more corners itself")
    large = [face for face in part.bm.faces if len(face.verts) > 4]
    return report_places(part, large, "faces with 5 or more corners")


def check_doubles(context: Context, part: Part) -> list[str]:
    """Two points in one place are fine only when they belong to two closed shells that touch."""
    if context.imported:
        raise Skipped("export files split points on purpose; check the .blend")
    shell_of = {vert: number for number, faces in enumerate(part.shells)
                for face in faces for vert in face.verts}
    pairs = bmesh.ops.find_doubles(
        part.bm, verts=part.bm.verts[:], dist=SAME_PLACE * context.diagonal)["targetmap"]
    double = [one for one, other in pairs.items()
              if shell_of.get(one) == shell_of.get(other) or one.is_boundary or other.is_boundary]
    return report_places(part, double, "double points")


def check_self_crossing(_, part: Part) -> list[str]:
    crossing = []
    for faces in part.shells:
        tree = tree_of(faces)
        crossing += [faces[one] for one, other in tree.overlap(tree)
                     if one < other and not share_corner(faces[one], faces[other])]
    return report_places(part, crossing, "faces that cut through their own shell")


def share_corner(one, other) -> bool:
    return bool(set(one.verts) & set(other.verts))


def tree_of(faces) -> BVHTree:
    corners = dict.fromkeys(vert for face in faces for vert in face.verts)
    numbers = {vert: number for number, vert in enumerate(corners)}
    return BVHTree.FromPolygons([vert.co.copy() for vert in corners],
                                [[numbers[vert] for vert in face.verts] for face in faces])


# The assembled model


def all_shells(context: Context) -> list[Shell]:
    shells = []
    for part, faces in ((part, faces) for part in context.parts for faces in part.shells):
        corners = [vert.co for face in faces for vert in face.verts]
        low, high = bounds(corners)
        shells.append(Shell(part, faces, tree_of(faces), low, high))
    return shells


def check_floating(context: Context) -> list[str]:
    """From the largest shell, everything that touches or enters is reached; the rest floats."""
    waiting = all_shells(context)
    if not waiting:
        raise Skipped("no faces")
    gap = CONTACT_GAP * context.diagonal
    lows, highs = (np.array(ends) for ends in zip(*((s.low, s.high) for s in waiting), strict=True))
    first = int(np.linalg.norm(highs - lows, axis=1).argmax())
    apart = np.arange(len(waiting)) != first
    reached = [first]
    while reached:
        current = reached.pop()
        close = (lows <= highs[current] + gap) & (highs >= lows[current] - gap)
        touching = [number for number in np.flatnonzero(close.all(axis=1) & apart)
                    if touch(waiting[current], waiting[number], gap)]
        apart[touching] = False
        reached += touching
    waiting = [waiting[number] for number in np.flatnonzero(apart)]
    return [f"{shell.part.name}: a piece with {len(shell.faces)} faces floats "
            f"{at((shell.low + shell.high) / 2)}" for shell in waiting]


def touch(one: Shell, other: Shell, gap: float) -> bool:
    return bool(one.tree.overlap(other.tree)) or near(one, other, gap) or near(other, one, gap)


def near(one: Shell, other: Shell, gap: float) -> bool:
    """A corner of one lies on the surface of the other, or inside it."""
    for corner in {vert for face in one.faces for vert in face.verts}:
        *_, distance = other.tree.find_nearest(corner.co)
        if distance <= gap or other.closed and inside(other, corner.co, gap / 100):
            return True
    return False


def inside(shell: Shell, point: Vector, step: float) -> bool:
    """Two of three rays leave through an odd number of faces. The side of the nearest face is no
    proof: beside a sharp tip a point lies behind one of its faces and is still outside."""
    if any(not low <= value <= high for low, value, high
           in zip(shell.low, point, shell.high, strict=True)):
        return False
    return sum(crossings(shell, point, Vector(ray), step) % 2 for ray in RAYS) >= 2


def crossings(shell: Shell, start: Vector, ray: Vector, step: float) -> int:
    for count in range(len(shell.faces)):
        place, *_ = shell.tree.ray_cast(start, ray)
        if place is None:
            return count
        start = place + ray * step
    return len(shell.faces)


def check_z_fighting(context: Context) -> list[str]:
    """Faces of two shells in one plane that look the same way flicker. Faces that look at each
    other, such as a crate on a floor, are hidden and fine."""
    shells = all_shells(context)
    planes = defaultdict(list)
    for number, shell in enumerate(shells if len(shells) > 1 else []):
        for face in shell.faces:
            sort_into_planes(planes, number, face, context.diagonal)
    found = {}
    for (*direction, _), group in planes.items():
        if len({number for number, _ in group}) > 1:
            search_plane(group, max(range(3), key=lambda axis: abs(direction[axis])), found)
    return [f"{shells[one].part.name} and {shells[other].part.name}: faces in the same plane, "
            f"near {at(face.calc_center_median())}" for (one, other), face in sorted(
                found.items(), key=lambda entry: entry[0])]


def sort_into_planes(planes, number: int, face, diagonal: float):
    """A value near a rounding border goes into both neighbors, so that no pair is missed."""
    distance = face.normal.dot(face.verts[0].co) / diagonal
    values = [(value * 200) for value in face.normal] + [distance * 5000]
    for key in product(*({round(value - 0.1), round(value + 0.1)} for value in values)):
        planes[key].append((number, face))


def search_plane(group: list, dropped: int, found: dict):
    """Compares only faces that lie near each other. Every face is entered in a grid whose cells
    are as wide as the face itself, large faces first; a smaller face looks into its own grid and
    into all coarser ones. So the work grows with the number of faces, not with its square."""
    boxes = [(*flat_box(face, dropped), number, face) for number, face in group]
    boxes.sort(key=lambda box: -box[2])
    grids = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for low, high, width, number, face in boxes:
        near_by = (grid.get(cell, {}) for cell_width, grid in grids.items()
                   for cell in cells(low, high, cell_width))
        for cell in near_by:
            look_into(cell, number, face, found)
        for cell in cells(low, high, width):
            grids[width][cell][number].append(face)


def flat_box(face, dropped: int) -> tuple:
    """Low and high corner without one axis, and the next power of two above its longer side."""
    places = [[value for axis, value in enumerate(vert.co) if axis != dropped]
              for vert in face.verts]
    low, high = ([end(values) for values in zip(*places, strict=True)] for end in (min, max))
    longer = max(high[0] - low[0], high[1] - low[1], 1e-9)
    return low, high, 2.0 ** math.ceil(math.log2(longer))


def cells(low, high, width: float):
    return product(*(range(math.floor(start / width), math.floor(end / width) + 1)
                     for start, end in zip(low, high, strict=True)))


def look_into(cell: dict, number: int, face, found: dict):
    for other, faces in cell.items():
        pair = min(number, other), max(number, other)
        if number == other or pair in found:
            continue
        if any(overlap_in_plane(face, other_face) for other_face in faces):
            found[pair] = face


def overlap_in_plane(one, other) -> bool:
    """Both faces flattened; they overlap when no edge direction separates them."""
    if one.normal.dot(other.normal) < SAME_PLANE:
        return False
    across = (one.verts[1].co - one.verts[0].co).normalized()
    up = one.normal.cross(across)
    origin = one.verts[0].co
    flat = [[((v.co - origin).dot(across), (v.co - origin).dot(up)) for v in face.verts]
            for face in (one, other)]
    size = math.sqrt(min(one.calc_area(), other.calc_area()))
    return not any(separates(edge, flat, size * 0.01) for shape in flat
                   for edge in zip(shape, shape[1:] + shape[:1], strict=True))


def separates(edge, shapes, margin: float) -> bool:
    (x0, y0), (x1, y1) = edge
    length = math.hypot(x1 - x0, y1 - y0) or 1.0
    normal = ((y1 - y0) / length, (x0 - x1) / length)
    first, second = ([x * normal[0] + y * normal[1] for x, y in shape] for shape in shapes)
    return max(first) <= min(second) + margin or max(second) <= min(first) + margin


def check_symmetry(context: Context) -> list[str]:
    if not context.options.symmetric:
        raise Skipped("--symmetric not given")
    points = [vert.co for part in context.parts for vert in part.bm.verts]
    tree = KDTree(len(points))
    for number, point in enumerate(points):
        tree.insert(point, number)
    tree.balance()
    findings = []
    for axis in context.options.symmetric:
        worst, place = max((mirror_distance(tree, point, axis), tuple(point)) for point in points)
        if worst > MIRROR_ERROR * context.diagonal:
            findings.append(f"whole model: not symmetric across {axis}=0, "
                            f"off by {worst:.4f} {at(place)}")
    return findings


def mirror_distance(tree: KDTree, point: Vector, axis: str) -> float:
    mirrored = point.copy()
    mirrored["XYZ".index(axis)] *= -1
    return tree.find(mirrored)[2]


# Size, place and direction


def check_transforms(context: Context) -> list[str]:
    findings = []
    for model in [*(part.model for part in context.parts), *context.rigs]:
        _, rotation, scale = model.matrix_world.decompose()
        if any(abs(value - 1) > 1e-4 for value in scale):
            findings.append(f"{model.name}: scale {tuple(round(v, 4) for v in scale)} not applied")
        turned = rotation.angle > 1e-3 and not context.options.model.suffix.lower() == ".fbx"
        if turned:  # Blender's FBX import turns objects to stand upright; that is no fault
            findings.append(f"{model.name}: turned by {math.degrees(rotation.angle):.1f} degrees")
    return findings


def check_size(context: Context) -> list[str]:
    if not context.options.size:
        raise Skipped("--size not given")
    size = context.high - context.low
    wanted = context.options.size
    pairs = (zip("XYZ", size, wanted, strict=True) if len(wanted) == 3
             else [("largest side", max(size), wanted[0])])
    return [f"{name}: {is_now:.3f} units, wanted {should:.3f}" for name, is_now, should in pairs
            if abs(is_now - should) > SIZE_ERROR * should]


def check_origin(context: Context) -> list[str]:
    wanted, allowed = context.options.origin, ORIGIN_ERROR * context.diagonal
    if not wanted:
        raise Skipped("--origin not given")
    low, high = context.low, context.high
    target = (low + high) / 2
    if wanted == "bottom":
        target.z = low.z
    elif wanted == "ground":  # between the feet, wherever a tail or a branch reaches
        target = Vector((min(max(low.x, 0), high.x), min(max(low.y, 0), high.y), low.z))
    elif wanted != "center":
        target = center_of(context, wanted)
    findings = []
    if target.length > allowed:
        findings.append(f"whole model: the origin is {target.length:.3f} units away from "
                        f"{wanted} {at(target)}")
    only = context.parts[0].model
    if len(context.parts) == 1 and only.matrix_world.translation.length > allowed:
        findings.append(f"{only.name}: its own origin is not the scene's origin")
    return findings


def center_of(context: Context, name: str) -> Vector:
    """The center of a part, or the head of a bone."""
    for part in context.parts:
        if part.name == name:
            low, high = bounds(vert.co for vert in part.bm.verts)
            return (low + high) / 2
    for rig in context.rigs:
        if name in rig.data.bones:
            return rig.matrix_world @ rig.data.bones[name].head_local
    raise LookupError(f"no part or bone is called {name}")


def check_front(context: Context) -> list[str]:
    """The front is -Y in Blender: glTF turns it into +Z, the front of an asset."""
    if not context.options.front:
        raise Skipped("--front not given")
    middle = (context.low + context.high) / 2
    offset = center_of(context, context.options.front) - middle
    if -offset.y > abs(offset.x) and -offset.y > ORIGIN_ERROR * context.diagonal:
        return []
    return [f"{context.options.front}: should lie toward -Y from the middle, it lies "
            f"{offset.x:.3f} in X and {offset.y:.3f} in Y"]


# Surface, names and bones


def pictures(material) -> list:
    if not material or not material.node_tree:
        return []
    return [node.image for node in material.node_tree.nodes if node.type == "TEX_IMAGE"]


def is_missing(image) -> bool:
    return image is None or not (image.has_data or image.packed_file or min(image.size))


def unreadable_pictures(models) -> list[str]:
    """Color pictures that are not there. What is drawn then has made-up colors."""
    images = {color_picture(slot.material) for model in models for slot in model.material_slots}
    return sorted(image.name for image in images - {None} if is_missing(image))


def pictures_by_use(material):
    """Each picture that reaches the surface, with the input it ends in."""
    nodes = material.node_tree.nodes if material and material.node_tree else []
    for node in nodes:
        for socket in node.inputs if node.type == "BSDF_PRINCIPLED" else ():
            yield from pictures_behind(socket, socket.name)


def pictures_behind(socket, use: str):
    """Follows the wires back. What only steers a mixture is data, whatever the mixture is for."""
    use = "Factor" if socket.name in ("Factor", "Fac") else use
    for link in socket.links:
        if link.from_node.type != "TEX_IMAGE":
            yield from chain.from_iterable(pictures_behind(before, use)
                                           for before in link.from_node.inputs)
        elif link.from_node.image and link.from_socket.name != "Alpha":
            yield use, link.from_node.image


def color_picture(material):
    """The picture that gives a material its color, or None."""
    return next((image for use, image in pictures_by_use(material) if use == "Base Color"), None)


def used_materials(part: Part) -> list:
    slots = [slot.material for slot in part.model.material_slots]
    used = {face.material_index for face in part.bm.faces}
    return [slots[number] if number < len(slots) else None for number in sorted(used)]


def check_materials(context: Context, part: Part) -> list[str]:
    materials, limit = used_materials(part), context.engine.materials_per_mesh
    findings = [f"{part.name}: faces without a material"] if None in materials else []
    if limit and len(materials) > limit:
        findings.append(f"{part.name}: {len(materials)} materials, the engine takes {limit}")
    return findings


def check_pictures(context: Context) -> list[str]:
    limit, findings = context.engine.picture_side, []
    used = {material for part in context.parts for material in used_materials(part)} - {None}
    for material, image in ((one, image) for one in used for image in pictures(one)):
        if is_missing(image):
            name = image.filepath if image else "no picture chosen"
            findings.append(f"{material.name}: picture missing ({name})")
        elif limit and max(image.size) > limit:
            findings.append(f"{image.name}: {tuple(image.size)} pixels, the engine takes {limit}")
    return findings


def check_color_space(context: Context) -> list[str]:
    """Roughness read as a color shines too much, a normal map read as a color bends the light."""
    if context.options.model.suffix.lower() == ".fbx":
        raise Skipped("an FBX does not say it; look at the import settings of each picture")
    used = {material for part in context.parts for material in used_materials(part)} - {None}
    wrong = {(image.name, use, image.colorspace_settings.name) for material in used
             for use, image in pictures_by_use(material)
             if image.colorspace_settings.is_data == (use in COLOR_INPUTS)}
    return [f"{name}: gives {use}, but is marked as {space}" for name, use, space in sorted(wrong)]


def check_uvs(context: Context, part: Part) -> list[str]:
    layers, limit = part.bm.loops.layers.uv, context.engine.uv_sets
    textured = any(pictures(material) for material in used_materials(part))
    if not layers and not textured:
        return []
    if not layers:
        return [f"{part.name}: has a picture but no UVs"]
    findings = []
    if limit and len(layers) > limit:
        findings.append(f"{part.name}: {len(layers)} UV sets, the engine takes {limit}")
    uv = layers.active or layers[0]
    corners = {face: [corner[uv].uv for corner in face.loops] for face in part.bm.faces}
    if textured:
        pointless = [face for face, places in corners.items() if uv_area(places) < 1e-12]
        findings += report_places(part, pointless, "faces without UV area")
    if context.engine.uvs_inside_unit_square:
        outside = [face for face, places in corners.items()
                   if any(not -1e-4 <= value <= 1.0001 for place in places for value in place)]
        findings += report_places(part, outside, "faces with UVs outside 0 to 1")
    return findings


def uv_area(places) -> float:
    return abs(sum(one.cross(other) for one, other
                   in zip(places, places[1:] + places[:1], strict=True))) / 2


def check_color_layers(_, part: Part) -> list[str]:
    count = len(part.model.data.color_attributes)
    if count > COLOR_LAYERS:
        return [f"{part.name}: {count} vertex color layers; export writes all, engines read one"]
    return []


def check_names(context: Context) -> list[str]:
    names = [part.name for part in context.parts] + [rig.name for rig in context.rigs]
    names += [bone.name for rig in context.rigs for bone in rig.data.bones]
    findings = [f"{name}: a default name says nothing" for name in names
                if DEFAULT_NAME.match(name)]
    findings += [f"{name}: a dot in a name gets changed on import" for name in names if "." in name]
    findings += [f"{name}: the importer acts on this ending" for name in names
                 if name.lower().endswith(context.engine.name_endings)]
    findings += [f"{name}: used {count} times when case is ignored" for name, count
                 in Counter(name.lower() for name in names).items() if count > 1]
    return findings


def rig_of(part: Part):
    return next((modifier.object for modifier in part.model.modifiers
                 if modifier.type == "ARMATURE" and modifier.object), None)


def check_weights(context: Context) -> list[str]:
    if not context.rigs:
        raise Skipped("no bones")
    return [finding for part in context.parts for finding in check_part_weights(context, part)]


def check_part_weights(context: Context, part: Part) -> list[str]:
    rig = rig_of(part)
    if not rig:
        on_a_bone = part.model.parent_type == "BONE"  # hangs there whole, such as a saddle
        return [] if on_a_bone else [f"{part.name}: follows no bone and stays behind"]
    groups = {group.index: group.name for group in part.model.vertex_groups}
    roots = {bone.name for bone in rig.data.bones if not bone.parent}
    layer = part.bm.verts.layers.deform.active
    problems = Counter()
    for vert in part.bm.verts:
        weights = {groups.get(number): weight for number, weight in (
            vert[layer].items() if layer else ()) if weight > 1e-4}
        problems += Counter(weight_problems(weights, rig, context, roots))
    return [f"{part.name}: {count} points {problem}" for problem, count in problems.items()]


def weight_problems(weights: dict, rig, context: Context, roots: set) -> list[str]:
    on_bones = {name: weight for name, weight in weights.items() if name in rig.data.bones}
    if not on_bones:
        return ["that follow no bone"]
    problems = []
    if len(on_bones) > INFLUENCES:
        problems.append(f"with more than {INFLUENCES} bones")
    if abs(sum(on_bones.values()) - 1) > WEIGHT_SUM_ERROR:
        problems.append("whose weights do not add up to 1")
    if roots & set(on_bones) and not context.engine.root_may_carry_weights:
        problems.append("that hang on the root bone")
    return problems


def check_same_as_built(context: Context) -> list[str]:
    if not context.options.same_as:
        raise Skipped("--same-as not given")
    before = json.loads(context.options.same_as.read_text())["measured"]
    now = measured(context)
    findings = [f"{key}: {before[key]} before export, {now[key]} now"
                for key in ("triangles", "parts", "materials", "bones") if before[key] != now[key]]
    findings += [f"size {axis}: {old} before export, {new} now" for axis, old, new
                 in zip("XYZ", before["size"], now["size"], strict=True)
                 if abs(old - new) > EXPORT_ERROR * max(before["size"])]
    if "low" in before:  # a model turned around or moved can keep its size
        findings += [f"lowest {axis}: {old} before export, {new} now" for axis, old, new
                     in zip("XYZ", before["low"], now["low"], strict=True)
                     if abs(old - new) > EXPORT_ERROR * max(before["size"])]
    return findings


def measured(context: Context) -> dict:
    materials = {m.name for part in context.parts for m in used_materials(part) if m}
    return {
        "triangles": {part.name: triangle_count(part) for part in context.parts},
        "parts": len(context.parts),
        "shells": sum(len(part.shells) for part in context.parts),
        "size": [round(value, 4) for value in context.high - context.low],
        "low": [round(value, 4) for value in context.low],
        "materials": sorted(materials),
        "bones": sorted(bone.name for rig in context.rigs for bone in rig.data.bones),
        "helpers": context.helpers,
    }


CHECKS = {
    "triangles": check_triangles,
    "loose": for_each_part(check_loose),
    "open": for_each_part(check_open),
    "normals": for_each_part(check_normals),
    "zero-area": for_each_part(check_zero_area),
    "ngons": for_each_part(check_large_faces),
    "doubles": for_each_part(check_doubles),
    "self-crossing": for_each_part(check_self_crossing),
    "floating": check_floating,
    "z-fighting": check_z_fighting,
    "symmetry": check_symmetry,
    "transforms": check_transforms,
    "size": check_size,
    "origin": check_origin,
    "front": check_front,
    "materials": for_each_part(check_materials),
    "pictures": check_pictures,
    "color-space": check_color_space,
    "uvs": for_each_part(check_uvs),
    "color-layers": for_each_part(check_color_layers),
    "names": check_names,
    "weights": check_weights,
    "same-as-built": check_same_as_built,
}


# Reading the model and running the checks


def bounds(points) -> tuple[Vector, Vector]:
    points = list(points) or [Vector()]
    return (Vector(min(point[i] for point in points) for i in range(3)),
            Vector(max(point[i] for point in points) for i in range(3)))


def open_model(path: Path):
    """Loads the model, or stops the script with exit code 2 and the reason."""
    if not path.is_file():
        kit.stop(f"no such file: {path}")
    bpy.ops.wm.read_factory_settings(use_empty=True)  # nothing older may be taken for the model
    try:
        load(path)
    except Exception as problem:  # importers raise anything on a broken file
        kit.stop(f"cannot read {path}: {str(problem).strip() or type(problem).__name__}")
    for image in bpy.data.images:  # the kit's own mark; from a file it must not be written again
        image.pop("unsaved", None)
    meshes = [model.data for model in bpy.context.scene.objects if model.type == "MESH"]
    if not any(mesh.vertices for mesh in meshes):
        kit.stop(f"{path} holds no mesh")
    numbers = np.concatenate([np.array([vert.co for vert in mesh.vertices]).ravel()
                              for mesh in meshes])
    if not np.isfinite(numbers).all():
        kit.stop(f"{path} has points whose place is not a number")


def load(path: Path):
    ending = path.suffix.lower()
    if ending == ".blend":
        bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    elif ending in (".glb", ".gltf"):  # bone shapes would arrive as an extra ball
        bpy.ops.import_scene.gltf(filepath=str(path), disable_bone_shape=True)
    elif ending == ".fbx":
        bpy.ops.import_scene.fbx(filepath=str(path))
    else:
        kit.stop(f"cannot read {ending}; use .blend, .glb, .gltf or .fbx")


def is_helper(name: str) -> bool:
    """A collision part, a detail level or a cage in the words of any engine."""
    patterns = [roblox_worn.HELPER, *(engine.helper for engine in ENGINES.values())]
    return any(re.search(pattern, name) for pattern in patterns)


def drop_helpers():
    """Takes collision parts and detail levels of every engine out of the scene, for pictures."""
    meshes = [model for model in bpy.context.scene.objects if model.type == "MESH"]
    helpers = [model for model in meshes if is_helper(model.name)]
    if len(helpers) == len(meshes):
        kit.stop("only collision parts and detail levels, no model")
    if helpers:
        print(f"  not drawn: {', '.join(sorted(model.name for model in helpers))}")
    for model in helpers:
        bpy.data.objects.remove(model)


def read_part(model, graph, weld: float) -> Part:
    bm = bmesh.new()
    bm.from_object(model, graph)
    bm.transform(model.matrix_world)
    if weld:
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=weld)
    bm.normal_update()
    part = Part(model, bm)
    waiting = set(bm.faces)
    while waiting:
        part.shells.append(grow_shell(waiting))
    return part


def weld(bm):
    """Joins points in one place: exported files repeat a point for every normal and UV."""
    low, high = bounds(vert.co for vert in bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=SAME_PLACE * (high - low).length)


def grow_shell(waiting: set) -> list:
    """Takes one face out of the waiting ones, with all that hang on it by edges."""
    shell, border = [], [waiting.pop()]
    while border:
        face = border.pop()
        shell.append(face)
        beside = {other for edge in face.edges for other in edge.link_faces} & waiting
        waiting -= beside
        border += beside
    return shell


def read_context(options) -> Context:
    """Welds imported meshes first: export files repeat a point for every normal and UV."""
    scene, imported = bpy.context.scene, options.model.suffix.lower() != ".blend"
    rigs = [model for model in scene.objects if model.type == "ARMATURE"]
    for rig in rigs:
        rig.data.pose_position = "REST"
    engine = ENGINES[options.engine]
    helper = roblox_worn.HELPER if options.profile else engine.helper
    meshes = [model for model in scene.objects if model.type == "MESH"]
    models = [model for model in meshes if not re.search(helper, model.name)]
    if not models:
        kit.stop("only collision parts and detail levels, no model")
    bpy.context.view_layer.update()
    low, high = bounds(model.matrix_world @ Vector(corner)
                       for model in models for corner in model.bound_box)
    graph = bpy.context.evaluated_depsgraph_get()
    weld = SAME_PLACE * (high - low).length if imported else 0
    parts = [read_part(model, graph, weld) for model in models]
    low, high = bounds(vert.co for part in parts for vert in part.bm.verts)
    helpers = sorted(model.name for model in meshes if model not in models)
    return Context(engine, options, parts, rigs, low, high, imported, helpers)


def run_checks(context: Context) -> dict:
    """Every check by name, with its state and its findings."""
    results = {}
    for name, check in (CHECKS | roblox_worn.PROFILES.get(context.options.profile, {})).items():
        try:
            findings = check(context)
        except Skipped as reason:
            results[name] = {"state": "skipped", "findings": [str(reason)]}
            continue
        except LookupError as missing:
            findings = [missing.args[0]]
        allowed = [finding for finding in findings if is_allowed(name, finding, context.options)]
        findings = [finding for finding in findings if finding not in allowed]
        results[name] = {"state": "failed" if findings else "passed", "findings": findings}
        if allowed:
            results[name]["allowed"] = allowed
    return results


def is_allowed(check: str, finding: str, options) -> bool:
    """--allow open:Leaves accepts what the check `open` found about exactly that name; for two
    parts give both as printed: "z-fighting:Door and Walls"."""
    return any(check == name and finding.startswith(f"{part}: ") for name, part in options.allow)


def print_results(options, results: dict, numbers: dict):
    print(f"\ncheck_model: {options.model} for {options.engine}")
    for name, result in results.items():
        print(f"  {result['state']:<8} {name}")
        for finding in result["findings"]:
            print(f"             {finding}")
        for finding in result.get("allowed", []):
            print(f"             allowed: {finding}")
    states = Counter(result["state"] for result in results.values())
    size = " x ".join(str(value) for value in numbers["size"])
    print(f"  {sum(numbers['triangles'].values())} triangles, {numbers['parts']} parts, "
          f"{numbers['shells']} shells, {size} units")
    if numbers["helpers"]:
        print(f"  not judged here, collision or detail level: {', '.join(numbers['helpers'])}")
    print(f"  {states['passed']} passed, {states['failed']} failed, {states['skipped']} skipped")


def size(text: str) -> list[float]:
    numbers = [float(value) for value in text.split(",")]
    if len(numbers) not in (1, 3) or not all(0 < number < math.inf for number in numbers):
        raise argparse.ArgumentTypeError("give one number or three, all above 0")
    return numbers


def budget(text: str) -> int:
    if int(text) < 1:
        raise argparse.ArgumentTypeError("give a number above 0")
    return int(text)


def axes(text: str) -> list[str]:
    names = text.upper().split(",")
    if not set(names) <= set("XYZ"):
        raise argparse.ArgumentTypeError("give X, Y or Z, with commas between them")
    return names


def allowed(text: str) -> tuple[str, str]:
    check, _, part = text.partition(":")
    names = [*CHECKS, *(name for profile in roblox_worn.PROFILES.values() for name in profile)]
    if check not in names or not part:
        raise argparse.ArgumentTypeError(f"give CHECK:PART, with one of {', '.join(names)}")
    return check, part


def parse(arguments: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="check_model.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("--engine", choices=ENGINES, required=True)
    parser.add_argument("--size", type=size, help="largest side, or X,Y,Z in units")
    parser.add_argument("--triangles", type=budget, help="budget for the whole model")
    parser.add_argument("--origin", help="bottom, center, ground (lowest point, anywhere "
                        "under the model), or the part or bone the origin must sit in")
    parser.add_argument("--symmetric", type=axes, help="axes, such as X or X,Y")
    parser.add_argument("--front", help="part or bone that must lie on the front (-Y)")
    parser.add_argument("--allow", action="append", type=allowed, default=[],
                        metavar="CHECK:PART", help="accept what a check found about this part")
    parser.add_argument("--profile", choices=roblox_worn.PROFILES,
                        help="the limits for a body or for something worn")
    parser.add_argument("--worn", type=roblox_worn.worn, metavar="KIND:BODY",
                        help=f"{', '.join(roblox_worn.RIGID['normal'])}; for the body "
                        f"{', '.join(roblox_worn.RIGID)}")
    parser.add_argument("--json", type=Path, help="write the report here")
    parser.add_argument("--same-as", type=Path, help="report of the model before export")
    parser.add_argument("--replace", action="store_true", help="write over an old report")
    options = parser.parse_args(arguments)
    if options.profile and options.engine != "roblox":
        parser.error("--profile goes with --engine roblox")
    if (options.profile == "roblox-rigid") != bool(options.worn):
        parser.error("--profile roblox-rigid and --worn go together")
    return options


def main(arguments: list[str]) -> int:
    options = parse(arguments)
    if options.json:
        kit.keep_files([options.json], options.replace)
    open_model(options.model)
    context = read_context(options)
    results, numbers = run_checks(context), measured(context)
    print_results(options, results, numbers)
    if options.json:
        options.json.write_text(json.dumps({"model": str(options.model), "engine": options.engine,
                                            "measured": numbers, "checks": results}, indent=2))
    return int(any(result["state"] == "failed" for result in results.values()))


if __name__ == "__main__":
    kit.run(main)
