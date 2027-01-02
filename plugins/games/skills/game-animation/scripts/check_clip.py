"""Measures a clip between its keys, 60 times a second, the way the engine plays it.

Start:  python3 check_clip.py clip.json [more.json ...] [--chain] [--next clip.json]
        [--blend] [--contact 0.15,0.4] [--allow edge,start] [--json report.json [--force]]
Needs:  Python 3.10 or newer, nothing else.
--next names the clip that follows, so that end and start are compared; with several clips in a
row and --chain each one is compared with the next. --blend compares loops that fade into each
other, such as walk and run: their feet have to land at the same share of the loop. Exit
code 1 on any finding that is not allowed, 2 on a file that is no clip. --json writes one entry
per clip and replaces a file only with --force. A pass filters broken clips. It is no proof of a
good one: somebody has to look.
"""

import argparse
import json
import math
from itertools import product
from pathlib import Path

import rotation as rot
from clip import (CARRY, duration, evenly_spaced, faults, load, numbers, placed_at,
                  refuse_to_replace, roll_back, run, sample)
from hands import second_spot
from rigs import RIGS, arm_points, depth_in_box, on_part, place_parts
from view import TILTS, striking_part_seen

RATE = 60
ROOT = "the root"
MARKERS = ("HitStart", "HitEnd", "ControlBack")
BEYOND = 5  # keys of a loop that are seen again behind its seam
DOWN = (0, -1, 0)
LIMITS = {  # degrees, studs, seconds
    "roll per frame": 25, "roll back": 10, "contact window": 0.05,
    "flex": 75, "side": 40, "twist": 95, "bend": (-8, 150), "sideways": 20,
    "elbow jump": 30, "pop": 30, "root pop": 0.5, "spike": 15, "root spike": 0.2, "pop in whip": 45,
    "pop ratio": 2, "spike ratio": 1.7, "big spike": 30,
    "wrist jump": 30,
    "arm in body": 0.28, "blade in body": 0.15, "inside for": 0.05,
    "foot drift": 0.05, "under floor": 0.15, "foot height": 0.05, "loop turn": 1.0,
    "loop speed": 100,
    "stiff foot": 0.4,  # for legs without a knee, which can only tip over their edge
    "edge": 30, "tip speed at contact": 0.7, "root": 0.05, "shift": 0.05, "next": 5.0,
    "heavy": 0.35, "weight": 0.3, "heavy weight": 0.7, "order": 0.03,
    "hip turn": 8, "shoulder turn": 15, "push-off knee": 35, "run from": 12, "trunk tip": 5,
    "head pitch": 20, "head speed": 180, "trunk phase": 90, "landing": 0.06,
    "stiff legs apart": 0.75, "legs apart": 0.6,  # between the middle lines of the boxes
    "neck turn": 80, "neck down": 60, "neck up": 80, "neck tilt": 50,
    "blow": (0.05, 0.25), "long wind-up": 1.0, "long way back": 1.2, "seen": 0.5, "short": 1,
    "second grip": 0.15, "fist": 35,
    "still": 4, "still for": 0.3, "start": 0.07, "head start": 0.1,
}
# Fastest turn of a joint in degrees per second outside a strike
SPEED = {"LowerTorso": 1500, "UpperTorso": 1100, "Head": 1000, "UpperArm": 2400,
         "LowerArm": 2600, "Hand": 2200}


class Film:
    """The clip as the player sees it: turns, places and world turns at 60 steps a second."""

    def __init__(self, clip: dict):
        self.clip, self.rig, self.plan = clip, RIGS[clip["rig"]], clip.get("plan", {})
        self.start = clip["keys"][0]["time"]
        count = max(round(duration(clip) * RATE), 2)
        self.step = duration(clip) / count
        self.times = [self.start + index * self.step for index in range(count + 1)]
        even = evenly_spaced(clip)
        shots = [sample(clip, time, even) for time in self.times]
        self.poses = [{name: tuple(turned) for name, turned in pose.items()} for pose, _ in shots]
        self.shifts = [shift for _, shift in shots]
        self.placed = [placed_at(clip, time, even) for time in self.times]
        self.at_keys = [place_parts(self.rig, {name: tuple(turned) for name, turned
                                               in key["joints"].items()}) for key in clip["keys"]]

    def turned(self, name, index):
        """How far a joint turns in the step after `index`, in degrees, as a vector."""
        first, second = (self.poses[i].get(name, rot.IDENTITY) for i in (index, index + 1))
        return rot.to_vector(rot.between(first, second))

    def near_contact(self, time, window=None):
        contact = self.plan.get("contact")
        window = window or LIMITS["contact window"]
        return contact is not None and abs(time - contact) <= window

    def in_swing(self, time):
        return self.plan.get("windup", math.inf) <= time <= self.plan.get("follow", -math.inf)

    def whips(self, name, time):
        """Trunk and weapon arm between wind-up and follow-through. The hips turn into the blow up
        to three frames before the arm is all the way back."""
        started = self.in_swing(time) or self.in_swing(time + LIMITS["head start"])
        return started and name in (self.rig.root, self.rig.chest, *armed_parts(self))


def worst(findings: list) -> list:
    """Of many findings of one kind per place only the largest: [(size, text)] grouped by place."""
    found = {}
    for place, size, text in findings:
        if place not in found or size > found[place][0]:
            found[place] = size, text
    return [text for _, text in found.values()]


# Data, seam and speed


def check_data(film: Film):
    """No part but the root is pulled out of its joint, and a limb in one piece only as far as
    its box still covers the joint. The rest of the shape is checked when a clip is read, see
    `faults` in clip.py."""
    return worst([
        (name, size, f"{name} is pulled {size:.2f} out of its joint at {key['time']:.3f} s, "
                     f"limit {film.rig.slack.get(name, LIMITS['shift'])}")
        for key in film.clip["keys"] for name, shift in key.get("shifts", {}).items()
        if (size := rot.length(shift)) > film.rig.slack.get(name, LIMITS["shift"]) + 1e-3])


