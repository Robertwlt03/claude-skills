"""The rigs as tables, forward kinematics, and a two-bone solver with a hinge.

Start:  imported by every script here, not started itself
Needs:  Python 3.10 or newer, nothing else
Axes as in Roblox: X right, Y up, -Z forward; one unit is one stud. In the rest pose no part is
turned. A clip holds, per joint, the turn against the parent in these axes, whatever the joints of
the real rig look like; the layers for Blender and Roblox convert from there.
"""

import math
from dataclasses import dataclass, field

import rotation as rot


@dataclass(frozen=True)
class Part:
    name: str
    parent: str | None
    joint: tuple  # where it turns, seen from the parent's own joint
    middle: tuple  # center of its box, seen from its joint
    size: tuple


@dataclass(frozen=True)
class Limb:
    """Three parts in a row: the upper one, the hinge below it, and the end."""

    upper: str
    lower: str
    end: str
    bend: int  # +1: the lower part folds forward (elbow), -1: backward (knee)
    pole: tuple = (0, 0, -1)  # where the hinge points in the parent's axes


@dataclass(frozen=True)
class Rig:
    name: str
    root: str  # the part that may move, not only turn
    chest: str
    head: str
    parts: dict
    arms: dict
    legs: dict
    solids: tuple  # boxes that no arm and no blade may enter
    ankles: dict = field(default_factory=dict)  # hock of a creature: part between hinge and foot
    slack: dict = field(default_factory=dict)  # studs a stiff limb may slide out of its joint

    def order(self):
        return list(self.parts.values())


def table(*rows):
    return {row[0]: Part(*row) for row in rows}


def human_side(sign, side):
    """Arm and leg of an R15 character, from the sizes of a jointed default rig."""
    return [
        (f"{side}UpperArm", "UpperTorso", (0.972 * sign, 1.447, 0), (0.501 * sign, -0.419, 0),
         (1.001, 1.242, 1.002)),
        (f"{side}LowerArm", f"{side}UpperArm", (0.501 * sign, -0.774, 0), (0, -0.275, 0),
         (1.001, 1.118, 1.002)),
        (f"{side}Hand", f"{side}LowerArm", (0, -0.807, 0), (0, -0.132, 0), (0.984, 0.316, 1.028)),
        (f"{side}UpperLeg", "LowerTorso", (0.5 * sign, 0, 0), (0, -0.471, 0),
         (0.993, 1.363, 0.973)),
        (f"{side}LowerLeg", f"{side}UpperLeg", (0, -0.920, 0), (0, -0.413, 0),
         (0.993, 1.301, 0.973)),
        (f"{side}Foot", f"{side}LowerLeg", (0, -1.009, 0), (0, -0.106, 0), (1.009, 0.312, 1.001)),
    ]


R15 = Rig(
    name="r15", root="LowerTorso", chest="UpperTorso", head="Head",
    parts=table(
        ("LowerTorso", None, (0, 2.190, 0), (0, 0.200, 0), (1.991, 0.401, 1.004)),
        ("UpperTorso", "LowerTorso", (0, 0.400, 0), (0, 0.849, 0), (1.943, 1.698, 1.004)),
        ("Head", "UpperTorso", (0, 1.698, 0), (0, 0.576, 0), (1.159, 1.182, 1.161)),
        *human_side(1, "Right"), *human_side(-1, "Left")),
    arms={side: Limb(f"{side}UpperArm", f"{side}LowerArm", f"{side}Hand", 1)
          for side in ("Right", "Left")},
    legs={side: Limb(f"{side}UpperLeg", f"{side}LowerLeg", f"{side}Foot", -1)
          for side in ("Right", "Left")},
    solids=("UpperTorso", "LowerTorso", "Head"),
)

# A limb in one piece cannot bend, so it gains reach by sliding in its joint. How far is geometry,
# not taste: the arm's box goes on for 0.5 studs past the shoulder, so an arm that slides along
# itself by less still overlaps the torso and no gap opens; 0.45 keeps a rim. The leg ends at the
# hip. It slides level along the underside of the torso, which is 1 stud deep: at 0.3, 70 % of
# the two faces still meet.
ARM_SLACK, LEG_SLACK = 0.45, 0.30

