"""Worked example 3: a four-legged creature as one skin, with a rig and weights.

Start:  blender -b --factory-startup --python-exit-code 1 --python build_creature.py --
        --out <folder> [--replace]
Needs:  Blender 5.0 or newer; modelkit.py beside it. Afterwards bend it with bend_test.py
For another animal change the tables (HOUND and what it lists), not the functions. All numbers
are (forward, side, height) in design units read off a side view; `place` turns them into the
model, for the skin and for the bones alike. Left parts are mirrored to the right.

Adapted from the script `build_wolf_v3.py` of the `fwjelaa` vault, © 2026 `fwjelaa` (FWJ STUDIOS),
https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: steps turned
into functions driven by one table, the wolf reshaped into a hound with other proportions, joints,
face, paws and colors, color borders cut into the mesh, walk cycle and renders left out. Not
reviewed or endorsed by `fwjelaa`.
"""

import math
import sys
from dataclasses import dataclass
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import modelkit as kit

COLORS = ["6B4A32", "4A3222", "C9A57A", "E4CFAE", "A9835A", "15100D", "C08E86", "E9A93A"]
COAT, SADDLE, LEGS, BELLY, PAWS, DARK, INNER_EAR, EYE = range(len(COLORS))


@dataclass(frozen=True)
class Creature:
    """Everything that makes one animal; the functions below know nothing about it."""

    name: str
    scale: float  # design units to engine units
    faces: int  # before colors and facets; the finished model has three to four times as many
    profiles: list  # (side, rows of (forward, top, bottom, half width))
    tubes: list  # (points, radii, flatness); the left ones reach the right by mirroring
    regions: list  # (color, center, radii, tilt in degrees), later ones paint over earlier ones
    ears: list  # (center, half width, half thickness), the last one is the tip; or empty
    inlays: list  # (color, center, (width, height, thickness)), pressed into the skin, both sides
    details: list  # (color, center, radii, also on the right?), added after the fusing
    bones: list  # (name, head, tail, parent, reach); a name ending in _L gets a twin


def toes(forward: float, side: float) -> list:
    """Four long bumps with gaps between them; the two in the middle reach further."""
    return [(PAWS, (forward + reach, side + across, 0.031), (0.045, 0.0165, 0.029), True)
            for across, reach in ((-0.048, 0), (-0.016, 0.016), (0.016, 0.016), (0.048, 0))]