def check_loop(film: Film):
    """The last pose is the first one, and every joint runs through the seam as evenly as it runs
    everywhere else. Each is compared with itself and with its twin on the other side: fast legs do
    not excuse a jolt in the head, but one foot may land on the seam as the other does elsewhere."""
    if not film.clip.get("loop"):
        return None
    findings, last = [], len(film.times) - 1
    for name in film.poses[0]:
        gap = rot.angle(rot.between(film.poses[last][name], film.poses[0][name]))
        if gap > LIMITS["loop turn"]:
            findings.append(f"{name} jumps {gap:.0f} degrees at the seam")
        usual = max(change_of_speed(film, part, i, i + 1)
                    for part in {name, twin(film, name)} for i in range(last - 1))
        change = change_of_speed(film, name, last - 1, 0)
        if change > max(LIMITS["loop speed"], 1.5 * usual):
            findings.append(f"{name} changes its speed by {change:.0f} degrees/s at the seam")
    if (gap := rot.length(rot.sub(film.shifts[last], film.shifts[0]))) > 0.02:
        findings.append(f"the root jumps {gap:.2f} studs at the seam")
    return findings


def twin(film: Film, name: str) -> str:
    """The same part on the other side of the body, or the part itself."""
    for one, other in (("Left", "Right"), ("Right", "Left"), ("_L", "_R"), ("_R", "_L")):
        if name.replace(one, other) in film.poses[0] and one in name:
            return name.replace(one, other)
    return name


def change_of_speed(film: Film, name, before, after) -> float:
    return rot.length(rot.sub(film.turned(name, after), film.turned(name, before))) / film.step


def check_speed(film: Film):
    """No joint races, none jumps from one key to the next, and none jumps out and back. The root
    is looked at like a joint, in studs."""
    slid = {name: f"{name} in its joint" for key in film.clip["keys"]
            for name in key.get("shifts", {})}
    tracks = [Track(film, name) for name in (*film.poses[0], ROOT)] + [
        Track(film, label, name) for name, label in slid.items()]
    return worst([finding for track in tracks
                  for look in (fast_steps, pops, spikes) for finding in look(film, track)])


class Track:
    """One part at the keys themselves, not 60 times a second: a jump between two keys that stand
    1/30 apart would be split into two equal steps that excuse each other.

    A part is seen twice, against its parent and in the world, and has to jump in both. A head that
    keeps looking ahead over a whipping trunk turns fast in its joint only, a hand that is carried
    along turns fast in the world only. A loop is a circle: its keys go on behind the seam. `slid`
    names a limb whose place beside its joint is looked at instead of its turn."""

    def __init__(self, film: Film, name: str, slid=""):
        self.name, keys = name, film.clip["keys"]
        self.times = [key["time"] for key in keys]
        self.moves = name == ROOT or bool(slid)  # in studs, not in degrees
        if slid:
            self.rows = [[tuple(key.get("shifts", {}).get(slid, (0, 0, 0))) for key in keys]]
        elif name == ROOT:
            self.rows = [[tuple(key.get("root", (0, 0, 0))) for key in keys]]
        else:
            self.rows = [[tuple(key["joints"][name]) for key in keys],
                         [placed[name][0] for placed in film.at_keys]]
        self.first, self.unit = 0, "studs" if self.moves else "degrees"
        self.count = len(keys)  # of the keys that are judged, from `first` on
        if film.clip.get("loop"):
            self.close(len(keys) - 1)

    def close(self, count: int):
        """Puts the last keys of a loop before its first ones and the first ones behind the last."""
        period = self.times[-1] - self.times[0]
        around = [divmod(index, count) for index in range(-BEYOND, count + BEYOND)]
        self.times = [self.times[index] + turn * period for turn, index in around]
        self.rows = [[row[index] for _, index in around] for row in self.rows]
        self.first, self.count = BEYOND, count

    def pace(self, row: list, index: int) -> float:
        """Speed from one key to the next, per second; 0 outside the clip."""
        if not 0 <= index < len(row) - 1:
            return 0.0
        return apart(row[index], row[index + 1]) / (self.times[index + 1] - self.times[index])

    def off(self, row: list, before: int, index: int, after: int) -> float:
        """How far a key lies off the way between two others."""
        if before < 0 or after >= len(row):
            return 0.0
        share = ((self.times[index] - self.times[before])
                 / (self.times[after] - self.times[before]))
        return apart(on_the_way(row[before], row[after], share), row[index])


def apart(one: tuple, two: tuple) -> float:
    """Degrees between two turns, studs between two places."""
    return rot.angle(rot.between(one, two)) if len(one) == 4 else rot.length(rot.sub(one, two))


def on_the_way(one: tuple, two: tuple, share: float) -> tuple:
    if len(one) == 4:
        return rot.part_way(one, two, share)
    return rot.add(one, rot.scale(rot.sub(two, one), share))


def fast_steps(film: Film, track: Track):
    """In a swing the trunk and the weapon arm whip; how fast is left to the other checks."""
    if track.moves:
        return
    limit = next((value for part, value in SPEED.items() if track.name.endswith(part)), 2400)
    for index, time in enumerate(film.times[:-1]):
        speed = min(rot.length(film.turned(track.name, index)), apart(
            film.placed[index][track.name][0], film.placed[index + 1][track.name][0])) / film.step
        if speed > limit and not film.whips(track.name, time):
            yield track.name, speed, (f"{track.name} turns {speed:.0f} degrees/s at {time:.2f} s, "
                                      f"limit {limit}")


def pops(film: Film, track: Track):
    """One step between two keys that is far larger than the steps on both sides of it. A short
    blow may throw trunk and weapon arm like that within one frame, up to a point."""
    for index in range(track.first, min(track.first + track.count, len(track.times) - 1)):
        width = track.times[index + 1] - track.times[index]
        size = min(apart(row[index], row[index + 1]) for row in track.rows)
        alone = all(track.pace(row, index) > LIMITS["pop ratio"] * max(
            track.pace(row, index - 1), track.pace(row, index + 1)) for row in track.rows)
        limit = LIMITS["root pop" if track.moves else "pop in whip" if film.whips(
            track.name, track.times[index]) else "pop"]
        if alone and size > limit * max(1, 30 * width):
            yield track.name, size + 1000, (f"{track.name} pops {size:.3g} {track.unit} from one "
                                            f"key to the next at {track.times[index + 1]:.2f} s")