R6 = Rig(
    name="r6", root="Torso", chest="Torso", head="Head",
    parts=table(
        ("Torso", None, (0, 3, 0), (0, 0, 0), (2, 2, 1)),
        ("Head", "Torso", (0, 1, 0), (0, 0.5, 0), (1.2, 1.2, 1.2)),
        ("Right Arm", "Torso", (1, 0.5, 0), (0.5, -0.5, 0), (1, 2, 1)),
        ("Left Arm", "Torso", (-1, 0.5, 0), (-0.5, -0.5, 0), (1, 2, 1)),
        ("Right Leg", "Torso", (0.5, -1, 0), (0, -1, 0), (1, 2, 1)),
        ("Left Leg", "Torso", (-0.5, -1, 0), (0, -1, 0), (1, 2, 1))),
    arms={}, legs={}, solids=("Torso", "Head"),
    slack={"Right Arm": ARM_SLACK, "Left Arm": ARM_SLACK,
           "Right Leg": LEG_SLACK, "Left Leg": LEG_SLACK},
)


def animal_side(sign, side):
    """Front leg with the elbow behind it, hind leg with the knee in front and a hock behind."""
    return [
        (f"FrontUpper_{side}", "Chest", (0.42 * sign, -0.50, -1.15), (0, -0.40, 0.14),
         (0.42, 1.00, 0.55)),
        (f"FrontLower_{side}", f"FrontUpper_{side}", (0, -0.80, 0.28), (0, -0.50, -0.10),
         (0.32, 1.10, 0.36)),
        (f"FrontPaw_{side}", f"FrontLower_{side}", (0, -1.00, -0.20), (0, -0.13, -0.12),
         (0.44, 0.24, 0.62)),
        (f"HindUpper_{side}", "Hips", (0.42 * sign, -0.20, 0.25), (0, -0.40, -0.16),
         (0.50, 1.00, 0.75)),
        (f"HindLower_{side}", f"HindUpper_{side}", (0, -0.80, -0.32), (0, -0.36, 0.28),
         (0.34, 0.95, 0.42)),
        (f"HindHock_{side}", f"HindLower_{side}", (0, -0.72, 0.56), (0, -0.30, -0.07),
         (0.26, 0.72, 0.30)),
        (f"HindPaw_{side}", f"HindHock_{side}", (0, -0.58, -0.14), (0, -0.13, -0.12),
         (0.44, 0.24, 0.62)),
    ]


CREATURE = Rig(
    name="creature", root="Hips", chest="Chest", head="Head",
    parts=table(
        ("Hips", None, (0, 2.550, 0.90), (0, 0, 0.10), (1.10, 1.15, 1.30)),
        ("Chest", "Hips", (0, 0, -0.45), (0, 0, -0.75), (1.25, 1.35, 1.90)),  # joint in the hips
        ("Neck", "Chest", (0, 0.35, -1.50), (0, 0.35, -0.30), (0.65, 0.95, 0.70)),
        ("Head", "Neck", (0, 0.75, -0.55), (0, 0, -0.45), (0.75, 0.70, 1.30)),
        ("Tail1", "Hips", (0, 0.25, 0.75), (0, -0.10, 0.45), (0.30, 0.30, 0.95)),
        ("Tail2", "Tail1", (0, -0.20, 0.90), (0, -0.05, 0.45), (0.22, 0.22, 0.95)),
        *animal_side(1, "R"), *animal_side(-1, "L")),
    arms={},
    legs={f"{pair}_{side}": Limb(f"{pair}Upper_{side}", f"{pair}Lower_{side}",
                                 f"{pair}{end}_{side}", bend, pole)
          for side in ("R", "L")
          for pair, end, bend, pole in (("Front", "Paw", 1, (0, 0, 1)),
                                        ("Hind", "Hock", -1, (0, 0, -1)))},
    solids=(),
    ankles={"HindHock_R": "HindPaw_R", "HindHock_L": "HindPaw_L"},
)

RIGS = {rig.name: rig for rig in (R15, R6, CREATURE)}