HOUND = Creature(
    name="Hound",
    scale=5.0,
    faces=1500,
    profiles=[
        (0, [(-0.64, 0.80, 0.68, 0.05), (-0.56, 0.86, 0.60, 0.12), (-0.40, 0.90, 0.56, 0.155),
             (-0.18, 0.885, 0.55, 0.155), (0.05, 0.92, 0.47, 0.175), (0.20, 0.965, 0.47, 0.17),
             (0.31, 0.95, 0.60, 0.10)]),
        (0, [(0.32, 1.12, 1.02, 0.05), (0.37, 1.19, 0.99, 0.10), (0.44, 1.235, 0.965, 0.125),
             (0.51, 1.225, 0.96, 0.12), (0.56, 1.175, 0.96, 0.095), (0.61, 1.125, 0.965, 0.075),
             (0.69, 1.11, 0.975, 0.066), (0.755, 1.09, 0.995, 0.05)]),
        (0.14, [(0.10, 0.09, 0.0, 0.045), (0.16, 0.10, 0.0, 0.06), (0.205, 0.075, 0.0, 0.06),
                (0.235, 0.05, 0.005, 0.05)]),
        (0.14, [(-0.50, 0.09, 0.0, 0.045), (-0.44, 0.10, 0.0, 0.06), (-0.395, 0.075, 0.0, 0.06),
                (-0.365, 0.05, 0.005, 0.05)]),
    ],
    tubes=[
        ([(0.10, 0, 0.77), (0.23, 0, 0.90), (0.34, 0, 1.01), (0.43, 0, 1.10)],
         [0.18, 0.145, 0.115, 0.10], 0.85),
        ([(0.17, 0.09, 0.76), (0.13, 0.125, 0.62), (0.075, 0.14, 0.50), (0.105, 0.14, 0.38),
          (0.125, 0.14, 0.27), (0.13, 0.14, 0.20), (0.16, 0.14, 0.07)],
         [0.12, 0.105, 0.075, 0.068, 0.044, 0.050, 0.042], 0.8),
        ([(-0.42, 0.075, 0.73), (-0.40, 0.115, 0.61), (-0.32, 0.14, 0.47), (-0.42, 0.14, 0.35),
          (-0.525, 0.14, 0.255), (-0.50, 0.14, 0.15), (-0.45, 0.14, 0.06)],
         [0.14, 0.13, 0.083, 0.058, 0.046, 0.038, 0.042], 0.8),
        ([(-0.42, 0, 0.80), (-0.56, 0, 0.785), (-0.68, 0, 0.73), (-0.80, 0, 0.68),
          (-0.93, 0, 0.69), (-1.04, 0, 0.76), (-1.10, 0, 0.84)],
         [0.08, 0.062, 0.052, 0.058, 0.052, 0.034, 0.012], 1.0),
    ],
    regions=[
        (SADDLE, (-0.12, 0, 0.93), (0.50, 0.9, 0.12), 0),
        (BELLY, (-0.05, 0, 0.46), (0.42, 0.10, 0.13), 0),
        (BELLY, (0.38, 0, 0.74), (0.13, 0.10, 0.27), 25),
        (LEGS, (0.16, 0, 0.0), (0.20, 0.9, 0.27), 0),
        (LEGS, (0.115, 0, 0.27), (0.055, 0.9, 0.24), 10),
        (LEGS, (-0.45, 0, 0.0), (0.20, 0.9, 0.30), 0),
        (LEGS, (-0.45, 0, 0.32), (0.05, 0.9, 0.20), -39),
        (BELLY, (0.68, 0, 0.99), (0.20, 0.9, 0.055), 0),
        (SADDLE, (-1.08, 0, 0.82), (0.13, 0.9, 0.11), 0),
    ],
    ears=[((0.41, 0.075, 1.17), 0.060, 0.030), ((0.405, 0.095, 1.25), 0.066, 0.026),
          ((0.395, 0.115, 1.33), 0.046, 0.018), ((0.385, 0.135, 1.42), 0, 0)],
    inlays=[
        (EYE, (0.55, 0.12, 1.125), (0.034, 0.030, 0.012)),
        (DARK, (0.555, 0.12, 1.127), (0.018, 0.019, 0.017)),
    ],
    details=[
        (DARK, (0.755, 0, 1.075), (0.028, 0.036, 0.028), False), *toes(0.215, 0.14),
        *toes(-0.385, 0.14),
    ],
    bones=[
        ("Root", (0, 0, 0), (0, 0, 0.15), None, 0),
        ("Hips", (-0.42, 0, 0.74), (-0.15, 0, 0.73), "Root", 0.21),
        ("Spine", (-0.15, 0, 0.73), (0.10, 0, 0.75), "Hips", 0.21),
        ("Chest", (0.10, 0, 0.75), (0.23, 0, 0.88), "Spine", 0.23),
        ("Neck", (0.23, 0, 0.88), (0.41, 0, 1.08), "Chest", 0.16),
        ("Head", (0.41, 0, 1.08), (0.755, 0, 1.05), "Neck", 0.16),
        ("Ear_L", (0.41, 0.08, 1.19), (0.385, 0.135, 1.42), "Head", 0.06),
        ("UpperArm_L", (0.15, 0.11, 0.69), (0.075, 0.14, 0.50), "Chest", 0.09),
        ("LowerArm_L", (0.075, 0.14, 0.50), (0.13, 0.14, 0.20), "UpperArm_L", 0.065),
        ("FrontPaw_L", (0.13, 0.14, 0.20), (0.21, 0.14, 0.03), "LowerArm_L", 0.065),
        ("Thigh_L", (-0.42, 0.10, 0.68), (-0.32, 0.14, 0.47), "Hips", 0.12),
        ("Shin_L", (-0.32, 0.14, 0.47), (-0.525, 0.14, 0.255), "Thigh_L", 0.075),
        ("Hock_L", (-0.525, 0.14, 0.255), (-0.45, 0.14, 0.07), "Shin_L", 0.06),
        ("HindPaw_L", (-0.45, 0.14, 0.07), (-0.37, 0.14, 0.03), "Hock_L", 0.065),
        ("Tail1", (-0.56, 0, 0.785), (-0.80, 0, 0.68), "Hips", 0.075),
        ("Tail2", (-0.80, 0, 0.68), (-1.10, 0, 0.84), "Tail1", 0.07),
    ],
)


