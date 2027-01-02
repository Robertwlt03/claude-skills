"""Worked example 2: a small wooden cabin made of seven modules that share one origin.

Start:  blender -b --factory-startup --python-exit-code 1 --python build_cabin.py --
        --out <folder> [--replace]
Needs:  Blender 5.0 or newer; modelkit.py beside it
Sizes are for a player about 5 units tall: the door comes first, everything else follows from it.
Every height is worked out from the log courses and every roof part from `under_roof`, so a
change of one number moves its neighbors along.

Adapted from the script `build_log_cabin.py` and the note `Stylised Log Cabin Worked Example` of the
`fwjelaa` vault, © 2026 `fwjelaa` (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY
4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: kept the
crossed log courses, their variation, the function for the underside of the roof and the outline of
the roof; other sizes and colors, logs cut along the slope, shingles instead of snow, other door,
windows and chimney, no porch, smoke or scene, seven modules on this kit. Not reviewed or endorsed
by `fwjelaa`.
"""

import math
import random
import sys
from pathlib import Path

from mathutils import Matrix, Vector

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import modelkit as kit

COLORS = ["7A5233", "6A452A", "8A6040", "D9B98A", "6F7A55", "5E6849", "80604A", "8C8F94",
          "4B3020", "FFD27A", "9A4B3A", "C9A24B", "1E1B1A"]
(LOG, LOG_DARK, LOG_LIGHT, CUT, SHINGLE, SHINGLE_DARK, FRAME, STONE, DOOR, GLASS, BRICK, BRASS,
 SOOT) = range(len(COLORS))

HALF_X, HALF_Y = 7.0, 8.0  # center lines of the walls
RADIUS, COURSE, OVERHANG = 0.6, 1.05, 0.9  # a course is less than two radii, so logs interlock
COURSES = 9
DOOR_COURSES, DOOR_HALF = 7, 2.0
WINDOW_COURSES, WINDOW_HALF = range(3, 6), 1.5
FLOOR = 0.12  # logs sink this deep into the base
PITCH = math.radians(45)
EAVES = 1.3  # how far the roof reaches past the wall
EAVE_HEIGHT = RADIUS + (COURSES - 1) * COURSE + 0.95 * RADIUS / math.cos(PITCH)
SEED = 7


def side_height(course: int) -> float:
    return RADIUS + course * COURSE


def gable_height(course: int) -> float:
    """Half a course higher than the side walls, so that the corners interlock."""
    return side_height(course) + COURSE / 2


def under_roof(x: float) -> float:
    """The height of the roof's underside above a place across the house."""
    return EAVE_HEIGHT + (HALF_X - abs(x)) * math.tan(PITCH)


def log(bm, start: Vector, end: Vector, chance: random.Random, radius=RADIUS, longer=0.0):
    """Equal logs look like a texture, so radius, length and color vary a little. `longer` keeps
    the cut faces of neighbors out of one plane, where they would flicker."""
    radius *= chance.uniform(0.96, 1.03)
    along = (end - start).normalized()
    start -= along * (longer + chance.uniform(0, 0.04))
    end += along * (longer + chance.uniform(0, 0.04))
    across, up = along.cross(Vector((0, 0, 1))), Vector((0, 0, 1))
    faces = kit.loft(bm, [kit.ring(end_point, across, up, radius, radius, 8)
                          for end_point in (start, end)],
                     chance.choice((LOG, LOG_DARK, LOG_LIGHT)))
    kit.paint(bm, faces[8:], CUT)


def wall_log(bm, axis: str, wall: float, course: int, half: float, gap: float, chance):
    """One course: whole, or in two pieces beside an opening."""
    height = gable_height(course) if axis == "X" else side_height(course)
    spans = [(-half, -gap), (gap, half)] if gap else [(-half, half)]
    for low, high in spans:
        ends = [(value, wall, height) if axis == "X" else (wall, value, height)
                for value in (low, high)]
        log(bm, Vector(ends[0]), Vector(ends[1]), chance, longer=0.06 * (course % 2))


def walls(bm, chance):
    for wall, course in ((wall, course) for wall in (-HALF_X, HALF_X) for course in range(COURSES)):
        gap = WINDOW_HALF + 0.1 if course in WINDOW_COURSES else 0
        wall_log(bm, "Y", wall, course, HALF_Y + OVERHANG, gap, chance)
    for wall in (-HALF_Y, HALF_Y):
        gable(bm, wall, chance)