def place_parts(rig: Rig, pose: dict, shift=(0, 0, 0), slides=None) -> dict:
    """World rotation and joint position of every part; `pose` holds the turns that are not 0.
    `slides` are parts that sit beside their joint, as shifts in the parent's axes."""
    placed, slides = {}, slides or {}
    for part in rig.order():
        turned = pose.get(part.name, rot.IDENTITY)
        if part.parent is None:
            placed[part.name] = turned, rot.add(part.joint, shift)
            continue
        above, spot = placed[part.parent]
        joint = rot.add(part.joint, slides.get(part.name, (0, 0, 0)))
        placed[part.name] = rot.multiply(above, turned), rot.add(spot, rot.rotate(above, joint))
    return placed


def on_part(placed: dict, name: str, point):
    """World position of a point given from the part's own joint."""
    turned, spot = placed[name]
    return rot.add(spot, rot.rotate(turned, point))


def depth_in_box(placed: dict, part: Part, point, shrink=0.94) -> float:
    """How deep a point sits in the part's box; below 0 is the distance outside."""
    turned, _ = placed[part.name]
    local = rot.rotate(rot.inverse(turned),
                       rot.sub(point, on_part(placed, part.name, part.middle)))
    gaps = [abs(local[i]) - part.size[i] / 2 * shrink for i in range(3)]
    outside = rot.length(tuple(max(gap, 0) for gap in gaps))
    return -outside if outside > 0 else -max(gaps)


@dataclass(frozen=True)
class Hinge:
    """Geometry of a limb: |a + turn(bend) * b| is the reach at each bend."""

    a: tuple  # upper joint to hinge
    b: tuple  # hinge to end joint
    straight: float  # turn around X at which the limb is longest
    swing: float
    fixed: float
    side: int

    def turn_for(self, bend):
        return self.straight + self.side * bend

    def reach(self, bend):
        return math.sqrt(self.fixed + 2 * self.swing * math.cos(math.radians(bend)))

    def bend_for(self, distance):
        share = (distance ** 2 - self.fixed) / (2 * self.swing)
        return math.degrees(math.acos(rot.clamp(share, -1, 1)))


def hinge_of(rig: Rig, limb: Limb) -> Hinge:
    a, b = rig.parts[limb.lower].joint, rig.parts[limb.end].joint
    cosine, sine = a[1] * b[1] + a[2] * b[2], a[2] * b[1] - a[1] * b[2]
    return Hinge(a, b, math.degrees(math.atan2(sine, cosine)), math.hypot(sine, cosine),
                 rot.dot(a, a) + rot.dot(b, b) + 2 * a[0] * b[0], limb.bend)


def solve_limb(hinge: Hinge, target, pole, low=3.0, high=146.0):
    """Turns of the upper part and the hinge that bring the end joint to `target`.

    `target` counts from the upper joint and `pole` is where the hinge should point, both in the
    parent's axes. Returns (upper turn, hinge turn, bend, miss); a miss above 0 means the target
    is out of reach by that much.
    """
    distance = rot.length(target)
    bend = rot.clamp(hinge.bend_for(distance), low, high)
    turned = rot.turn((1, 0, 0), hinge.turn_for(bend))
    whole = rot.add(hinge.a, rot.rotate(turned, hinge.b))
    upper = rot.multiply(rot.frame(target, pole), rot.inverse(rot.frame(whole, hinge.a)))
    return upper, turned, bend, abs(distance - hinge.reach(bend))


def arm_points(rig: Rig, placed: dict, limb: Limb) -> list:
    """Points along the lower half of the upper arm, the forearm and the hand, with a radius."""
    lower, end = rig.parts[limb.lower], rig.parts[limb.end]
    upper = [on_part(placed, limb.upper, rot.scale(lower.joint, share)) for share in (0.7, 0.85)]
    fore = [on_part(placed, limb.lower, rot.scale(end.joint, share))
            for share in (0, 0.25, 0.5, 0.75, 1)]
    return [(point, 0.85 * lower.size[0] / 2)
            for point in [*upper, *fore, on_part(placed, limb.end, end.middle)]]