def spikes(_film: Film, track: Track):
    """One to three keys that lie off the way between the keys around them. The keys around them
    are judged as if the spike were not there, or it would excuse itself: a blow that starts or
    stops hard bends its neighbors by at least two thirds as much, a spike does not. A big one needs
    to stand alone in one of the two views only: in the world a whipping hand hides a lot."""
    limit = LIMITS["root spike" if track.moves else "spike"]
    for wide, before in product((1, 2, 3), range(track.first - 1, track.first + track.count - 1)):
        after = before + wide + 1
        if before < 0 or after >= len(track.times):
            continue
        slow = max(1, 30 * (track.times[after] - track.times[before]) / (wide + 1)) ** 2
        slow *= 1 + (wide - 1) / 4  # in three keys a head can really be thrown and come back
        sizes = [jut(track, row, before, after) for row in track.rows]
        size = min(size for size, _ in sizes)
        alone = [each > LIMITS["spike ratio"] * around for each, around in sizes]
        if size > limit * slow and all(alone) or size > LIMITS["big spike"] * slow and any(alone):
            yield track.name, size + 1000, (f"{track.name} jumps {size:.3g} {track.unit} out and "
                                            f"back at {track.times[before + 1]:.2f} s")


def jut(track: Track, row: list, before: int, after: int) -> tuple:
    """(how far the keys between two others stand off, how far those two do without them)"""
    return (min(track.off(row, before, index, after) for index in range(before + 1, after)),
            max(track.off(row, before - 1, before, after),
                track.off(row, before, after, after + 1)))


# Arms


def bone_ways(film: Film, name: str):
    """Direction of a part's bone in its own axes: toward the next joint, else down."""
    child = next((part for part in film.rig.order() if part.parent == name), None)
    return rot.unit(child.joint) if child else DOWN


def rolls(film: Film, name: str) -> list:
    """Turn around the bone's own axis per 1/30 s, seen from the chest, for every step."""
    way, result = bone_ways(film, name), []
    for first, second in zip(film.placed, film.placed[1:]):
        seen = [rot.multiply(rot.inverse(shot[film.rig.chest][0]), shot[name][0])
                for shot in (first, second)]
        result.append(rot.dot(rot.to_vector(rot.between(*seen)), way) * (1 / 30) / film.step)
    return result


def armed_parts(film: Film) -> list:
    """Parts that carry the weapon, upper arm first."""
    if not film.clip.get("weapon"):
        return []
    name, found = film.clip["weapon"]["part"], []
    while name and name != film.rig.chest:
        found.insert(0, name)
        name = film.rig.parts[name].parent
    return found


def arm_parts(film: Film) -> list:
    return [name for limb in film.rig.arms.values() for name in (limb.upper, limb.lower, limb.end)]


def check_roll(film: Film):
    """An arm that spins around its own bone is the first thing people call broken."""
    names = sorted(set(arm_parts(film)) | set(armed_parts(film)))
    if not names:
        return None
    return worst([
        (name, abs(roll), f"{name} rolls {abs(roll):.0f} degrees per frame at {time:.2f} s")
        for name in names for time, roll in zip(film.times, rolls(film, name))
        if abs(roll) > LIMITS["roll per frame"] and not film.near_contact(time)])


def check_reversals(film: Film):
    """Between wind-up and follow-through each part of the sword arm rolls one way only."""
    if "contact" not in film.plan or not armed_parts(film):
        return None
    findings = []
    for name in armed_parts(film):
        turns = [roll * film.step * 30 for time, roll in zip(film.times, rolls(film, name))
                 if film.in_swing(time)]
        if (back := roll_back(turns)) > LIMITS["roll back"]:
            findings.append(f"{name} rolls {back:.0f} degrees back within the swing")
    return findings


def check_wrist(film: Film):
    """Bend, sideways bend and twist of the hand against the elbow; it does not snap."""
    if not film.rig.arms:
        return None
    return worst([finding for limb in film.rig.arms.values() for index in range(len(film.times))
                  for finding in wrist_faults(film, limb, index)])


def wrist_faults(film: Film, limb, index: int):
    pose, time = film.poses[index], film.times[index]
    twist, _ = rot.split_twist(pose.get(limb.lower, rot.IDENTITY), DOWN)
    more, rest = rot.split_twist(pose.get(limb.end, rot.IDENTITY), DOWN)
    side, _, flex = rot.to_vector(rest)
    for part, value in (("flex", flex), ("side", side), ("twist", twist + more)):
        if abs(value) > LIMITS[part]:
            yield limb.end + part, abs(value), (f"{limb.end} {part} {value:.0f} degrees at "
                                                f"{time:.2f} s, limit {LIMITS[part]}")
    if index + 1 < len(film.poses) and not film.in_swing(time):
        snap = rot.length(film.turned(limb.end, index))
        if snap > LIMITS["wrist jump"]:
            yield limb.end + "snap", snap, (f"{limb.end} snaps {snap:.0f} degrees in one step "
                                            f"at {time:.2f} s")


def hinge_state(film: Film, limb, pose) -> tuple:
    """(bend in the legal direction, bend out of the hinge's plane)"""
    upper, lower = film.rig.parts[limb.lower].joint, film.rig.parts[limb.end].joint
    turned = pose.get(limb.lower, rot.IDENTITY)
    way = rot.unit(rot.rotate(turned, lower))
    sideways = math.degrees(math.asin(rot.clamp(way[0], -1, 1)))
    rest = math.atan2(upper[2], -upper[1])
    now = math.atan2(way[2], -way[1])
    bend = (math.degrees(rest - now) + 180) % 360 - 180
    return bend * limb.bend, sideways


def check_hinges(film: Film):
    """Elbows and knees bend one way, within their range, in one plane, and never flip over."""
    limbs = [*film.rig.arms.values(), *film.rig.legs.values()]
    if not limbs:
        return None
    return worst([finding for limb in limbs for index in range(len(film.times))
                  for finding in hinge_faults(film, limb, index)])


def hinge_faults(film: Film, limb, index: int):
    name, time, (low, high) = limb.lower, film.times[index], LIMITS["bend"]
    bend, sideways = hinge_state(film, limb, film.poses[index])
    if not low <= bend <= high:
        yield name, abs(bend), (f"{name} bends {bend:.0f} degrees at {time:.2f} s, "
                                f"legal {low} to {high}")
    if abs(sideways) > LIMITS["sideways"]:
        yield name + "s", abs(sideways), (f"{name} bends {abs(sideways):.0f} degrees sideways "
                                          f"at {time:.2f} s")
    if index and (jump := hinge_jump(film, limb, index)) > LIMITS["elbow jump"]:
        yield name + "j", jump, (f"the {name} hinge flips {jump:.0f} degrees in one step "
                                 f"at {time:.2f} s")