# The skin


def place(creature: Creature, point) -> Vector:
    """The only way from design numbers into the model: forward becomes -Y."""
    forward, side, height = point
    return Vector((side, -forward, height)) * creature.scale


def draw_body(bm, creature: Creature):
    """Overlapping closed shells. The left ones reach the right half through the mirroring."""
    for side, rows in creature.profiles:
        rings = []
        for forward, top, bottom, half_width in kit.smooth_path(map(Vector, rows)):
            middle = place(creature, (forward, side, (top + bottom) / 2))
            rings.append(kit.ring(middle, Vector((1, 0, 0)), Vector((0, 0, 1)),
                                  half_width * creature.scale,
                                  (top - bottom) / 2 * creature.scale, 24))
        kit.loft(bm, rings)
    for points, radii, flat in creature.tubes:
        rows = kit.smooth_path([Vector((*point, radius)) for point, radius
                                in zip(points, radii, strict=True)])
        path = [place(creature, row[:3]) for row in rows]
        kit.tube(bm, path, [row[3] * creature.scale for row in rows], sides=20, flat=flat)


def region_edge(creature: Creature, region, point: Vector) -> float:
    """Below 0 inside the region, above 0 outside; regions are tilted ellipsoids."""
    _, center, radii, tilt = region
    away = (point - place(creature, center)) / creature.scale
    forward, turn = -away.y, math.radians(tilt)
    along = forward * math.cos(turn) + away.z * math.sin(turn)
    up = away.z * math.cos(turn) - forward * math.sin(turn)
    return math.hypot(along / radii[0], away.x / radii[1], up / radii[2]) - 1


def cut_borders(bm, creature: Creature, near=0.08):
    """New edges along each region's border; without them the colors end in ragged teeth. A border
    that passes near a corner runs through that corner, which avoids slivers."""
    for region in creature.regions:
        edge_of = {vert: region_edge(creature, region, vert.co) for vert in bm.verts}
        corners = {edge.verts[share > 0.5] for edge, share in crossings(bm, edge_of)
                   if min(share, 1 - share) < near}
        edge_of.update(dict.fromkeys(corners, 0.0))
        cuts = [bmesh.utils.edge_split(edge, edge.verts[0], share)[1]
                for edge, share in crossings(bm, edge_of)]
        bmesh.ops.connect_verts(bm, verts=[*corners, *cuts])


def crossings(bm, edge_of: dict) -> list:
    """Edges with one end inside and one outside, and where along them the border lies."""
    ends = [(edge, *(edge_of[vert] for vert in edge.verts)) for edge in bm.edges]
    return [(edge, start / (start - end)) for edge, start, end in ends if start * end < 0]


def color_faces(bm, creature: Creature):
    """The last region that holds a face gives its color."""
    for face in bm.faces:
        middle = face.calc_center_median()
        inside = [region[0] for region in creature.regions
                  if region_edge(creature, region, middle) < 0]
        kit.paint(bm, [face], inside[-1] if inside else COAT)


def add_ears(bm, creature: Creature):
    """Too thin for the fusing, so they are shells of their own that start inside the skull. The
    middle of the side that looks forward gets the inner color, a rim of coat stays."""
    if not creature.ears:
        return
    *rows, tip = creature.ears
    rings = [kit.ring(place(creature, center), Vector((1, 0, 0)), Vector((0, 1, 0)),
                      width * creature.scale, thick * creature.scale, 10)
             for center, width, thick in rows]
    faces = kit.loft(bm, rings, COAT, end_tip=place(creature, tip[0]))
    walls = faces[:10 * (len(rings) - 1)]
    kit.paint(bm, walls[6::10] + walls[7::10], INNER_EAR)  # the two that look forward
    kit.mirror(bm, faces)