def gable(bm, wall: float, chance):
    """A thin sill log fills the half course at the ground; the upper logs are cut along
    the roof, and a board behind them closes the grooves. Without it the sky shows through, which
    no number in a check reveals, only a look from the front."""
    front = wall < 0
    corner = HALF_X - 0.2
    boards = [(-corner, EAVE_HEIGHT - 0.8), (corner, EAVE_HEIGHT - 0.8),
              (corner, under_roof(corner) + 0.15), (0, under_roof(0) + 0.15),
              (-corner, under_roof(corner) + 0.15)]
    kit.slab(bm, boards, 0.3, Matrix.Translation((0, wall, 0)) @ kit.turn("X", 90), LOG_DARK)
    sill = 0.35
    end = HALF_X + OVERHANG
    for low, high in ([(-end, -DOOR_HALF - 0.1), (DOOR_HALF + 0.1, end)] if front
                      else [(-end, end)]):
        log(bm, Vector((low, wall, sill)), Vector((high, wall, sill)), chance, sill, 0.12)
    for course in range(math.ceil((under_roof(0) - gable_height(0)) / COURSE)):
        gap = DOOR_HALF + 0.1 if front and course < DOOR_COURSES else 0
        before = set(bm.verts)
        wall_log(bm, "X", wall, course, HALF_X + OVERHANG, gap, chance)
        cut_under_roof(set(bm.verts) - before, into=0.06 + 0.06 * (course % 2))


def cut_under_roof(points, into: float):
    """Pulls the ends of a log back to the slope of the roof, a little into its boards.
    Neighbors go in differently deep, otherwise their cut faces lie in one plane."""
    for point in points:
        low = point.co.z - into - EAVE_HEIGHT
        reach = max(0.05, HALF_X - low / math.tan(PITCH))
        point.co.x = max(-reach, min(reach, point.co.x))
        point.co.z = min(point.co.z, under_roof(0) + into)


def roof(bm, chance):
    """A chevron of boards, rows of shingles that lift at their lower edge, and a ridge cap."""
    length = 2 * (HALF_Y + 1.8)
    into_depth = kit.turn("X", 90)
    kit.slab(bm, chevron(HALF_X + EAVES, 0.0, 0.45), length, into_depth, LOG_DARK)
    kit.slab(bm, chevron(0.9, 0.62, 0.35), length + 0.7, into_depth, SHINGLE_DARK)
    slope = (HALF_X + EAVES) / math.cos(PITCH)
    rows = 6
    for side, row in ((side, row) for side in (-1, 1) for row in range(rows)):
        x = side * (row + 0.5) * slope / rows * math.cos(PITCH)
        away = 0.45 / math.cos(PITCH) + 0.14
        lift = math.degrees(PITCH) - 4
        frame = Matrix.Translation((x, 0, under_roof(x) + away)) @ kit.turn("Y", side * lift)
        half = slope / rows * 0.62
        stagger = 0.06 * ((2 * row + (side > 0)) % 4)  # no two neighbors end in one plane
        ends = length / 2 + 0.08 + stagger + chance.uniform(0, 0.03)
        shingle = [(-half, -ends), (half, -ends), (half, ends), (-half, ends)]
        kit.slab(bm, shingle, 0.24, frame, SHINGLE if row % 2 else SHINGLE_DARK)


def chevron(reach: float, start: float, thickness: float) -> list:
    """The outline of a gable roof seen from the front, `start` above the underside."""
    lift = thickness / math.cos(PITCH)
    low, high = under_roof(reach) + start, under_roof(0) + start
    return [(-reach, low), (0, high), (reach, low), (reach, low + lift), (0, high + lift),
            (-reach, low + lift)]


def door(bm, chance):
    """The frame swallows the log ends beside it and reaches the log above it."""
    top = gable_height(DOOR_COURSES) - RADIUS + 0.12
    front = -HALF_Y - 0.72
    for x in (-DOOR_HALF, DOOR_HALF):
        kit.box(bm, (x - 0.3, front, 0), (x + 0.3, front + 1.44, top - 0.2), FRAME)
    kit.box(bm, (-DOOR_HALF - 0.5, front - 0.08, top - 0.55), (DOOR_HALF + 0.5, front + 1.5, top),
            FRAME)
    boards, inner = 4, DOOR_HALF - 0.25
    width = 2 * inner / boards
    for board in range(boards):
        left = -inner + board * width
        depth = front + 0.3 + chance.uniform(0, 0.08)
        kit.box(bm, (left + 0.02, depth, 0.05), (left + width + 0.02, depth + 0.4, top - 0.5),
                DOOR)
    for height in (1.6, top - 1.8):
        kit.box(bm, (-inner + 0.1, front + 0.2, height), (inner - 0.1, front + 0.5, height + 0.45),
                FRAME)
    kit.ball(bm, (inner - 0.4, front + 0.24, 3.3), (0.16, 0.16, 0.16), BRASS)


