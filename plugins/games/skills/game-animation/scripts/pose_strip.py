"""Draws a clip as a strip of poses, so that somebody can judge it without an engine.

Start:  python3 pose_strip.py clip.json strip.png [--view front|side|back] [--count 10]
        [--from 0.1 --to 0.5] [--black]
Needs:  Python 3.10 or newer, nothing else. Draws boxes on the processor, no graphics card.
Writes only the given picture. --black gives the outline that a player reads first. One row per
clip when several clips are given before the picture. The cells grow until a long weapon or a fallen
body fits; the scale stays. A hammer, a pole weapon and a spear get a head of a usual size.
"""

import argparse
import math
import struct
import zlib
from pathlib import Path

import rotation as rot
from clip import duration, load, placed_at, refuse_to_replace, run
from rigs import RIGS, on_part

VIEWS = {"front": 155, "side": 90, "back": -20}  # turn of the camera around the character
COLORS = {"Right": (214, 120, 60), "Left": (70, 130, 190), "weapon": (60, 60, 70)}
# Smallest cell: half its width, and what it shows above and below the line of the ground
HALF, ABOVE, BELOW = 105, 175, 35
PIXELS_PER_STUD, RIM = 25, 8
# Head of a weapon: how long along the handle, how wide toward the edge, how thick. My choice
HEADS = {"hammer": (0.9, 1.5, 0.9), "polearm": (1.2, 0.55, 0.12), "spear": (0.8, 0.35, 0.12)}
DEEP = 5  # pixels of the floor in front of and behind the character, about a stud each


def corners(placed, part):
    half = [size / 2 for size in part.size]
    return [on_part(placed, part.name, rot.add(part.middle, (x * half[0], y * half[1],
                                                             z * half[2])))
            for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]


def weapon_shapes(placed, held) -> list:
    """A blade as a thin box, wide in the direction of its edge, or a handle and its head."""
    second = held.get("second", {}).get("at", 0.35)
    root, tip, head = min(0.35, second - 0.3), held["length"], HEADS.get(held.get("class"))
    if not head:
        return [weapon_box(placed, held, (root, tip), 0.32, 0.10)]
    deep, wide, thick = head
    return [weapon_box(placed, held, (root, tip - deep), 0.18, 0.18),
            weapon_box(placed, held, (tip - deep, tip), wide, thick)]


def weapon_box(placed, held, ends, wide, thick) -> list:
    flat = rot.cross(held["blade"], held["edge"])
    points = [rot.add(rot.add(held["grip"], rot.scale(held["blade"], along)), rot.add(
        rot.scale(held["edge"], wide * one), rot.scale(flat, thick * two)))
        for along in ends for one in (-0.5, 0.5) for two in (-0.5, 0.5)]
    return [on_part(placed, held["part"], point) for point in points]


def hull(points):
    """Outline around points on the plane, in order."""
    points = sorted(set(points))
    return half_hull(points) + half_hull(points[::-1])


def half_hull(points):
    chain = []
    for point in points:
        while len(chain) > 1 and turn_side(chain[-2], chain[-1], point) <= 0:
            chain.pop()
        chain.append(point)
    return chain[:-1]