def hinge_jump(film: Film, limb, index) -> float:
    """Turn of the hinge around the line from the upper to the end joint, if it stands off it."""
    ways = []
    for placed in film.placed[index - 1:index + 1]:
        back, start = placed[film.rig.parts[limb.upper].parent][0], placed[limb.upper][1]
        line = rot.unit(rot.sub(placed[limb.end][1], start))
        off = rot.across(rot.sub(placed[limb.lower][1], start), line)
        if rot.length(off) < 0.3 * rot.length(film.rig.parts[limb.lower].joint):
            return 0.0
        ways.append((rot.rotate(rot.inverse(back), off), rot.rotate(rot.inverse(back), line)))
    (first, line), (second, _) = ways
    return abs(rot.signed_angle(first, second, line))


def check_grip(film: Film):
    """The left palm stays on the second grip, with the handle through the fist, and a weapon of a
    known class starts the right way up."""
    held = film.clip.get("weapon") or {}
    second = held.get("second")
    if not second and not held.get("class"):
        return None
    return [*(loose_hand(film, held) if second else []), *upside_down(film, held)]


def loose_hand(film: Film, held: dict) -> list:
    second, findings = held["second"], []
    for time, placed in zip(film.times, film.placed):
        spot, way = second_spot(placed, held)
        gap = rot.length(rot.sub(on_part(placed, second["part"], second["grip"]), spot))
        fist = rot.rotate(placed[second["part"]][0], second["fist"])
        off = rot.angle_between(fist, way) if film.rig.arms else 0  # no wrist, no say in it
        if gap > LIMITS["second grip"]:
            findings.append(("palm", gap, f"the left palm is {gap:.2f} studs off the second grip "
                                          f"at {time:.2f} s, limit {LIMITS['second grip']}"))
        if off > LIMITS["fist"]:
            findings.append(("fist", off, f"the handle runs {off:.0f} degrees across the left "
                                          f"fist at {time:.2f} s, limit {LIMITS['fist']}"))
    return worst(findings)


def upside_down(film: Film, held: dict) -> list:
    """Looks at the guard only: in a blow a head may point anywhere. Later cuts of a combo start
    from a link, not from a guard."""
    if not held.get("class") or film.plan.get("linked"):
        return []
    low, high = CARRY[held["class"]]
    way = rot.rotate(film.placed[0][held["part"]][0], held["blade"])
    up = math.degrees(math.asin(rot.clamp(way[1], -1, 1)))
    return [] if low <= up <= high else [
        f"the {held['class']} points {up:.0f} degrees up in its first pose, usual are {low} to "
        f"{high}: is it held upside down?"]


# Bodies in the way


def check_legs(film: Film):
    """When the middle lines of two legs come closer than this, one box goes through the other.
    Legs in one piece need more room, because they cannot step around each other. A leg with a knee
    may pass closer in a stride, as boxes 1 stud wide do in every run."""
    if "_L" in "".join(film.rig.parts) or film.rig.root not in film.poses[0]:
        return None
    limit = LIMITS["legs apart" if film.rig.legs else "stiff legs apart"]
    gaps = []
    for placed in film.placed:
        lines = [leg_line(film, placed, side) for side in ("Left", "Right")]
        gaps.append(min(rot.length(rot.sub(one, two)) for one, two in product(*lines)))
    least = min(gaps)
    return [] if least >= limit else [
        f"the legs come {least:.2f} studs close at {film.times[gaps.index(least)]:.2f} s and go "
        f"through each other, wanted {limit}"]


def leg_line(film: Film, placed: dict, side: str) -> list:
    """Points along the middle of a leg, from the hip to the toes."""
    if side not in film.rig.legs:
        return [on_part(placed, f"{side} Leg", (0, -length, 0)) for length in (0, 0.5, 1, 1.5, 2)]
    limb, parts = film.rig.legs[side], film.rig.parts
    bones = (limb.upper, parts[limb.lower].joint), (limb.lower, parts[limb.end].joint)
    return [*(on_part(placed, name, rot.scale(way, share)) for name, way in bones
              for share in (0, 0.33, 0.67, 1)),
            *(on_part(placed, limb.end, (0, parts[limb.end].middle[1], z)) for z in (-0.35, 0.35))]


def check_neck(film: Film):
    """How far a head turns, nods and tilts against the chest. People reach 79 to 86 degrees to
    the side, 40 down and 60 up on average; the limits stand a good way above the average."""
    head = film.rig.head
    if "_L" in "".join(film.rig.parts) or head not in film.poses[0]:
        return None
    return worst([
        (name, value, f"the neck goes {value:.0f} degrees ({name}) at {time:.2f} s, "
                      f"limit {LIMITS[f'neck {name}']}")
        for time, pose in zip(film.times, film.poses)
        for name, value in neck_angles(pose[head]).items() if value > LIMITS[f"neck {name}"]])


def neck_angles(pose: tuple) -> dict:
    turned, rest = rot.split_twist(pose, (0, 1, 0))
    nod, _, tilt = rot.to_vector(rest)
    return {"turn": abs(turned), "up": nod, "down": -nod, "tilt": abs(tilt)}


def longest_run(film: Film, held: list) -> tuple:
    """(most moments in a row that hold, index of the last of them). A loop is a circle: what
    lasts until the seam goes on behind it."""
    if film.clip.get("loop"):
        held = held[:-1] * 2  # the last moment is the first one again
    row, best, end = 0, 0, 0
    for index, holds in enumerate(held):
        row = row + 1 if holds else 0
        if row > best:
            best, end = row, index
    return min(best, len(film.times)), end % len(film.times)


def longest_stay(film: Film, depths: list, limit: float) -> tuple:
    """(longest time in a row above the limit, deepest value, its time)"""
    best = longest_run(film, [depth > limit for depth in depths])[0]
    deepest = max(range(len(depths)), key=depths.__getitem__)
    return best * film.step, depths[deepest], film.times[deepest]


def check_arm_in_body(film: Film):
    """Forearm, hand and elbow stay out of chest, hips and head."""
    if not film.rig.arms or not film.rig.solids:
        return None
    findings = []
    for (side, limb), name in product(film.rig.arms.items(), film.rig.solids):
        depths = [max(depth_in_box(placed, film.rig.parts[name], point) + radius
                      for point, radius in arm_points(film.rig, placed, limb))
                  for placed in film.placed]
        stay, deepest, time = longest_stay(film, depths, LIMITS["arm in body"])
        if stay >= LIMITS["inside for"]:
            findings.append(f"{side.lower()} arm sits {deepest:.2f} studs deep in {name} "
                            f"at {time:.2f} s")
    return findings


