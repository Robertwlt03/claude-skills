"""The clip format, how Roblox plays between the keys, smooth curves, and key reduction.

Start:  imported by every script here, not started itself
Needs:  Python 3.10 or newer, nothing else
A clip is a dictionary that goes to JSON as it is:
  format "pose-clip-1", name, rig (a name from rigs.py), loop, priority,
  keys     [{time, joints: {part: [w, x, y, z]}, root: [x, y, z]}], turns against the parent;
           "shifts": {part: [x, y, z]} slides stiff limbs out of their joint, in the parent's axes
  events   [{time, name}], markers for the game
  weapon   {part, grip: [x, y, z], blade: [x, y, z], edge: [x, y, z], length}, in the part's axes;
           "class" says what it is, "second" where the other hand holds it: {part, grip, fist, at},
           `at` counted in studs from the first grip toward the tip
  plan     what the clip is meant to do; check_clip.py measures against it
"""

import bisect
import json
import math
import sys
import traceback
from itertools import pairwise
from pathlib import Path

import rotation as rot
from rigs import RIGS, place_parts

FORMAT = "pose-clip-1"
PRIORITIES = ("Core", "Idle", "Movement", "Action", "Action2", "Action3", "Action4")
MARKS = ("windup", "contact", "follow")
KINDS = ("strike", "gait", "action", "idle")
SHORTEST, LONGEST = 0.1, 600  # seconds of a clip
LARGEST = 1e6  # no number in a clip comes near it
CARRY = {  # how far the blade or head points up in the guard, lowest and highest, in degrees
    "sword": (10, 85), "dagger": (-20, 85), "greatsword": (15, 85), "hammer": (15, 85),
    "polearm": (10, 85), "spear": (-15, 60),
}


def save(clip: dict, path: Path, force=False):
    """Writes the clip as JSON. A file that exists stays, unless `force` says otherwise."""
    def short(value):
        if isinstance(value, float):
            return round(value, 6)
        if isinstance(value, dict):
            return {key: short(item) for key, item in value.items()}
        return [short(item) for item in value] if isinstance(value, (list, tuple)) else value

    refuse_to_replace(path, force=force)
    path.write_text(json.dumps(short(clip), separators=(",", ":")) + "\n", encoding="utf-8")


def load(path: Path) -> dict:
    """A clip whose shape is right; anything else is a ValueError that names file and fault."""
    try:
        clip = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as problem:
        raise ValueError(f"{path}: no JSON: {problem}") from None
    except RecursionError:
        raise ValueError(f"{path}: no clip: lists inside lists without end") from None
    if fault := next(faults(clip), None):
        raise ValueError(f"{path}: {fault}")
    return clip


def numbers(value, count: int) -> bool:
    return (isinstance(value, (list, tuple)) and len(value) == count
            and all(type(part) in (int, float) and abs(part) < LARGEST for part in value))


def faults(clip):
    """What keeps a file from being a clip at all, first the outside, then key by key."""
    if not isinstance(clip, dict) or clip.get("format") != FORMAT:
        yield f"not a {FORMAT} file"
    if not isinstance(clip.get("rig"), str) or clip["rig"] not in RIGS:
        yield f"unknown rig {clip.get('rig')!r}, known: {', '.join(RIGS)}"
    if not isinstance(clip.get("name"), str) or not clip["name"]:
        yield "the clip has no name"
    if clip.get("priority", "Action") not in PRIORITIES:
        yield f"unknown priority {clip['priority']!r}, known: {', '.join(PRIORITIES)}"
    if not isinstance(clip.get("loop", False), bool):
        yield "loop must be true or false"
    keys = clip.get("keys")
    if not isinstance(keys, list) or len(keys) < 2:
        yield "a clip needs at least two keys"
    for index, key in enumerate(keys):
        yield from key_shape(f"key {index}", key)
    times = [key["time"] for key in keys]
    if any(after <= before for before, after in zip(times, times[1:])):
        yield "the times of the keys do not rise"
    if not SHORTEST <= times[-1] - times[0] <= LONGEST:
        yield f"a clip lasts {SHORTEST} to {LONGEST} s, this one {times[-1] - times[0]:.3g} s"
    known = set(RIGS[clip["rig"]].parts)
    yield from joint_faults(keys, known)
    yield from weapon_faults(clip.get("weapon"), keys, known)
    yield from time_faults(clip, times[0], times[-1])


