"""What arms like, and the left hand on the second grip of a weapon that the right arm holds.

Start:  imported by strike.py, not started itself
Needs:  Python 3.10 or newer, nothing else
The right arm is solved first and alone. Then, at every frame of the finished motion, the left arm
reaches for its place on the handle: the palm on the grip, the fist around the handle. The forearm
turns first, as in a person, and the wrist bends only by what is left. Where the elbow goes is
picked for all frames together, so that it stays out of the chest and never jumps. Where the arm is
too short, the report says by how much: then the pose has to bring the hands closer.
"""

import math

import rotation as rot
from rigs import Rig, arm_points, depth_in_box, hinge_of, on_part, place_parts, solve_limb

DOWN = (0, -1, 0)
FIST = (0.0, -0.5, -0.866)  # a handle in a relaxed fist, 60 degrees off the forearm
PALM = (0, -0.290, 0)
STIFF_PALM = (-0.5, -1.5, 0)  # end of an arm in one piece
MOST_TURN = 85  # degrees the forearm turns in before the wrist has to help
LOOSE = 15  # degrees a handle may run across the fist before the wrist follows
ROUNDS = 6  # the wrist moves the palm, the palm moves the wrist: this often settles it
WRIST = {"flex": 70, "side": 30, "twist": 85}  # legal while solving; the check allows a bit more
LONGEST_REACH = 1.12  # share of arm without hand that a palm reaches with a bent wrist
STEP = 15  # degrees between two places of the elbow that are tried
BLUR = (1, 2, 3, 4, 3, 2, 1)  # weights that smooth the way of the elbow over the frames


def second_grip(rig: Rig, at: float, underhand=False) -> dict:
    """Where the left hand holds: `at` studs from the right one toward the tip, below 0 toward the
    end of the handle. Underhand, the little finger looks at the tip, as on a staff."""
    way = -1 if underhand else 1
    if "Left" in rig.arms:
        return {"part": rig.arms["Left"].end, "grip": PALM, "fist": rot.scale(FIST, way), "at": at}
    return {"part": "Left Arm", "grip": STIFF_PALM, "fist": (0.0, 0.0, -1.0 * way), "at": at}


def second_spot(placed: dict, held: dict) -> tuple:
    """World place of the second grip and the way the handle runs there, toward the tip."""
    place = rot.add(held["grip"], rot.scale(held["blade"], held["second"]["at"]))
    return on_part(placed, held["part"], place), rot.rotate(placed[held["part"]][0], held["blade"])


# What an arm likes


def wished_pole(hand):
    """Where the elbow goes on its own, in the chest's axes, for a hand seen from the shoulder:
    down and a little back; out and forward for a raised hand; in front of a chest that the hand
    crosses. In between, the three are mixed."""
    high = rot.clamp((hand[1] - 0.3) / 1.5, 0, 1)
    across = rot.clamp(-hand[0] / 1.2, 0, 1) * (1 - high)
    shares = 1 - high - across, high, across
    poles = (0.45, -1, 0.35), (0.8, -0.25, -0.25), (0.15, -1, -0.55)
    return tuple(sum(share * pole[i] for share, pole in zip(shares, poles)) for i in range(3))


def overreach(*shares) -> float:
    """Price of a wrist: little within its range, more past it, much where the check refuses."""
    return sum(0.3 * share ** 2 + 30 * max(abs(share) - 1, 0) + 200 * max(abs(share) - 1.1, 0)
               for share in shares)


def arm_slide(grip, distance: float, slack: float) -> tuple:
    """(slide along an arm in one piece, what is still missing) for a grip that should lie this far
    from the shoulder. Out for a reach, back for a wind-up, never past the slack."""
    beside = math.hypot(grip[0], grip[2])
    wanted = math.sqrt(max(distance ** 2 - beside ** 2, 0)) + grip[1]
    return rot.clamp(wanted, -slack, slack), max(wanted - slack, 0)


def crowding(rig: Rig, placed: dict, limb, solids) -> float:
    """Price of an arm that lies in one of the solid parts: some when it touches, much from where
    the check refuses it."""
    points = arm_points(rig, placed, limb)
    deepest = [max(depth_in_box(placed, rig.parts[name], point) + radius
                   for point, radius in points) for name in solids]
    return sum(8 * max(depth - 0.10, 0) + 60 * max(depth - 0.24, 0) for depth in deepest)


# The left hand


def other_hand_price(rig: Rig, held: dict, hand, blade) -> float:
    """What a direction of the weapon costs the left arm: much when the second grip is out of its
    reach. `hand` counts from the right shoulder, both are in the chest's axes."""
    if "second" not in held:
        return 0.0
    ours, theirs = (rig.arms[side] for side in ("Right", "Left"))
    spot = rot.add(hand, rot.scale(blade, held["second"]["at"]))
    away = rot.sub(rot.add(spot, rig.parts[ours.upper].joint), rig.parts[theirs.upper].joint)
    return 20 * max(rot.length(away) - LONGEST_REACH * hinge_of(rig, theirs).reach(3), 0)


def left_hand(rig: Rig, shots: list, held: dict) -> tuple:
    """(the same shots with the left hand on the second grip, what it misses in studs per shot).
    A shot is (turns, root shift, slides), as `place_parts` takes them."""
    reaches = [LeftReach(rig, shot, held) for shot in shots]
    if "Left" in rig.arms:
        spots = smooth(elbow_way([[reach.at(swivel) for swivel in range(-180, 180, STEP)]
                                  for reach in reaches]))
    else:
        spots = [0.0] * len(shots)
    rows, gaps = [], []
    for (pose, shift, slides), reach, swivel in zip(shots, reaches, spots):
        arm = reach.at(swivel)
        rows.append(({**pose, **arm["turns"]}, shift, {**slides, **arm["slides"]}))
        gaps.append(arm["miss"])
    return rows, gaps


