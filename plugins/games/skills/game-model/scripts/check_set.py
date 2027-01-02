"""Puts the models of one game side by side at one scale: do they look as if they belong together?

Start:  blender -b --factory-startup --python-exit-code 1 --python check_set.py -- <set.json>
        [--report <folder>] [--replace]
Needs:  Blender 5.0 or newer; preview.py, check_model.py, modelkit.py and verdict.py beside it.
        Format of set.json: references/sets-and-levels.md. No render, no network
Checks the real size of each model, how finely it is built beside the others, and its colors.
Writes: set.png (all models beside a person, each from the front or, when that shows more, from
        the right; colors above, outlines below), check-result.json and check.log into --report
        (default: checks/set). Exit code 0: passed. 1: findings. 2: something was not checked.
Whether the set looks good, a person decides.
"""

import argparse
import json
import math
import statistics
import sys
from collections import Counter
from pathlib import Path
from typing import NamedTuple

import bpy
import numpy as np

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit
import preview
import verdict

PERSON = {"m": 1.8, "stud": 5.0}  # a grown person; a Roblox character
# The next four are judgment. Accept a finding in set.json; do not move the limits for a pass.
FINER = 2.5  # times the middle value of the set
SAME_COLOR = 12  # distance in CIELAB; about 2 is the smallest anyone sees
SMALL_PATCH = 0.02  # share of the surface; smaller patches are accents
SHARED = 0.5  # share of the surface whose color another model has too
ROW, ROW_HEIGHT, GAP = 1600, 360, 24  # pixels of the sheet


class Member(NamedTuple):
    """One model of the set, as read from its file."""

    name: str
    wanted: list | None  # largest side, or X, Y, Z
    group: str  # creatures need more triangles than walls; only equals are compared
    triangles: preview.Triangles

    @property
    def size(self) -> np.ndarray:
        return np.ptp(self.triangles.points, axis=(0, 1))

    @property
    def view(self) -> str:
        """The side that shows more: a sword or a dog says little from the front."""
        return "right" if self.size[1] > 1.3 * self.size[0] else "front"

    @property
    def width(self) -> float:
        return float(self.size[int(self.view == "right")])

    @property
    def areas(self) -> np.ndarray:
        points = self.triangles.points
        across = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
        return np.linalg.norm(across, axis=1) / 2

    @property
    def detail(self) -> float:
        """Triangles for each unit of width. Per area alone every mug would look too fine beside
        a house; the plain count would make every house too coarse. This lies between the two."""
        return len(self.areas) / math.sqrt(self.areas.sum())


# Reading the list


def read_set(path: Path) -> dict:
    if not path.is_file():
        kit.stop(f"no such file: {path}")
    try:
        plan = json.loads(path.read_text(encoding="utf-8-sig"))
    except ValueError as problem:
        kit.stop(f"{path} is no JSON: {problem}")
    entries = plan.get("models") if isinstance(plan, dict) else None
    if not isinstance(entries, dict) or len(entries) < 2:
        kit.stop('set.json needs "models" with two or more names; see sets-and-levels.md')
    unknown = set(plan) - {"unit", "person", "models", "palette", "allow"}
    if unknown or plan.get("unit", "m") not in PERSON:
        kit.stop(f'unknown in set.json: {", ".join(sorted(unknown)) or "the unit"}')
    return plan


def read_member(name: str, entry: dict, folder: Path) -> Member:
    if not isinstance(entry, dict) or "file" not in entry:
        kit.stop(f'{name} needs a "file"')
    wanted = entry.get("size")
    wanted = wanted if wanted is None or isinstance(wanted, list) else [wanted]
    if wanted and (len(wanted) not in (1, 3) or not all(number > 0 for number in wanted)):
        kit.stop(f"{name}: size is one number for the largest side, or X, Y, Z")
    drawn = preview.read_triangles(folder / entry["file"])
    missing = check_model.unreadable_pictures(bpy.data.objects)
    if missing:
        kit.stop(f"{name}: picture missing: {', '.join(missing)}")
    member = Member(name, wanted, str(entry.get("group", "")), drawn)
    if not member.areas.sum():
        kit.stop(f"{name} has no surface")
    return member