def key_shape(where: str, key):
    if not isinstance(key, dict) or not numbers([key.get("time")], 1):
        yield f"{where} has no time"
    if not isinstance(key.get("joints"), dict) or not key["joints"]:
        yield f"{where} has no joints"
    for name, turned in key["joints"].items():
        if not numbers(turned, 4) or not math.isclose(math.hypot(*turned), 1, abs_tol=0.001):
            yield f"{where}: {name} is no rotation of four numbers (w, x, y, z) with length 1"
    if not numbers(key.get("root", (0, 0, 0)), 3):
        yield f"{where}: root is no shift of three numbers"
    shifts = key.get("shifts", {})
    if not isinstance(shifts, dict) or not all(numbers(shift, 3) for shift in shifts.values()):
        yield f"{where}: shifts must be a table with three numbers per part"


def joint_faults(keys: list, known: set):
    names = set(keys[0]["joints"])
    if unknown := names - known:
        yield f"the rig has no part {', '.join(sorted(unknown))}"
    for index, key in enumerate(keys):
        if odd := names ^ set(key["joints"]):
            yield f"key {index} and key 0 do not hold the same joints: {', '.join(sorted(odd))}"
        if odd := set(key.get("shifts", {})) - known:
            yield f"key {index} shifts {', '.join(sorted(odd))}, which the rig does not have"


def weapon_faults(held, keys: list, known: set):
    if held is None:
        return
    if (not isinstance(held, dict) or not isinstance(held.get("part"), str)
            or held["part"] not in known):
        yield "the weapon hangs on a part that the rig does not have"
    if held["part"] not in keys[0]["joints"]:
        yield f"no key moves {held['part']}, which carries the weapon"
    if not all(numbers(held.get(field), 3) for field in ("grip", "blade", "edge")):
        yield "the weapon needs grip, blade and edge, three numbers each"
    if min(math.hypot(*held[field]) for field in ("blade", "edge")) < 0.9:
        yield "blade and edge of the weapon are directions of length 1"
    if not numbers([held.get("length")], 1) or held["length"] <= 0:
        yield "the weapon has no length"
    if held.get("class") is not None and held["class"] not in tuple(CARRY):
        yield f"unknown class of weapon {held['class']!r}, known: {', '.join(CARRY)}"
    yield from second_grip_faults(held.get("second"), keys)


def second_grip_faults(second, keys: list):
    if second is None:
        return
    if not isinstance(second, dict) or not isinstance(second.get("part"), str) or (
            second["part"] not in keys[0]["joints"]):
        yield "no key moves the part that holds the second grip"
    if not numbers(second.get("grip"), 3) or not numbers(second.get("fist"), 3) or (
            not numbers([second.get("at")], 1)):
        yield "the second grip needs grip and fist, three numbers each, and its place `at`"


def time_faults(clip: dict, start: float, end: float):
    """Events, plan and planted feet lie inside the clip and name feet that exist."""
    def inside(*times):
        return numbers(times, len(times)) and all(
            start - 0.001 <= time <= end + 0.001 for time in times)

    plan, events = clip.get("plan", {}), clip.get("events", [])
    if not isinstance(events, list) or not isinstance(plan, dict):
        yield "events must be a list and the plan a table"
    for event in events:
        if not isinstance(event, dict) or not isinstance(event.get("name"), str):
            yield "an event has no name"
        if not inside(event.get("time")):
            yield f"the event {event['name']} lies outside the clip"
    if plan.get("kind", "action") not in KINDS:
        yield f"unknown kind {plan['kind']!r} in the plan, known: {', '.join(KINDS)}"
    marks = [plan[name] for name in MARKS if name in plan]
    if marks and len(marks) < len(MARKS) or plan.get("kind") == "strike" and not marks:
        yield "the plan of a blow needs all three times: windup, contact and follow"
    if not inside(*marks) or any(after - before < 1 / 61 for before, after in pairwise(marks)):
        yield ("windup, contact and follow of the plan must follow each other inside the clip, "
               "at least 1/60 s apart")
    if not numbers([plan.get("speed", 0)], 1):
        yield "the speed of the plan is no number"
    rig = RIGS[clip["rig"]]
    plants = plan.get("plants", {})
    if not isinstance(plants, dict) or not all(isinstance(row, list) for row in plants.values()):
        yield "plants must be a table with a list of stretches per foot"
    if unknown := [foot for foot in plants
                   if not {foot, f"{foot} Leg"} & {*rig.parts, *rig.legs}]:
        yield f"the plan plants {', '.join(unknown)}, which the rig does not have"
    for foot, span in ((foot, span) for foot, spans in plants.items() for span in spans):
        if not numbers(span, 2) or not inside(*span) or span[0] > span[1]:
            yield f"the plan plants {foot} at a time outside the clip"