def check_blade_in_body(film: Film):
    """The blade does not pass through the one who swings it."""
    held = film.clip.get("weapon")
    if not held:
        return None
    findings = []
    carrying = set(armed_parts(film))
    for solid in film.rig.order():
        if solid.name in carrying:
            continue
        depths = [max(depth_in_box(placed, solid, on_part(placed, held["part"], rot.add(
            held["grip"], rot.scale(held["blade"], held["length"] * share))), 0.85)
            for share in (0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1)) for placed in film.placed]
        stay, deepest, time = longest_stay(film, depths, 0)
        if deepest > LIMITS["blade in body"] and stay >= LIMITS["inside for"] / 2:
            findings.append(f"the blade cuts {deepest:.2f} studs into {solid.name} "
                            f"at {time:.2f} s")
    return findings


# Ground


def sole_points(film: Film, placed, name) -> list:
    part = film.rig.parts[name]
    half = part.size[2] / 2
    return [on_part(placed, name, (0, part.middle[1] - part.size[1] / 2, part.middle[2] + z))
            for z in (-half, half)]


def foot_part(film: Film, name: str) -> str:
    """Plans may name a side ("Left") or the part itself."""
    if name in film.rig.parts:
        return name
    return film.rig.legs[name].end if name in film.rig.legs else f"{name} Leg"


def check_feet(film: Film):
    """While a foot is planted, the point of its sole that carries it stays in the world. The
    ground moves back under the clip with the planned speed."""
    plants = film.plan.get("plants")
    if not plants or "speed" not in film.plan:
        return None
    if not any(plants.values()):
        return None
    findings = []
    for name, spans in plants.items():
        part = foot_part(film, name)
        stands = [[(time, sole_points(film, placed, part))
                   for time, placed in zip(film.times, film.placed)
                   if start - 1e-6 <= time <= end + 1e-6] for start, end in sorted(spans)]
        if film.clip.get("loop") and len(stands) > 1 and stands[0] and stands[-1] and (
                stands[0][0][0], stands[-1][-1][0]) == (film.times[0], film.times[-1]):
            stands[0] = [*stands.pop(), *stands[0][1:]]  # one stand that goes on behind the seam
        for shots in stands:
            findings += stand_findings(film, name, shots)
    return worst(findings)


def stand_findings(film: Film, name, shots):
    if len(shots) < 2:
        return [(name + "s", 0, f"{name} foot is planted for less than one step "
                 f"of 1/{RATE} s somewhere, so nothing was measured")]
    return foot_findings(name, shots, film.plan["speed"] * film.step, bool(film.rig.legs))


def foot_findings(name, shots, way_back, kneed):
    """`way_back` is how far the ground moves from one moment to the next."""
    drift, height = (LIMITS[limit if kneed else "stiff foot"]
                     for limit in ("foot drift", "foot height"))
    slid, farthest = (0.0, 0.0), 0.0
    for (_, first), (after, second) in zip(shots, shots[1:]):
        ways = [rot.sub(new, old) for old, new in zip(first, second)]
        ways = [(way[0], way[2] - way_back) for way in ways]
        least = min(ways, key=lambda way: math.hypot(*way))
        slid = slid[0] + least[0], slid[1] + least[1]
        farthest = max(farthest, math.hypot(*slid))
        low = min(point[1] for point in second)
        if abs(low) > height:
            yield name + "h", abs(low), (f"{name} foot is planted but {abs(low):.2f} studs "
                                         f"{'above' if low > 0 else 'under'} the ground "
                                         f"at {after:.2f} s")
    if farthest > drift:
        yield name, farthest, f"{name} foot slides {farthest:.2f} studs from {shots[0][0]:.2f} s on"


def check_floor(film: Film):
    """Trunk, head and hands stay above the ground, in a crouch and above all in a fall."""
    names = dict.fromkeys((*film.rig.solids, *(limb.end for limb in film.rig.arms.values())))
    findings = []
    for name in names:
        part = film.rig.parts[name]
        half = [size / 2 for size in part.size]
        corners = [rot.add(part.middle, tuple(sign * size for sign, size in zip(signs, half)))
                   for signs in product((-1, 1), repeat=3)]
        depth, time = max((-min(on_part(placed, name, corner)[1] for corner in corners), time)
                          for time, placed in zip(film.times, film.placed))
        if depth > LIMITS["under floor"]:
            findings.append(f"{name} goes {depth:.2f} studs through the ground at {time:.2f} s")
    return findings if names else None


def check_root(film: Film):
    """A clip on the spot ends where it began; the game moves the character, not the clip. Pieces
    of a combo and clips that lead into a loop are compared with their neighbors instead, and a
    fall ends where the body lies."""
    if film.plan.get("chained") or film.plan.get("joined") or film.plan.get("ends") == "down":
        return None
    first, last = film.shifts[0], film.shifts[-1]
    gap = math.hypot(last[0] - first[0], last[2] - first[2])
    return [f"the root ends {gap:.2f} studs away from its start"] if gap > LIMITS["root"] else []


# The strike


def tip_speeds(film: Film) -> list:
    held = film.clip["weapon"]
    tips = [on_part(placed, held["part"], rot.add(held["grip"], rot.scale(
        held["blade"], held["length"]))) for placed in film.placed]
    return [rot.length(rot.sub(b, a)) / film.step for a, b in zip(tips, tips[1:])]


def check_edge(film: Film):
    """At contact the edge looks where the blade goes, else the flat side slaps. In a thrust the
    point leads, and the edge may look anywhere."""
    held, contact = film.clip.get("weapon"), film.plan.get("contact")
    if not held or contact is None:
        return None

    def middle(time):
        placed = placed_at(film.clip, time)
        return placed, on_part(placed, held["part"], rot.add(held["grip"], rot.scale(
            held["blade"], held["length"] * 0.7)))

    (placed, _), (_, before), (_, after) = (middle(contact + off) for off in (0, -0.01, 0.01))
    blade, edge = (rot.rotate(placed[held["part"]][0], held[name]) for name in ("blade", "edge"))
    path = rot.sub(after, before)
    if film.plan.get("thrust"):
        error, leader = rot.angle_between(path, blade), "point"
    else:
        error, leader = rot.angle_between(rot.across(path, rot.unit(blade)), edge), "edge"
    if error <= LIMITS["edge"]:
        return []
    return [f"the {leader} is {error:.0f} degrees off the way of the blade at contact"]