# The checks


def check_sizes(members: list[Member], found: verdict.Findings) -> list[str]:
    unknown = [member.name for member in members if not member.wanted]
    if unknown:
        found.not_run.append(f"size: no real size given for {', '.join(unknown)}")
    return [finding for member in members if member.wanted for finding in size_faults(member)]


def size_faults(member: Member) -> list[str]:
    now = member.size if len(member.wanted) == 3 else [max(member.size)]
    axes = "XYZ" if len(member.wanted) == 3 else ["largest side"]
    return [f"{member.name}: {axis} is {is_now:.2f}, in the real world {should:.2f} "
            f"({is_now / should:.2f} times)"
            for axis, is_now, should in zip(axes, now, member.wanted, strict=True)
            if abs(is_now / should - 1) > check_model.SIZE_ERROR]


def check_detail(members: list[Member], found: verdict.Findings) -> list[str]:
    """Each against the middle of the others in its group, so that one wild model cannot hide
    itself. Too plain is only a note: a flat wall needs no triangles."""
    findings, alone = [], []
    for member in members:
        others = [one.detail for one in members if one is not member and one.group == member.group]
        if not others:
            alone.append(member.name)
            continue
        middle = statistics.median(others)
        times = member.detail / middle
        if times > FINER:
            findings.append(f"{member.name}: built {times:.1f} times as finely as the others "
                            f"({len(member.areas)} triangles on {member.areas.sum():.2f} square "
                            "units)")
        elif times < 1 / FINER:
            found.notes.append(f"{member.name} is {1 / times:.1f} times as plain as the others")
    if len(alone) == len(members):
        found.not_run.append("detail: every model is alone in its group")
    elif alone:
        found.notes.append(f"detail: alone in its group, not compared: {', '.join(alone)}")
    return findings


def check_palette(members: list[Member], palette: list | None) -> list[str]:
    """Against the palette of the game, or, without one, against the colors of the others."""
    patches = {member.name: color_patches(member) for member in members}
    if palette:
        allowed = [lab([int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)])
                   for color in (one.lstrip("#") for one in palette)]
        return [f"{name}: #{as_hex(color)} on {share:.0%} of the surface is not in the palette"
                for name, colors in patches.items() for color, share in colors.items()
                if share >= SMALL_PATCH and not is_near(lab(color), allowed)]
    findings = []
    for name, colors in patches.items():
        others = [lab(color) for other, theirs in patches.items() if other != name
                  for color, share in theirs.items() if share >= SMALL_PATCH]
        shared = sum(share for color, share in colors.items() if is_near(lab(color), others))
        if shared < SHARED:
            findings.append(f"{name}: only {shared:.0%} of its surface has a color that another "
                            "model has too")
    return findings


def color_patches(member: Member) -> dict:
    """Colors with their share of the surface, rounded so that equal ones fall together."""
    shares = Counter()
    for color, area in zip(member.triangles.colors.round(2), member.areas, strict=True):
        shares[tuple(map(float, color))] += float(area)
    return {color: area / member.areas.sum() for color, area in shares.items()}


def as_hex(color) -> str:
    return "".join(f"{round(value * 255):02X}" for value in color)


def is_near(color: np.ndarray, others: list) -> bool:
    return any(np.linalg.norm(color - other) <= SAME_COLOR for other in others)


def lab(color) -> np.ndarray:
    """A screen color (sRGB, 0 to 1) in CIELAB with white D65, where distance is what eyes see."""
    value = np.asarray(color, dtype=float)
    linear = np.where(value <= 0.04045, value / 12.92, ((value + 0.055) / 1.055) ** 2.4)
    x, y, z = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722],
                        [0.0193, 0.1192, 0.9505]]) @ linear / (0.9505, 1.0, 1.089)
    x, y, z = (part ** (1 / 3) if part > 0.008856 else 7.787 * part + 16 / 116
               for part in (x, y, z))
    return np.array((116 * y - 16, 500 * (x - y), 200 * (y - z)))