def run(main):
    """Starts a script. A bad input or a file that must not be replaced is one clear line and
    exit code 2, and so is a fault of the script itself: Python would end with 1, which means a
    finding here."""
    try:
        sys.exit(main())
    except (ValueError, OSError) as problem:
        print(f"error: {problem}", file=sys.stderr)
    except Exception as problem:
        spot = traceback.extract_tb(problem.__traceback__)[-1]
        print(f"error: {type(problem).__name__} in {Path(spot.filename).name}, line {spot.lineno}: "
              f"{problem}; this is a bug in the script", file=sys.stderr)
    sys.exit(2)


def refuse_to_replace(target: Path, sources=(), force=False):
    """A file somebody may still need is never lost by a slip of the hand. Whether two names are
    one file is asked of the disk: many disks take m.json and M.json for the same."""
    if target.exists() and any(path.exists() and target.samefile(path) for path in sources):
        raise ValueError(f"{target} is one of the inputs; name another file")
    if target.exists() and not force:
        raise ValueError(f"{target} exists; take another name, or add --force to replace it")


def duration(clip: dict) -> float:
    return clip["keys"][-1]["time"] - clip["keys"][0]["time"]


def evenly_spaced(clip: dict) -> bool:
    times = [key["time"] for key in clip["keys"]]
    gaps = [after - before for before, after in zip(times, times[1:])]
    return max(gaps) - min(gaps) < 1e-4


def blend(p, q, share, even):
    """Between two keys Roblox was measured to mix quaternions when all keys are evenly spaced,
    and axis-angle vectors otherwise. The second way strays far for turns that differ a lot."""
    if even:
        sign = 1 if sum(a * b for a, b in zip(p, q)) >= 0 else -1
        return rot.normalized(tuple(a + (sign * b - a) * share for a, b in zip(p, q)))
    start, end = rot.to_vector(p), rot.to_vector(q)
    size = rot.length(end)
    if size > 1e-6:  # the same turn also reads as its long way round; take the nearer one
        end = min((end, rot.scale(end, (size - 360) / size)),
                  key=lambda option: rot.length(rot.sub(option, start)))
    return rot.from_vector(rot.add(start, rot.scale(rot.sub(end, start), share)))


def sample(clip: dict, time: float, even: bool | None = None):
    """The pose at a time as the engine would show it: ({part: turn}, root shift)."""
    keys = clip["keys"]
    even = evenly_spaced(clip) if even is None else even
    index = bisect.bisect_right([key["time"] for key in keys], time) - 1
    index = max(0, min(index, len(keys) - 2))
    first, second = keys[index], keys[index + 1]
    share = rot.clamp((time - first["time"]) / (second["time"] - first["time"]), 0, 1)
    pose = {name: blend(turned, second["joints"].get(name, turned), share, even)
            for name, turned in first["joints"].items()}
    start, end = first.get("root", (0, 0, 0)), second.get("root", (0, 0, 0))
    return pose, rot.add(start, rot.scale(rot.sub(end, start), share))


def slides_at(clip: dict, time: float) -> dict:
    """{part: shift} of the limbs that sit beside their joint at a time; empty for most clips."""
    keys = clip["keys"]
    if not any("shifts" in key for key in keys):
        return {}
    index = bisect.bisect_right([key["time"] for key in keys], time) - 1
    first, second = (keys[max(0, min(index + more, len(keys) - 1))] for more in (0, 1))
    width = second["time"] - first["time"]
    share = rot.clamp((time - first["time"]) / width, 0, 1) if width > 0 else 0
    rows = [key.get("shifts", {}) for key in (first, second)]
    ends = {name: [row.get(name, (0, 0, 0)) for row in rows] for name in {*rows[0], *rows[1]}}
    return {name: rot.add(start, rot.scale(rot.sub(end, start), share))
            for name, (start, end) in ends.items()}


def placed_at(clip: dict, time: float, even: bool | None = None) -> dict:
    """World turn and joint position of every part at a time, see `place_parts`."""
    return place_parts(RIGS[clip["rig"]], *sample(clip, time, even), slides_at(clip, time))


def through(before: float, after: float, push=False) -> tuple:
    """Speeds with which a curve reaches and leaves a key, from the mean speeds on both sides, so
    that it never swings past the key: 0 where the value turns back, else the harmonic mean. With
    a push the key is hit at full speed, and what follows brakes as hard as it must: an impact."""
    if before * after <= 0:
        return (1.5 * before if push else 0.0), 0.0
    if push:
        return 1.5 * before, min(1.5 * before, 3 * after, key=abs)
    return (2 / (1 / before + 1 / after),) * 2