def check_contact(film: Film, window=None):
    """The hit falls into the fast part of the swing, and into the time the game wants. A thrust is
    compared with the blow alone: bringing the point down may be faster than pushing it."""
    contact = film.plan.get("contact")
    if contact is None:  # a time that was asked for and cannot be measured is no pass
        return ["a contact time is wanted, but the plan of the clip names no contact"
                ] if window else None
    findings = []
    if window and not window[0] <= contact - film.start <= window[1]:
        findings.append(f"contact after {contact - film.start:.2f} s, wanted {window[0]} "
                        f"to {window[1]}")
    if not film.clip.get("weapon"):
        return findings if window else None
    moments = [(time, speed) for time, speed in zip(film.times, tip_speeds(film))
               if not film.plan.get("thrust") or film.in_swing(time)]
    top_time, top = max(moments, key=lambda moment: moment[1])
    near = max(speed for time, speed in moments if film.near_contact(time, 1.01 * film.step))
    if near < LIMITS["tip speed at contact"] * top:
        findings.append(f"the tip is at {near / top:.0%} of its top speed at contact "
                        f"({contact:.2f} s); the top is at {top_time:.2f} s")
    return findings


def check_tempo(film: Film):
    """A blow in slow motion has no force, however good its poses are."""
    if film.plan.get("kind") != "strike":
        return None
    windup, contact = film.plan["windup"], film.plan["contact"]
    free = next((event["time"] for event in film.clip.get("events", [])
                 if event["name"] == "ControlBack"), film.times[-1])
    low, high = LIMITS["blow"]
    blow, findings = contact - windup, []
    if not low <= blow <= high + 1e-6:
        findings.append(f"the blow takes {blow:.2f} s from the top of the wind-up to contact, "
                        f"wanted {low} to {high}")
    for name, lasts in (("long wind-up", windup - film.start), ("long way back", free - contact)):
        if lasts > LIMITS[name]:
            findings.append(f"a {name}: {lasts:.2f} s, limit {LIMITS[name]}"
                            + (" until control comes back" if name == "long way back" else ""))
    return findings


def check_visible(film: Film):
    """The player stands behind the character, so the part that strikes has to show past the body
    at the top of the wind-up and at contact. A point that stabs runs straight away from the
    camera; it only has to show from above."""
    held, plan = film.clip.get("weapon"), film.plan
    if not held or "contact" not in plan or held["length"] < LIMITS["short"]:
        return None
    findings = []
    for name in ("windup", "contact"):
        placed = placed_at(film.clip, plan[name])
        rows = [(striking_part_seen(film.rig, placed, held, tilt), tilt)
                for tilt in (TILTS[-1:] if plan.get("thrust") else TILTS)]
        seen, tilt = min(rows)
        if seen < LIMITS["seen"]:
            findings.append(f"at {name} the body hides {1 - seen:.0%} of the striking end of the "
                            f"weapon from a camera behind it, tilted down by {tilt} degrees; "
                            f"wanted at least {LIMITS['seen']:.0%} in sight")
    return findings


def check_markers(film: Film):
    """The game opens the hit window and gives control back at markers, so their order is part of
    the blow: open, contact, close, control back. A loop without them has none to check."""
    times = {name: [event["time"] for event in film.clip.get("events", [])
                    if event["name"] == name] for name in MARKERS}
    contact = film.plan.get("contact")
    if not any(times.values()):
        return None
    findings = [f"the marker {name} stands {len(found)} times in the clip, wanted once"
                for name, found in times.items() if len(found) > 1]
    opens, closes, free = (found[0] if found else None for found in times.values())
    if (opens is None) != (closes is None):
        findings.append("the hit window has only one of its markers HitStart and HitEnd")
    elif opens is not None and closes <= opens:
        findings.append(f"HitEnd at {closes:.2f} s does not come after HitStart at {opens:.2f} s")
    elif None not in (opens, contact) and not opens - 1e-6 <= contact <= closes + 1e-6:
        findings.append(f"contact at {contact:.2f} s lies outside the hit window "
                        f"{opens:.2f} to {closes:.2f} s")
    after = [time for time in (closes, contact) if time is not None]
    if free is not None and after and free < max(after) - 1e-6:
        findings.append(f"ControlBack at {free:.2f} s comes before the blow is over")
    return findings


def check_weight(film: Film):
    """The hips go back in the wind-up and forward in the blow. Without that the upper body swings
    on a stand."""
    if film.plan.get("kind") != "strike" or film.rig.root not in film.poses[0]:
        return None
    ahead = [(time, -shift[2]) for time, shift in zip(film.times, film.shifts)]
    contact = film.plan["contact"]
    back = min(place for time, place in ahead if time <= contact)
    front = max(place for time, place in ahead if contact <= time <= film.plan["follow"])
    wanted = LIMITS["heavy weight" if contact - film.start >= LIMITS["heavy"] else "weight"]
    if front - back >= wanted:
        return []
    return [f"the hips travel {front - back:.2f} studs into the blow, wanted {wanted}"]


def check_order(film: Film):
    """Power runs from the ground up: hips, chest and arm reach their top speed one after the
    other, not all in the same frame."""
    if film.plan.get("kind") != "strike" or not (peaks := peak_times(film)):
        return None
    findings = [f"{second} is at its fastest before {first}"
                for (first, early), (second, late) in zip(peaks, peaks[1:3])
                if late < early - 1.01 * film.step]
    spread = max(time for _, time in peaks[1:]) - peaks[0][1]
    if spread < LIMITS["order"]:
        findings.append(f"all parts are at their fastest within {max(spread, 0):.2f} s")
    return findings


def check_start(film: Film):
    """A press of a button is answered at once: something moves in the first two frames."""
    if film.plan.get("kind") not in ("strike", "action"):
        return None
    until = next(i for i, time in enumerate(film.times) if time - film.start >= LIMITS["start"])
    moved = max(rot.angle(rot.between(film.poses[0][name], film.poses[until][name]))
                for name in film.poses[0])
    return [] if moved > 1 else [f"nothing moves in the first {LIMITS['start']} s"]