class LeftReach:
    """The left arm at one moment: where it has to go, and the poses that get it there."""

    def __init__(self, rig: Rig, shot: tuple, held: dict):
        self.rig, self.second = rig, held["second"]
        placed = place_parts(rig, *shot)
        spot, way = second_spot(placed, held)
        back = rot.inverse(placed[rig.chest][0])
        part = rig.arms["Left"].upper if "Left" in rig.arms else self.second["part"]
        self.shoulder = rig.parts[part].joint
        self.target = rot.rotate(back, rot.sub(spot, on_part(placed, rig.chest, self.shoulder)))
        self.handle = rot.rotate(back, way)
        self.still = {rig.chest: (rot.IDENTITY, (0, 0, 0)), rig.head: (
            rot.multiply(back, placed[rig.head][0]), rig.parts[rig.head].joint)}

    def at(self, swivel: float) -> dict:
        """The arm with its elbow `swivel` degrees away from where it likes to be."""
        if "Left" not in self.rig.arms:
            return self.stiff()
        limb = self.rig.arms["Left"]
        hinge = hinge_of(self.rig, limb)
        x, *rest = wished_pole((-self.target[0], *self.target[1:]))
        wish, wrist = (-x, *rest), self.target
        for _ in range(ROUNDS):
            pole = rot.rotate(rot.turn(wrist, swivel), rot.across(wish, rot.unit(wrist)))
            upper, bent, _, miss = solve_limb(hinge, wrist, pole)
            forearm = rot.multiply(upper, bent)
            twist, bend = fist_turns(self.second["fist"],
                                     rot.rotate(rot.inverse(forearm), self.handle))
            half = rot.turn(DOWN, twist / 2)  # half in the forearm, half in the wrist
            hand = rot.chain(forearm, half, half, bend)
            wrist = rot.sub(self.target, rot.rotate(hand, self.second["grip"]))
        side, _, flex = rot.to_vector(bend)
        cost = 1.4 * (1 - math.cos(math.radians(swivel))) + overreach(
            flex / WRIST["flex"], side / WRIST["side"], twist / WRIST["twist"])
        return {"miss": miss, "slides": {}, "upper": upper, "hand": hand, "swivel": swivel,
                "cost": cost + self.crowded(upper, rot.multiply(forearm, half), hand),
                "turns": {limb.upper: upper, limb.lower: rot.multiply(bent, half),
                          limb.end: rot.multiply(half, bend)}}

    def crowded(self, *turns) -> float:
        """Price of an arm that lies in chest or head, measured at the points the check looks at."""
        limb, spot, placed = self.rig.arms["Left"], self.shoulder, dict(self.still)
        for part, turned in zip((limb.upper, limb.lower, limb.end), turns):
            if part != limb.upper:
                spot = rot.add(spot, rot.rotate(above, self.rig.parts[part].joint))
            placed[part], above = (turned, spot), turned
        return crowding(self.rig, placed, limb, self.still)

    def stiff(self) -> dict:
        part, grip = self.second["part"], self.second["grip"]
        slide, miss = arm_slide(grip, rot.length(self.target), self.rig.slack[part])
        turned = rot.shortest(rot.add(grip, (0, -slide, 0)), self.target)
        return {"miss": miss, "turns": {part: turned},
                "slides": {part: rot.rotate(turned, (0, -slide, 0))}}


def elbow_way(rows: list) -> list:
    """The cheapest way of the elbow through all frames, as swivels; a jump costs a lot."""
    best = [(arm["cost"], [arm["swivel"]]) for arm in rows[0]]
    for before, after in zip(rows, rows[1:]):
        best = [min((cost + arm["cost"] + (rot.angle(rot.between(
            old["upper"], arm["upper"])) / 12) ** 2 + (rot.angle(rot.between(
                old["hand"], arm["hand"])) / 15) ** 2, [*way, arm["swivel"]])
            for (cost, way), old in zip(best, before)) for arm in after]
    return min(best)[1]


def smooth(swivels: list) -> list:
    """The same way without its steps of 15 degrees; 180 and -180 are one place."""
    even = swivels[:1]
    for swivel in swivels[1:]:
        even.append(even[-1] + (swivel - even[-1] + 180) % 360 - 180)
    half, last = len(BLUR) // 2, len(even) - 1
    return [sum(weight * even[max(0, min(index + step, last))]
                for step, weight in enumerate(BLUR, -half)) / sum(BLUR)
            for index in range(len(even))]


def fist_turns(fist, handle) -> tuple:
    """(turn of the forearm in degrees, bend of the wrist) that lay a fist around a handle, both
    given in the forearm's axes. The handle may run a little across the fist, as in a loose grip."""
    twist = rot.signed_angle(rot.across(fist, DOWN), rot.across(handle, DOWN), DOWN)
    twist = rot.clamp(twist, -MOST_TURN, MOST_TURN)
    straight = rot.shortest(rot.rotate(rot.turn(DOWN, twist), fist), handle)
    left = max(1 - LOOSE / max(rot.angle(straight), LOOSE), 0)
    more, bend = rot.split_twist(rot.part_way(rot.IDENTITY, straight, left), DOWN)
    return twist + more, bend