def slopes(times: list, values: list, loop: bool, push) -> list:
    steps = [(b - a) / (after - before) for a, b, before, after
             in zip(values, values[1:], times, times[1:])]
    seam = through(steps[-1], steps[0]) if loop else (0.0, 0.0)
    return [seam, *(through(a, b, index in push) for index, (a, b)
                    in enumerate(zip(steps, steps[1:]), 1)), seam]


class Curve:
    """A number over time through a few keys, without overshoot. `push` lists the keys
    that the motion should hit at its fastest."""

    def __init__(self, times, values, loop=False, push=()):
        self.times, self.values = list(times), list(values)
        self.slopes = slopes(self.times, self.values, loop, push)

    def at(self, time):
        index = max(0, min(bisect.bisect_right(self.times, time) - 1, len(self.times) - 2))
        width = self.times[index + 1] - self.times[index]
        u = rot.clamp((time - self.times[index]) / width, 0, 1)
        return ((1 + 2 * u) * (1 - u) ** 2 * self.values[index]
                + u * (1 - u) ** 2 * width * self.slopes[index][1]
                + u * u * (3 - 2 * u) * self.values[index + 1]
                + u * u * (u - 1) * width * self.slopes[index + 1][0])


class TurnCurve:
    """A rotation over time through a few keys, with the speed carried through each key."""

    def __init__(self, times, turns, push=()):
        self.times, self.turns = list(times), list(turns)
        steps = [rot.to_vector(rot.between(p, q)) for p, q in zip(turns, turns[1:])]
        rates = [rot.scale(step, 1 / (after - before))
                 for step, before, after in zip(steps, times, times[1:])]
        middle = [tuple(zip(*(through(a, b, index in push) for a, b in zip(*pair))))
                  for index, pair in enumerate(zip(rates, rates[1:]), 1)]
        still = ((0.0, 0.0, 0.0),) * 2
        self.rates = [still, *middle, still]

    def at(self, time):
        index = max(0, min(bisect.bisect_right(self.times, time) - 1, len(self.times) - 2))
        width = self.times[index + 1] - self.times[index]
        u = rot.clamp((time - self.times[index]) / width, 0, 1)
        start, end = self.turns[index], self.turns[index + 1]
        leaving = rot.from_vector(rot.scale(self.rates[index][1], width / 3))
        arriving = rot.from_vector(rot.scale(self.rates[index + 1][0], -width / 3))
        points = [start, rot.multiply(start, leaving), rot.multiply(end, arriving), end]
        while len(points) > 1:
            points = [rot.part_way(p, q, u) for p, q in zip(points, points[1:])]
        return points[0]


def roll_back(turns: list) -> float:
    """How far a row of turns runs back against its own main direction, summed over the stretch
    that runs back the most. Small trembling adds up to little, a real reversal to a lot."""
    way = 1 if sum(turns) >= 0 else -1
    back = worst = 0.0
    for turned in turns:
        back = max(back - turned * way, 0.0)
        worst = max(worst, back)
    return worst


def reduce_keys(clip: dict, passes, tolerance=1.0) -> dict:
    """Drops keys that the engine's own blending restores within `tolerance` degrees, and keeps
    the full clip when `passes(clip)` no longer holds afterwards."""
    keys = clip["keys"]
    kept = [0]
    while kept[-1] < len(keys) - 1:
        reach = kept[-1] + 1
        while reach + 1 < len(keys) and restores(keys, kept[-1], reach + 1, tolerance):
            reach += 1
        kept.append(reach)
    smaller = {**clip, "keys": [keys[index] for index in kept]}
    return smaller if passes(smaller) else clip


def restores(keys, first, last, tolerance) -> bool:
    probe = {"keys": [keys[first], keys[last]]}
    for key in keys[first + 1:last]:
        pose, shift = sample(probe, key["time"], even=False)
        worst = max(rot.angle(rot.between(pose[name], turned))
                    for name, turned in key["joints"].items())
        slides = slides_at(probe, key["time"])
        gap = max([rot.length(rot.sub(shift, key.get("root", (0, 0, 0)))), *(
            rot.length(rot.sub(slides.get(name, (0, 0, 0)), own))
            for name, own in key.get("shifts", {}).items())])
        if worst > tolerance or gap > 0.02:
            return False
    return True