def check_still(film: Film):
    """A pose that stands dead still reads as a frozen game; a hold keeps drifting."""
    still = []
    for index in range(len(film.times) - 1):
        fastest = max(rot.length(film.turned(name, index)) for name in film.poses[0]) / film.step
        moved = rot.length(rot.sub(film.shifts[index + 1], film.shifts[index])) / film.step
        still.append(fastest < LIMITS["still"] and moved < 0.05)
    longest, end = longest_run(film, [*still, still[0]])
    if longest * film.step <= LIMITS["still for"]:
        return []
    return [f"nothing moves for {longest * film.step:.2f} s until {film.times[end]:.2f} s"]


def check_next(film: Film, following: dict | None):
    """The end of one clip meets the start of the next."""
    if following is None:
        return None
    start = {name: tuple(turned) for name, turned in following["keys"][0]["joints"].items()}
    gaps = {name: rot.angle(rot.between(turned, start.get(name, rot.IDENTITY)))
            for name, turned in film.poses[-1].items()}
    away = rot.length(rot.sub(film.shifts[-1], following["keys"][0].get("root", (0, 0, 0))))
    return [f"{name} is {gap:.0f} degrees away from the start of {following['name']}"
            for name, gap in gaps.items() if gap > LIMITS["next"]] + (
        [f"the root is {away:.2f} studs away from the start of {following['name']}"]
        if away > LIMITS["root"] else [])


def check_blend(film: Film, other: dict | None):
    """Two loops that fade into each other put the same foot down at the same share of the loop.
    Otherwise one leg goes forward while the other clip pulls it back, and the legs scissor."""
    if other is None:
        return None
    ours, theirs = landings(film.clip), landings(other)
    if not ours or not theirs or set(ours) != set(theirs):
        return [f"the landings of {film.clip['name']} and {other['name']} cannot be compared: both "
                "must be loops whose plan names the stretches of the same feet"]
    late = {foot: (theirs[foot] - ours[foot] + 0.5) % 1 - 0.5 for foot in ours}
    foot = max(late, key=lambda name: abs(late[name]))
    return [] if abs(late[foot]) <= LIMITS["landing"] else [
        f"the {foot.lower()} foot of {other['name']} lands {abs(late[foot]):.2f} of a loop "
        f"{'later' if late[foot] > 0 else 'earlier'} than in {film.clip['name']}, limit "
        f"{LIMITS['landing']}"]


def landings(clip: dict) -> dict:
    """{foot: share of the loop at which it lands}. A stretch that begins with the loop goes on
    from its end, unless the foot really comes down there."""
    if not clip.get("loop"):
        return {}
    start, whole, found = clip["keys"][0]["time"], duration(clip), {}
    for foot, spans in clip.get("plan", {}).get("plants", {}).items():
        shares = sorted(((low - start) / whole, (high - start) / whole) for low, high in spans)
        if len(shares) > 1 and shares[0][0] < 0.001 and shares[-1][1] > 0.999:
            shares = shares[1:]
        if shares:
            found[foot] = shares[-1][0] % 1
    return found


def peak_times(film: Film) -> list:
    """[(part, time)]: when hips, chest and each part of the sword arm turn fastest in the blow."""
    names = [name for name in dict.fromkeys((film.rig.root, film.rig.chest, *armed_parts(film)))
             if name in film.poses[0]]
    if "contact" not in film.plan or len(names) < 3 - (film.rig.root == film.rig.chest):
        return []
    contact, follow = (round((film.plan[name] - film.start) / film.step)
                       for name in ("contact", "follow"))
    peaks = []
    for name in names:
        # Each part has its own top of the wind-up: where it is furthest from the follow-through
        top = max(range(contact), key=lambda i: rot.angle(rot.between(
            film.poses[i][name], film.poses[follow][name])))
        fastest = max(range(top, follow), key=lambda i: rot.length(film.turned(name, i)))
        peaks.append((name, film.times[fastest] + film.step / 2))
    return peaks


# The gait


def headings(film: Film, name: str) -> list:
    """Where a part looks, in degrees to the left, at every moment."""
    ways = [rot.rotate(placed[name][0], (0, 0, -1)) for placed in film.placed]
    return [math.degrees(math.atan2(-way[0], -way[2])) for way in ways]


def phase_apart(one: list, two: list) -> float:
    """How far two motions of a loop run apart, 0 (together) to 180 degrees (against each other),
    read from their slowest wave."""
    count, angles = len(one) - 1, []
    for values in (one, two):
        parts = [sum(value * way(2 * math.pi * index / count) for index, value
                     in enumerate(values[:-1])) for way in (math.sin, math.cos)]
        angles.append(math.degrees(math.atan2(*parts)))
    return abs((angles[1] - angles[0] + 180) % 360 - 180)


def check_head(film: Film):
    """Whoever walks or runs keeps the eyes on the way: the head hardly nods and never shakes. An
    animal nods with every step, so this is for bodies on two legs."""
    head = film.rig.head
    if film.plan.get("kind") != "gait" or "_L" in "".join(film.rig.parts) or (
            head not in film.poses[0]):
        return None
    pitch = pitches(film, head)
    findings = [f"the head nods by {spread:.0f} degrees, limit {LIMITS['head pitch']}"
                ] if (spread := reach_of(pitch)) > LIMITS["head pitch"] else []
    speeds = [apart(one[head][0], two[head][0]) / film.step
              for one, two in zip(film.placed, film.placed[1:])]
    if (top := max(speeds)) > LIMITS["head speed"]:
        findings.append(f"the head shakes with {top:.0f} degrees/s at "
                        f"{film.times[speeds.index(top)]:.2f} s, limit {LIMITS['head speed']}")
    return findings


def check_gait(film: Film):
    """The trunk works against the legs, a two-legged rear leg pushes off long, and a run leaves
    the ground."""
    if film.plan.get("kind") != "gait" or not film.rig.legs:
        return None
    if not film.rig.arms:
        return four_legged_faults(film)
    findings = [f"{name} turns only {spread:.0f} degrees from side to side, wanted {wanted}"
                for name, wanted in ((film.rig.root, LIMITS["hip turn"]),
                                     (film.rig.chest, LIMITS["shoulder turn"]))
                if (spread := reach_of(headings(film, name))) < wanted]
    phase = phase_apart(*(headings(film, name) for name in (film.rig.root, film.rig.chest)))
    if phase < LIMITS["trunk phase"]:
        findings.append("the shoulders turn with the hips instead of against them, "
                        f"{phase:.0f} degrees apart, wanted {LIMITS['trunk phase']}")
    return [*findings, *push_faults(film)]