def turn_side(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def fill(image, width, outline, color):
    height = len(image) // (width * 3)
    edges = list(zip(outline, outline[1:] + outline[:1]))
    for y in range(max(0, int(min(p[1] for p in outline))),
                   min(height, int(max(p[1] for p in outline)) + 1)):
        level = y + 0.5
        hits = sorted(a[0] + (level - a[1]) * (b[0] - a[0]) / (b[1] - a[1])
                      for a, b in edges if (a[1] <= level) != (b[1] <= level))
        if len(hits) > 1:
            left, right = max(0, round(hits[0])), min(width, round(hits[-1]))
            image[(y * width + left) * 3:(y * width + right) * 3] = bytes(color) * max(
                right - left, 0)


def shapes_of(clip, time):
    """(corners, base color) of every box of the pose at a time."""
    rig = RIGS[clip["rig"]]
    placed = placed_at(clip, time)
    shapes = []
    for part in rig.order():
        side = "Right" if "Right" in part.name or part.name.endswith("_R") else "Left"
        paired = side in part.name or part.name.endswith(("_R", "_L"))
        shapes.append((corners(placed, part), COLORS[side] if paired else (200, 200, 195)))
    if clip.get("weapon"):
        shapes += [(box, COLORS["weapon"]) for box in weapon_shapes(placed, clip["weapon"])]
    return shapes


def flattened(shapes, view) -> list:
    """(outline in pixels around the place the character stands on, color), the nearest last"""
    camera = rot.turn((0, 1, 0), VIEWS[view])
    seen = [([rot.rotate(camera, point) for point in points], color) for points, color in shapes]
    seen.sort(key=lambda shape: sum(point[2] for point in shape[0]))
    return [(hull([(p[0] * PIXELS_PER_STUD, (p[2] * 0.18 - p[1]) * PIXELS_PER_STUD)
                   for p in points]), color) for points, color in seen]


def cell_for(pictures: list) -> tuple:
    """(half the width, height above the ground, depth below it) of a cell that cuts nothing off"""
    spots = [spot for picture in pictures for outline, _ in picture for spot in outline]
    return (max(HALF, *(math.ceil(abs(x)) + RIM for x, _ in spots)),
            max(ABOVE, *(math.ceil(-y) + RIM for _, y in spots)),
            max(BELOW, *(math.ceil(y) + RIM for _, y in spots)))


def draw(image, width, origin, picture, black):
    for around, color in picture:
        outline = [(origin[0] + x, origin[1] + y) for x, y in around]
        middle = [sum(p[i] for p in outline) / len(outline) for i in (0, 1)]
        fill(image, width, outline, (20, 20, 20) if black else
             tuple(int(part * 0.55) for part in color))
        inner = [tuple(m + (p - m) * 0.92 for p, m in zip(point, middle)) for point in outline]
        fill(image, width, inner, (20, 20, 20) if black else color)


def write_png(path: Path, image, width):
    height = len(image) // (width * 3)
    rows = b"".join(b"\0" + image[y * width * 3:(y + 1) * width * 3] for y in range(height))

    def chunk(kind, data):
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
                     + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("clips", nargs="+", type=Path)
    parser.add_argument("picture", type=Path, help="a .png, after the clips")
    parser.add_argument("--view", choices=VIEWS, default="front")
    parser.add_argument("--count", type=int, default=10)
    parser.add_argument("--from", dest="start", type=float, default=0.0)
    parser.add_argument("--to", dest="end", type=float)
    parser.add_argument("--black", action="store_true")
    parser.add_argument("--force", action="store_true", help="replace an existing picture")
    options = parser.parse_args()
    if options.picture.suffix.lower() != ".png":
        parser.error(f"the last file is the picture and ends in .png, not {options.picture.name}")
    if options.count < 1:
        parser.error("--count is at least 1")
    refuse_to_replace(options.picture, options.clips, options.force)
    rows = []
    for row, path in enumerate(options.clips):
        clip = load(path)
        end = duration(clip) if options.end is None else options.end
        times = [options.start + (end - options.start) * index / max(options.count - 1, 1)
                 for index in range(options.count)]
        rows.append([flattened(shapes_of(clip, time), options.view) for time in times])
        print(f"row {row + 1}: {path.name}, {options.start:.2f} to {end:.2f} s")
    half, above, below = cell_for([picture for row in rows for picture in row])
    width, height = 2 * half * options.count, above + below
    image = bytearray(b"\xf4\xf3\xee" * (width * height * len(rows)))
    for row, pictures in enumerate(rows):
        floor = row * height + above
        fill(image, width, [(0, floor - DEEP), (width, floor - DEEP), (width, floor + DEEP),
                            (0, floor + DEEP)], (222, 219, 208))  # shows a foot in the air
        for index, picture in enumerate(pictures):
            draw(image, width, ((2 * index + 1) * half, floor), picture, options.black)
    write_png(options.picture, bytes(image), width)
    return 0


if __name__ == "__main__":
    run(main)
