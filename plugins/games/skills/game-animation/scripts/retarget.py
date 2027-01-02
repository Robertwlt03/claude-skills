"""Moves a recorded motion from another skeleton onto the R15 rig, in plain Python.

Start:  imported by blender_clip.py, not started itself
Needs:  Python 3.10 or newer, nothing else
A source frame says for every mapped part where
its joint is and how it is turned, in the axes of rigs.py. Rest poses may differ (T-pose against
hanging arms): the trunk takes over the turn since the rest pose, arms and legs take over the
directions of their bones, and elbow and knee are solved again, so that they bend in one plane.
"""

import rotation as rot
from clip import FORMAT
from rigs import R15, Rig, hinge_of, solve_limb

# Names that free motion libraries give their bones, without the prefix before the colon
COMMON_NAMES = {
    "LowerTorso": "Hips", "UpperTorso": "Spine2", "Head": "Head",
    **{f"{side}{part}": f"{side}{bone}" for side in ("Left", "Right")
       for part, bone in (("UpperArm", "Arm"), ("LowerArm", "ForeArm"), ("Hand", "Hand"),
                          ("UpperLeg", "UpLeg"), ("LowerLeg", "Leg"), ("Foot", "Foot"))}}


def chosen_motion(names: list, wanted: str | None) -> str:
    """The motion to read. A library file holds dozens, and taking the first one without a word
    would hand over the wrong clip under the right name. FBX puts the skeleton before a bar, as in
    "Armature|Run", so the last piece is enough."""
    if wanted is None:
        if len(names) == 1:
            return names[0]
        raise ValueError(f"the file holds {len(names)} motions, name one with --motion: "
                         f"{', '.join(sorted(names))}")
    fitting = [name for name in names if name == wanted] or [
        name for name in names if wanted in name.split("|")]
    if len(fitting) != 1:
        raise ValueError(f"{len(fitting)} motions are called {wanted}; the file has "
                         f"{', '.join(sorted(names))}")
    return fitting[0]


def facing(rest: dict) -> float:
    """Degrees the source must turn around Y so that it looks along -Z. Found from its hips."""
    across = rot.sub(rest["RightUpperLeg"][1], rest["LeftUpperLeg"][1])
    return rot.signed_angle((across[0], 0, across[2]), (1, 0, 0), (0, 1, 0))


def turned_around(placed: dict, degrees: float) -> dict:
    turn = rot.turn((0, 1, 0), degrees)
    return {name: (rot.multiply(turn, own), rot.rotate(turn, spot))
            for name, (own, spot) in placed.items()}


def retarget_frame(rig: Rig, rest: dict, placed: dict, size: float) -> tuple:
    """(turns, root shift) of one frame; `size` is target height by source height."""
    world = {name: rot.multiply(placed[name][0], rot.inverse(rest[name][0])) for name in rest}
    pose = {rig.root: world[rig.root]}
    for name in (rig.chest, rig.head):
        above = rig.parts[name].parent
        pose[name] = rot.multiply(rot.inverse(world[above]), world[name])
    for limb in (*rig.arms.values(), *rig.legs.values()):
        above = world[rig.parts[limb.upper].parent]
        pose.update(copied_limb(rig, limb, above, placed, world[limb.end]))
    shift = rot.scale(rot.sub(placed[rig.root][1], rest[rig.root][1]), size)
    return pose, shift


def copied_limb(rig: Rig, limb, above, placed: dict, end) -> dict:
    """The same bone directions with the target's lengths and a clean hinge. Half of the hand's
    twist goes into the forearm; a foot keeps its own."""
    hinge = hinge_of(rig, limb)
    start, middle, stop = (placed[name][1] for name in (limb.upper, limb.lower, limb.end))
    first, second = rot.unit(rot.sub(middle, start)), rot.unit(rot.sub(stop, middle))
    target = rot.add(rot.scale(first, rot.length(hinge.a)), rot.scale(second, rot.length(hinge.b)))
    line = rot.unit(target)
    pole = rot.across(first, line)
    if rot.length(pole) < 0.03:  # a straight limb has no elbow to copy; forward or back will do
        pole = rot.across(rot.rotate(end, (0, 0, limb.bend)), line)
    back = rot.inverse(above)
    upper, lower, _, _ = solve_limb(hinge, rot.rotate(back, target), rot.rotate(back, pole))
    last = rot.multiply(rot.inverse(rot.chain(above, upper, lower)), end)
    if limb in rig.arms.values():
        twist, _ = rot.split_twist(last, (0, 1, 0))
        half = rot.turn((0, 1, 0), twist / 2)
        lower, last = rot.multiply(lower, half), rot.multiply(rot.inverse(half), last)
    return {limb.upper: upper, limb.lower: lower, limb.end: last}


def hanging(rig: Rig, rest: dict) -> dict:
    """The source's rest pose with the turn each arm needs to point where the target's arm rests,
    so that a hand held in a T-pose is not read as a hand turned by 90 degrees."""
    fixed = dict(rest)
    for limb in rig.arms.values():
        way = rot.sub(rest[limb.end][1], rest[limb.lower][1])
        own, spot = rest[limb.end]
        turn = rot.shortest(way, rig.parts[limb.end].joint)
        fixed[limb.end] = rot.multiply(turn, own), spot
    return fixed


def retargeted(name: str, rest: dict, frames: list, fps: float, rig: Rig = R15,
               in_place=False) -> dict:
    """A clip from a source rest pose and its frames: {part: (turn, joint position)}."""
    if missing := {*rig.parts} - {*rest}:
        raise ValueError(f"no bone for {', '.join(sorted(missing))}")
    degrees = facing(rest)
    rest = turned_around(rest, degrees)
    ground = min(spot[1] for _, spot in rest.values())
    size = (rig.parts[rig.root].joint[1] - 0.26) / (rest["LeftUpperLeg"][1][1] - ground)
    fixed = hanging(rig, rest)
    keys = []
    for index, placed in enumerate(frames):
        pose, shift = retarget_frame(rig, fixed, turned_around(placed, degrees), size)
        keys.append({"time": index / fps, "joints": pose, "root": shift})
    if in_place:
        flatten(keys)
    return {"format": FORMAT, "name": name, "rig": rig.name, "loop": False, "priority": "Action",
            "keys": keys, "events": [], "plan": {"kind": "action", "turned": degrees}}


def flatten(keys: list):
    """Takes the even part of the travel out, so that sway and lunges stay."""
    first, last = keys[0]["root"], keys[-1]["root"]
    for index, key in enumerate(keys):
        gone = rot.scale(rot.sub(last, first), index / (len(keys) - 1))
        key["root"] = rot.sub(key["root"], (gone[0], 0, gone[2]))