def windows(bm, _):
    bottom, top = window_heights()
    for side, y in ((side, y) for side in (-1, 1) for y in (-WINDOW_HALF, WINDOW_HALF)):
        wall_box(bm, side, (0.7, y - 0.25, bottom), (0.7, y + 0.25, top), FRAME)
    for side, z in ((side, z) for side in (-1, 1) for z in (bottom, top)):
        wall_box(bm, side, (0.78, -WINDOW_HALF - 0.4, z - 0.22),
                 (0.78, WINDOW_HALF + 0.4, z + 0.22), FRAME)
    middle = (bottom + top) / 2
    for side in (-1, 1):
        wall_box(bm, side, (0.3, -0.1, bottom), (0.3, 0.1, top), FRAME)
        wall_box(bm, side, (0.26, -WINDOW_HALF, middle - 0.1), (0.26, WINDOW_HALF, middle + 0.1),
                 FRAME)


def window_heights() -> tuple[float, float]:
    """From the log below the opening to the log above it, a little into both."""
    return (side_height(WINDOW_COURSES.start - 1) + RADIUS - 0.17,
            side_height(WINDOW_COURSES.stop) - RADIUS + 0.17)


def wall_box(bm, side: int, low, high, color: int):
    """A box on both faces of a side wall; the first number of low and high is its half depth."""
    kit.box(bm, (side * HALF_X - low[0], *low[1:]), (side * HALF_X + high[0], *high[1:]), color)


def glass(bm, _):
    """Its own module, because it gets another material in the engine."""
    bottom, top = window_heights()
    for side in (-1, 1):
        wall_box(bm, side, (0.12, -WINDOW_HALF - 0.1, bottom + 0.05),
                 (0.12, WINDOW_HALF + 0.1, top - 0.05), GLASS)


def chimney(bm, _):
    x, y, half = 3.2, 3.5, 0.95
    foot, top = under_roof(x + half) - 0.4, under_roof(0) + 1.6
    stack = kit.box(bm, (x - half, y - half, foot), (x + half, y + half, top), BRICK)
    rim = [(half + 0.25, top - 0.1), (half + 0.25, top + 0.4), (half - 0.3, top + 0.4),
           (half - 0.3, top + 0.05)]  # up the outside, over the edge, down into the flue
    cap = kit.loft(bm, [square_at(x, y, *step) for step in rim], STONE)
    kit.paint(bm, [face for face in cap if max(abs(vert.co.x - x) for vert in face.verts)
                   < half - 0.29], SOOT)
    kit.bevel(bm, stack + cap[:8], 0.08)
    collar = [(-half * 1.42 - 0.3, -half - 0.3), (half * 1.42 + 0.3, -half - 0.3),
              (half * 1.42 + 0.3, half + 0.3), (-half * 1.42 - 0.3, half + 0.3)]
    frame = Matrix.Translation((x, y, under_roof(x) + 1.0)) @ kit.turn("Y", math.degrees(PITCH))
    kit.slab(bm, collar, 0.3, frame, STONE)  # hides the cut where the stack leaves the roof


def square_at(x: float, y: float, half: float, z: float) -> list[Vector]:
    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    return [Vector((x + a * half, y + b * half, z)) for a, b in corners]


def base(bm, _):
    ground = kit.box(bm, (-HALF_X - 1.2, -HALF_Y - 1.2, -0.6), (HALF_X + 1.2, HALF_Y + 1.2, FLOOR),
                     STONE)
    step = kit.box(bm, (-2.4, -HALF_Y - 2.6, -0.6), (2.4, -HALF_Y - 1.0, -0.2), STONE)
    kit.bevel(bm, ground + step, 0.1)


MODULES = {"Base": base, "Walls": walls, "Roof": roof, "Door": door, "Windows": windows,
           "Glass": glass, "Chimney": chimney}


def main():
    folder = kit.start(__doc__, "Cabin")
    material = kit.palette_material("CabinPalette", COLORS, folder, 0.85)
    modules = []
    for name, build in MODULES.items():
        bm = kit.new_bmesh()
        build(bm, random.Random(f"{SEED} {name}"))  # one seed per module: a change stays local
        modules.append(kit.finish(bm, name, material))
    kit.center_on_ground(modules)
    kit.export(modules, folder, "Cabin")


main()