def add_inlays(bm, creature: Creature):
    """Flat drops pressed into the skin nearest to their place, turned the way the skin looks.
    Only a rim stands out, so an eye cannot sit on the face like a bead."""
    tree = BVHTree.FromBMesh(bm)
    for color, center, (width, height, thick) in creature.inlays:
        spot, normal, _, _ = tree.find_nearest(place(creature, center))
        faces = kit.ball(bm, (0, 0, 0), Vector((width, thick, height)) * creature.scale, color)
        frame = Matrix.Translation(spot - normal * thick * creature.scale * 0.4) \
            @ normal.to_track_quat("Y", "Z").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=frame,
                            verts=list({vert for face in faces for vert in face.verts}))
        kit.mirror(bm, faces)


def add_details(bm, creature: Creature):
    """Small parts would melt in the fusing, so they come last and sit half inside the skin."""
    for color, center, (length, width, height), twin in creature.details:
        radii = Vector((width, length, height)) * creature.scale
        faces = kit.ball(bm, place(creature, center), radii, color, sides=6, bands=4)
        if twin:
            kit.mirror(bm, faces)


def build_skin(creature: Creature, material):
    bm = kit.new_bmesh()
    draw_body(bm, creature)
    kit.fuse(bm, 0.009 * creature.scale, creature.faces)
    kit.halve(bm)
    cut_borders(bm, creature)
    color_faces(bm, creature)
    kit.facet(bm)
    kit.mirror_half(bm)
    add_inlays(bm, creature)
    add_ears(bm, creature)
    add_details(bm, creature)
    return kit.finish(bm, creature.name, material)


# The rig and the weights


def with_twins(bones: list) -> list:
    twins = []
    for name, head, tail, parent, reach in bones:
        if name.endswith("_L"):
            twins.append((right(name), flipped(head), flipped(tail), right(parent), reach))
    return bones + twins


def right(name: str) -> str:
    return name[:-2] + "_R" if name.endswith("_L") else name


def flipped(point) -> tuple:
    return point[0], -point[1], point[2]


def build_rig(creature: Creature):
    armature = bpy.data.armatures.new(f"{creature.name}Rig")
    rig = bpy.data.objects.new(f"{creature.name}Rig", armature)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, head, tail, parent, _ in with_twins(creature.bones):
        bone = armature.edit_bones.new(name)
        bone.head, bone.tail = place(creature, head), place(creature, tail)
        bone.parent = armature.edit_bones[parent] if parent else None
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def distance_to_bone(point: Vector, head: Vector, tail: Vector) -> float:
    along = tail - head
    share = max(0.0, min(1.0, (point - head).dot(along) / along.length_squared))
    return (point - head - along * share).length


def nearest_bones(point: Vector, bones: list, middle: float) -> dict:
    """At most two bones by distance divided by reach. Left and right never mix, otherwise one
    leg drags the other along. The second bone counts only when it is nearly as close."""
    ranked = sorted(
        (distance_to_bone(point, head, tail) / reach, name) for name, head, tail, reach in bones
        if not (name.endswith("_L") and point.x < -middle)
        and not (name.endswith("_R") and point.x > middle)
    )
    (near, first), (far, second) = ranked[:2]
    if far > 1.6 * near:
        return {first: 1.0}
    pull, other = max(near, 1e-4) ** -4, max(far, 1e-4) ** -4
    return {first: pull / (pull + other), second: other / (pull + other)}


def bind(creature: Creature, skin, rig):
    """Automatic weights bleed between the legs of a fused skin, so distance and reach decide."""
    bones = [(name, place(creature, head), place(creature, tail), reach * creature.scale)
             for name, head, tail, parent, reach in with_twins(creature.bones) if parent]
    groups = {name: skin.vertex_groups.new(name=name) for name, *_ in bones}
    for vertex in skin.data.vertices:
        shares = nearest_bones(vertex.co, bones, 0.03 * creature.scale)
        for name, share in shares.items():
            groups[name].add([vertex.index], share, "REPLACE")
    skin.parent = rig
    skin.modifiers.new("Rig", "ARMATURE").object = rig


def main(creature: Creature):
    folder = kit.start(__doc__, creature.name)
    skin = build_skin(creature, kit.palette_material(f"{creature.name}Palette", COLORS, folder))
    rig = build_rig(creature)
    bind(creature, skin, rig)
    kit.export([skin, rig], folder, creature.name)


if __name__ == "__main__":
    main(HOUND)