# The sheet


def person(height: float) -> Member:
    """A plain standing figure as a yardstick, drawn from shares of its height."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bm = kit.new_bmesh()
    kit.ball(bm, (0, 0, 0.93), (0.055, 0.06, 0.07), sides=16, bands=10)
    kit.tube(bm, [(0, 0, 0.47), (0, 0, 0.6), (0, 0, 0.8), (0, 0, 0.84), (0, 0, 0.9)],
             [0.09, 0.08, 0.12, 0.035, 0.03], sides=12)
    limbs = kit.tube(bm, [(0.055, 0, 0), (0.055, 0, 0.27), (0.05, 0, 0.5)], [0.035, 0.045, 0.06])
    limbs += kit.tube(bm, [(0.17, 0, 0.42), (0.155, 0, 0.62), (0.115, 0, 0.8)],
                      [0.02, 0.028, 0.038])
    kit.mirror(bm, limbs)
    points = np.array([[corner.vert.co * height for corner in three]
                       for three in bm.calc_loop_triangles()])
    bm.free()
    return Member("person", None, "", preview.Triangles(points, np.full((len(points), 3), 0.55)))


def draw_sheet(members: list[Member]) -> np.ndarray:
    """Rows of models on one ground line; every row has the colors above and the outlines below."""
    tallest = max(member.size[2] for member in members)
    widest = max(member.width for member in members)
    zoom = min(ROW_HEIGHT / tallest, (ROW - 2 * GAP) / widest)
    rows, used, full = [[]], GAP, GAP
    for member in members:
        width = int(member.width * zoom) + GAP
        if used + width > ROW:
            rows.append([])
            used = GAP
        rows[-1].append((member, used))
        used += width
        full = max(full, used)
    shape = int(tallest * zoom) + GAP, full
    return np.concatenate([draw_row(row, zoom, shape) for row in rows[::-1]])


def draw_row(row: list, zoom: float, shape: tuple) -> np.ndarray:
    colors, filled = np.full((*shape, 3), preview.PAPER), np.zeros(shape, dtype=bool)
    for member, start in row:
        flat = preview.project(member.triangles, member.view)
        low = flat.min(axis=(0, 1))
        flat = (flat - (low[0], low[1], 0)) * zoom + (start, GAP / 2, 0)
        now, seen = preview.paint(member.triangles, flat, shape)
        colors[seen] = now[seen]
        filled |= seen
    outlines = np.repeat(~filled[:, :, None], 3, axis=2).astype(float)
    for picture in (colors, outlines):
        picture[int(GAP / 2) - 2] = 0.6  # the ground
    return np.concatenate([outlines, colors])


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="check_set.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("set", type=Path)
    parser.add_argument("--report", type=Path, default=Path("checks/set"))
    parser.add_argument("--replace", action="store_true", help="write over an older set.png")
    options = parser.parse_args(arguments)
    sheet = options.report / "set.png"
    kit.keep_files([sheet], options.replace)
    verdict.clear_result(options.report)
    sheet.unlink(missing_ok=True)
    plan = read_set(options.set)
    members = [read_member(name, entry, options.set.parent)
               for name, entry in plan["models"].items()]
    found = verdict.Findings()
    allowed = plan.get("allow", [])
    for name, findings in (("size", check_sizes(members, found)),
                           ("detail", check_detail(members, found)),
                           ("palette", check_palette(members, plan.get("palette")))):
        keep = [one for one in findings if f"{name}:{one.partition(':')[0]}" not in allowed]
        found.notes += [f"allowed: {one}" for one in findings if one not in keep]
        found.check(name, keep)
    figure = person(plan.get("person", PERSON[plan.get("unit", "m")]))
    line_up = [figure, *sorted(members, key=lambda member: member.size[2])]
    preview.save(draw_sheet(line_up), sheet)
    found.notes.append(f"look at {sheet}, from the left: "
                       f"{', '.join(member.name for member in line_up)}")
    return verdict.report("check_set", f"set of {len(members)} models", found, options.report)


if __name__ == "__main__":
    kit.run(main)