def reach_of(values: list) -> float:
    return max(values) - min(values)


def push_faults(film: Film):
    grounded = set()
    for side, start, end in ((side, *span) for side, spans in film.plan.get("plants", {}).items()
                             for span in spans):
        grounded |= {i for i, time in enumerate(film.times) if start <= time <= end}
        if end > film.times[-1] - 1e-6 and start > film.start + 1e-6:
            continue  # goes on behind the seam
        pose = film.poses[min(round((end - film.start) / film.step), len(film.poses) - 1)]
        bend = hinge_state(film, film.rig.legs[side], pose)[0]
        if bend > LIMITS["push-off knee"] and not film.plan.get("low"):
            yield f"the {side.lower()} knee is still bent by {bend:.0f} degrees at push-off"
    if film.plan.get("speed", 0) >= LIMITS["run from"] and len(grounded) == len(film.times):
        yield "there is always a foot on the ground: at this speed a body flies between steps"


def pitches(film: Film, name: str) -> list:
    """How far a part looks up, in degrees, at every moment."""
    return [math.degrees(math.asin(rot.clamp(rot.rotate(placed[name][0], (0, 0, -1))[1], -1, 1)))
            for placed in film.placed]


def four_legged_faults(film: Film) -> list:
    """Shoulders and hips rise in turn, and the head nods."""
    pitch = {name: pitches(film, name) for name in (film.rig.root, film.rig.chest, film.rig.head)}
    return [f"{name} tips only {spread:.0f} degrees up and down, wanted {LIMITS['trunk tip']}"
            for name in pitch if (spread := reach_of(pitch[name])) < LIMITS["trunk tip"]]


CHECKS = {
    "data": check_data, "loop": check_loop, "speed": check_speed, "roll": check_roll,
    "reversals": check_reversals, "wrist": check_wrist, "hinges": check_hinges,
    "arm in body": check_arm_in_body, "blade in body": check_blade_in_body, "feet": check_feet,
    "floor": check_floor, "root": check_root, "edge": check_edge, "contact": check_contact,
    "markers": check_markers,
    "start": check_start, "still": check_still, "next": check_next, "weight": check_weight,
    "order": check_order, "gait": check_gait, "head": check_head, "grip": check_grip,
    "legs": check_legs, "neck": check_neck, "tempo": check_tempo, "visible": check_visible,
    "blend": check_blend,
}


def inspect(clip: dict, following: dict | None = None, window=None, blended=None) -> dict:
    """{check: None if it does not apply, else the list of findings}"""
    if broken := next(faults(clip), None):
        return {"data": [broken]}
    film, extra = Film(clip), {"next": [following], "contact": [window], "blend": [blended]}
    results = {}
    for name, check in CHECKS.items():
        found = check(film, *extra.get(name, []))
        results[name] = None if found is None else list(found)
    return results


def verdict(rows: list, allowed: set) -> int:
    """The first line of the output, the same shape for every checker; returns the failures."""
    checks = [(name, found) for row in rows for name, found in row["checks"].items()
              if found is not None]
    failed = sum(bool(found) and name not in allowed for name, found in checks)
    print(f"{'FAIL' if failed else 'PASS'}  check_clip  {len(checks) - failed}/{len(checks)}")
    return failed


def report(clip: dict, results: dict, allowed: set) -> int:
    """Prints one clip; returns the number of findings that count."""
    failed = 0
    print(f"{clip['name']} ({clip['rig']}, {duration(clip):.2f} s, {len(clip['keys'])} keys)")
    for name, findings in results.items():
        for finding in findings or []:
            print(f"  {'allowed' if name in allowed else 'FAIL'}  {name}: {finding}")
        failed += bool(findings) and name not in allowed
    skipped = [name for name, findings in results.items() if findings is None]
    print(f"  passed {sum(found == [] for found in results.values())}, failed {failed}"
          + (f", not applicable: {', '.join(skipped)}" if skipped else ""))
    if clip.get("plan", {}).get("kind") == "strike" and not any(
            event["name"] == "ControlBack" for event in clip.get("events", [])):
        print("  no marker ControlBack: the player waits for the end of the clip")
    if len(results) > 1 and (peaks := peak_times(Film(clip))):
        print("  fastest turn (s): " + ", ".join(f"{name} {time:.2f}" for name, time in peaks))
    return failed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("clips", nargs="+", type=Path)
    parser.add_argument("--next", type=Path, help="clip that follows the last one")
    parser.add_argument("--chain", action="store_true", help="each clip leads into the next")
    parser.add_argument("--blend", action="store_true",
                        help="loops that fade into each other, each compared with the next")
    parser.add_argument("--contact", help="earliest,latest contact in seconds")
    parser.add_argument("--allow", default="", help="checks whose findings are accepted")
    parser.add_argument("--json", type=Path)
    parser.add_argument("--force", action="store_true", help="replace an existing report")
    options = parser.parse_args()
    allowed = {name.strip() for name in options.allow.split(",") if name.strip()}
    if unknown := allowed - set(CHECKS):
        parser.error(f"unknown checks: {', '.join(sorted(unknown))}; known: {', '.join(CHECKS)}")
    if options.json:
        inputs = [*options.clips, *([options.next] if options.next else [])]
        refuse_to_replace(options.json, inputs, options.force)
    window = [float(part) for part in options.contact.split(",")] if options.contact else None
    if window and not (numbers(window, 2) and window[0] <= window[1]):
        parser.error("--contact takes two times, for example 0.15,0.4")
    clips = [load(path) for path in options.clips]
    after = clips[1:] if options.chain else [None] * (len(clips) - 1)
    after.append(load(options.next) if options.next else None)
    if options.blend and len(clips) < 2:
        parser.error("--blend compares loops with each other; name at least two")
    faded = [*clips[1:], None] if options.blend else [None] * len(clips)
    everything = [{"clip": clip["name"], "file": str(path),
                   "checks": inspect(clip, following, window, blended)}
                  for path, clip, following, blended in zip(options.clips, clips, after, faded)]
    failed = verdict(everything, allowed)
    for clip, row in zip(clips, everything):
        report(clip, row["checks"], allowed)
    if options.json:
        options.json.write_text(json.dumps(everything, indent=2) + "\n", encoding="utf-8")
    print("A pass filters broken clips. Whether the motion is good, somebody has to see.")
    return 1 if failed else 0


if __name__ == "__main__":
    run(main)
