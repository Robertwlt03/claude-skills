"""Worked example 1: a longsword in four parts, 5.2 units long.

Start:  blender -b --factory-startup --python-exit-code 1 --python build_longsword.py --
        --out <folder> [--replace]
Needs:  Blender 5.0 or newer; modelkit.py beside it
The hand contract, agreed before the first vertex: the origin is the center of the grip, the
blade points to +Z, its edges to -Y and +Y, its flats to -X and +X.

Method adapted from the notes `Stylised Weapons From a Concept` and `Modeling Weapons and Props` of
the `fwjelaa` vault, © 2026 `fwjelaa` (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC
BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: reworded
into an own script with other shapes and sizes. Not reviewed or endorsed by `fwjelaa`.
"""

import sys
from pathlib import Path

from mathutils import Matrix, Vector

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import modelkit as kit

COLORS = ["C9D3DC", "8E9BA8", "F2F6F8", "B8862F", "5A3A26", "3E2719"]
STEEL, FULLER, EDGE, BRASS, LEATHER, DARK_LEATHER = range(len(COLORS))

GRIP_RADIUS, GRIP_HALF, GRIP_SIDES = 0.13, 0.5, 8
GUARD_BOTTOM, GUARD_TOP = 0.46, 0.68
BLADE_START, GROOVE_END, BLADE_TIP = 0.6, 3.45, 4.35
ACROSS, ALONG = Vector((1, 0, 0)), Vector((0, 1, 0))


def handle(bm):
    """The grip with raised wraps, as one skin instead of a tube wound around a stick."""
    wraps, rings = 7, []
    for step in range(2 * wraps + 1):
        height = -GRIP_HALF + step * GRIP_HALF / wraps
        radius = GRIP_RADIUS * (1.1 if step % 2 else 1.0)
        rings.append(kit.ring((0, 0, height), ACROSS, ALONG, radius * 0.85, radius,
                              GRIP_SIDES))
    faces = kit.loft(bm, rings, LEATHER)
    for band in range(0, 2 * wraps, 4):
        kit.paint(bm, faces[band * GRIP_SIDES:(band + 2) * GRIP_SIDES], DARK_LEATHER)


def pommel(bm):
    """Turned like on a lathe, a little flat, shorter than a fifth of the blade."""
    profile = [(-0.88, 0.1), (-0.84, 0.17), (-0.7, 0.21), (-0.56, 0.17), (-0.47, 0.12)]
    kit.loft(bm, [kit.ring((0, 0, z), ACROSS, ALONG, radius * 0.75, radius, 10)
                  for z, radius in profile], BRASS)


def guard(bm):
    """Cut from flat stock: half an outline with knobs at the ends, mirrored, then chamfered."""
    half = [(0.0, GUARD_BOTTOM), (0.2, GUARD_BOTTOM), (0.5, 0.51), (0.62, 0.52), (0.7, 0.46),
            (0.78, 0.48), (0.82, 0.58), (0.78, 0.68), (0.7, 0.7), (0.62, 0.64), (0.5, 0.65),
            (0.2, GUARD_TOP), (0.0, 0.72)]
    outline = half + [(-y, z) for y, z in half[-2:0:-1]]
    stand_up = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # into the YZ plane
    kit.bevel(bm, kit.slab(bm, outline, 0.3, stand_up, BRASS), 0.03)
    collar = [(0.56, 0.12, 0.36), (0.76, 0.12, 0.36), (0.82, 0.09, 0.33)]  # holds the blade's foot
    kit.loft(bm, [kit.ring((0, 0, z), ACROSS, ALONG, thick, wide, 12, square=3)
                  for z, thick, wide in collar], BRASS)


def blade(bm):
    """Twelve-point sections; width and thickness taper together, the tip ends on one vertex."""
    stations = [(BLADE_START, 0.3, 0.06, 0.3, 0.5), (2.0, 0.28, 0.055, 0.3, 0.5),
                (2.7, 0.263, 0.051, 0.26, 0.55), (3.1, 0.248, 0.048, 0.17, 0.7),
                (GROOVE_END, 0.23, 0.045, 0.03, 1.0), (3.7, 0.205, 0.041, 0.03, 1.0),
                (3.95, 0.165, 0.035, 0.03, 1.0), (4.17, 0.105, 0.026, 0.03, 1.0)]
    faces = kit.loft(bm, [blade_section(*station) for station in stations], STEEL,
                     end_tip=Vector((0, 0, BLADE_TIP)))
    rows = [faces[start:start + 12] for start in range(0, len(faces), 12)]
    grooved = sum(station[0] < GROOVE_END for station in stations)
    for number, row in enumerate(rows):  # by place in the ring, so every strip runs through
        kit.paint(bm, [row[side] for side in (0, 5, 6, 11)], EDGE)
        if number < grooved:
            kit.paint(bm, [row[side] for side in (2, 3, 8, 9)], FULLER)


def blade_section(height, half_width, half_thickness, groove, depth) -> list[Vector]:
    """Edge, ground bevel, flat, groove, and the same on the other side. `groove` is its half
    width as a share, `depth` what is left of the thickness: both run out before the tip."""
    side = [(half_thickness, -0.6), (half_thickness, -groove), (half_thickness * depth, 0.0),
            (half_thickness, groove), (half_thickness, 0.6)]
    points = [(0, -1.0), *side, (0, 1.0), *[(-x, y) for x, y in side[::-1]]]
    return [Vector((x, y * half_width, height)) for x, y in points]


def main():
    folder = kit.start(__doc__, "Longsword")
    material = kit.palette_material("LongswordPalette", COLORS, folder, 0.45)
    parts = []
    builders = {"Handle": handle, "Pommel": pommel, "Guard": guard, "Blade": blade}
    for name, build in builders.items():
        bm = kit.new_bmesh()
        build(bm)
        parts.append(kit.finish(bm, name, material))
    kit.export(parts, folder, "Longsword")


main()
