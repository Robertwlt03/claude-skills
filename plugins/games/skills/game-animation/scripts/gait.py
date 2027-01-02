"""Walk, run and creature gaits with feet that stay where they land.

Start:  imported by make_examples.py, not started itself
Needs:  Python 3.10 or newer, nothing else
During its stance a foot moves back under the body with exactly the ground speed, so it stands
still in the world. Everything else (height of the pelvis, lean, arms) hangs on the same phase.
Phase 0 is the moment the first leg lands. Gaits get 60 keys a second: at 16 studs a second a foot
slides visibly between keys that stand 1/30 apart. A body of another size plays the same clip at
another rate, see `for_size`.
"""

import math
from dataclasses import dataclass

import rotation as rot
from clip import FORMAT, Curve
from rigs import CREATURE, R15, Rig, hinge_of, on_part, place_parts, solve_limb
from strike import free_arm, hip_slides, on_the_ground, sole_to_ankle, stand


@dataclass(frozen=True)
class Gait:
    speed: float  # studs per second
    frames: int  # whole stride (both steps) at 30 frames per second
    stance: float  # share of the stride that a foot stands
    lift: float  # height of the swinging foot
    bob: float  # pelvis, lowest to highest
    high: float  # phase of the highest point after each landing, 0 to 0.5
    lean: tuple  # hips, chest
    turn: tuple  # hips, chest (against the hips)
    arms: tuple  # swing back, swing forward, elbow behind, elbow in front
    roll: tuple  # toes up at landing, heel up at the end of the stance
    sway: float = 0.0  # pelvis toward the standing foot
    drop: float = 0.0  # hip of the swinging leg falls, degrees
    ahead: float = 0.5  # share of the stance with the foot in front of the hip; less when faster
    knee: float = 8.0  # least bend of a standing leg; a runner lands on a bent knee
    peel: float = 0.5  # share of the stance after which the heel comes up
    drive: float = 0.8  # above 1 the knee is highest late in the swing, as the other foot leaves
    trunk: tuple = (0, 0, 0)  # four legs: hips pitch, shoulders drop, head nods, in degrees
    low: bool = False  # a crouched walk, whose knees stay bent on purpose


# Starting values for the R15 rig. 16 studs a second is Roblox's default speed and a run.
WALK = Gait(5.5, 24, 0.55, 0.26, 0.14, 0.27, (1, 4), (8, -22), (-28, 28, 12, 32), (18, 30),
            0.10, 4, 0.47, 5, 0.75)
JOG = Gait(10, 18, 0.34, 0.42, 0.16, 0.36, (3, 9), (9, -27), (-38, 34, 45, 80), (14, 30),
           0.06, 3, 0.44, 14, 0.55, 0.9)
RUN = Gait(16, 16, 0.24, 0.55, 0.20, 0.38, (6, 16), (10, -32), (-50, 42, 58, 98), (10, 30),
           0.05, 3, 0.42, 18, 0.55, 0.95)
SPRINT = Gait(26, 12, 0.18, 0.95, 0.24, 0.35, (7, 26), (12, -40), (-68, 64, 70, 108), (-6, 32),
              0.03, 3, 0.40, 18, 0.65, 1.1)

FULL_SWEEP = 2.4  # studs under a standing foot from which heel and pelvis rise all the way


def stride(gait: Gait) -> float:
    return gait.speed * gait.frames / 30


def size_of_step(gait: Gait) -> float:
    """0 to 1. A body rolls over a short step lower than over a long one. Without this the knees
    of a slow walk would stay bent all the way."""
    return min(1.0, stride(gait) * gait.stance / FULL_SWEEP) ** 2


def ease(u):
    return u * u * (3 - 2 * u)


def foot_path(gait: Gait, phase: float) -> tuple:
    """(forward, height, pitch) of a foot that lands at phase 0, against the hip.
    The swing leaves and lands moving back a little, so the foot is not thrown to a stop."""
    whole, sweep = stride(gait), stride(gait) * gait.stance
    toes, heel = gait.roll[0], gait.roll[1] * size_of_step(gait)
    if phase < gait.stance:
        u = phase / gait.stance
        pitch = -toes * (1 - ease(min(u / 0.35, 1)))
        if u > gait.peel:
            pitch = heel * ease((u - gait.peel) / (1 - gait.peel))
        return sweep * (gait.ahead - u), 0.0, pitch
    u = (phase - gait.stance) / (1 - gait.stance)
    back = -0.45 * (whole - sweep)  # a share of the ground's speed during the swing
    forward = (sweep * (gait.ahead - 1) * (1 - ease(u)) + sweep * gait.ahead * ease(u)
               + back * u * (1 - u) * (1 - 2 * u))
    height = gait.lift * math.sin(math.pi * u ** gait.drive) ** 2
    return forward, height, heel + (-toes - heel) * ease(u)


def wave(phase, high, low_value, high_value):
    """One period of a smooth curve with its top at `high`, its bottom half a period later."""
    share = 0.5 + 0.5 * math.cos(2 * math.pi * (phase - high))
    return low_value + (high_value - low_value) * share


def leg_reach(rig: Rig, side: str, knee: float) -> float:
    if side in rig.legs:
        return hinge_of(rig, rig.legs[side]).reach(knee)
    return rig.parts[f"{side} Leg"].size[1]


def biped_clip(name: str, gait: Gait, rig: Rig = R15) -> dict:
    """A seamless walk or run on the spot, for a character with two legs."""
    count = gait.frames * 2
    poses = [biped_frame(rig, gait, index / count) for index in range(count)]
    height = common_height(rig, poses, gait.knee)
    keys = []
    for index, (pose, shift, feet) in enumerate(poses):
        shift = rot.add(shift, (0, height, 0))
        placed = place_parts(rig, pose, shift)
        feet = {side: within_reach(rig, placed, side, foot, gait.knee)
                for side, foot in feet.items()}
        slides = hip_slides(rig, placed, feet)
        legs, _ = stand(rig, pose, shift, feet, slides)
        if not rig.legs:
            shift = on_the_ground(rig, {**pose, **legs}, shift, slides)
        keys.append({"time": index / 60, "joints": {**pose, **legs}, "root": shift,
                     **({"shifts": slides} if slides else {})})
    return gait_clip(name, rig, gait, keys, {"Left": 0.0, "Right": 0.5})


def gait_clip(name, rig, gait, keys, landings) -> dict:
    period = gait.frames / 30
    keys.append({**keys[0], "time": period})
    events = [{"time": max(phase * period, 1 / 60), "name": "Footstep"}
              for phase in sorted(set(landings.values()))]
    spans = {foot: [(max(phase + turn, 0), min(phase + gait.stance + turn, 1)) for turn in (-1, 0)]
             for foot, phase in landings.items()}
    plants = {foot: [[start * period, end * period] for start, end in pairs if end > start]
              for foot, pairs in spans.items()}
    return {"format": FORMAT, "name": name, "rig": rig.name, "loop": True,
            "priority": "Movement", "keys": keys, "events": events,
            "plan": {"kind": "gait", "speed": gait.speed, "stride": stride(gait), "plants": plants,
                     **({"low": True} if gait.low else {})}}


def biped_frame(rig: Rig, gait: Gait, phase: float) -> tuple:
    """(upper body pose, root shift, feet). Left lands at phase 0, right at 0.5."""
    def delayed(share):  # chest, arms and forearms follow a little later than the hips
        return phase - share

    hip_turn = wave(phase, 0.5, -gait.turn[0], gait.turn[0])
    chest_turn = wave(delayed(0.02), 0.5, -gait.turn[1], gait.turn[1])
    tilt = wave(phase, 0.25, -gait.drop, gait.drop)
    hips = rot.euler(-gait.lean[0], hip_turn, tilt)
    chest = rot.euler(-gait.lean[1], chest_turn, -1.5 * tilt)
    if rig.root == rig.chest:
        hips = trunk = rot.euler(-sum(gait.lean), hip_turn / 2, tilt / 2)
        pose = {rig.root: hips}
    else:
        trunk, pose = rot.multiply(hips, chest), {rig.root: hips, rig.chest: chest}
    level = rot.euler(-0.35 * sum(gait.lean), 0, 0)
    pose[rig.head] = rot.multiply(rot.inverse(trunk), level)
    back, front, open_, closed = gait.arms
    for side, high in (("Right", 0.0), ("Left", 0.5)):  # the arm swings with the other leg
        swing = wave(delayed(0.03), high, back, front)
        pose.update(free_arm(rig, side, swing + sum(gait.lean), 6, 8,
                             wave(delayed(0.07), high, open_, closed)))
    rise = wave(2 * phase, 2 * gait.high, 0, gait.bob * size_of_step(gait))
    shift = (wave(phase, 0.25, gait.sway, -gait.sway), rise, 0)
    feet = {}
    for side, landing, sign in (("Left", 0.0, -1), ("Right", 0.5, 1)):
        forward, height, pitch = foot_path(gait, (phase - landing) % 1)
        wide = 0.5 * sign * (1 if not rig.legs else 0.8 if gait.stance > 0.4 else 0.6)
        pitch = pitch if side in rig.legs else 0
        feet[side] = (wide, height, -forward), 0.0, pitch
    return pose, shift, feet


def common_height(rig: Rig, poses: list, knee: float) -> float:
    """How far the pelvis must sink so that every foot on the ground can be reached."""
    return min(0.0, *(room_under(rig, place_parts(rig, pose, shift), side, foot, knee)
                      for pose, shift, feet in poses for side, foot in feet.items()
                      if foot[0][1] == 0))  # a leg in the air may fall short of its path


def within_reach(rig: Rig, placed: dict, side: str, foot: tuple, knee: float) -> tuple:
    """A foot in the air flies as high as its leg needs, or the knee would snap straight and bend
    again just before it lands."""
    (right, height, back), yaw, pitch = foot
    if height == 0 or side not in rig.legs:
        return foot
    return (right, height + max(-room_under(rig, placed, side, foot, knee), 0), back), yaw, pitch


def room_under(rig: Rig, placed: dict, side: str, foot: tuple, knee: float) -> float:
    """How far the hip may rise, or must sink if below 0, for the leg to reach its foot."""
    sole, yaw, pitch = foot
    if side in rig.legs:
        upper = rig.legs[side].upper
        goal = sole_to_ankle(rig, rig.legs[side].end, rot.turn((0, 1, 0), yaw), sole, pitch)[1]
    else:
        upper, goal = f"{side} Leg", sole
    gap = rot.sub(on_part(placed, rig.root, rig.parts[upper].joint), goal)
    room = leg_reach(rig, side, knee) ** 2 - gap[0] ** 2 - gap[2] ** 2
    if room <= 0:
        raise ValueError(f"{side} leg cannot reach a step of this length; "
                         "shorten the stride (fewer frames) or the stance")
    return math.sqrt(room) - gap[1]


# Four legs

# Landing phases. A walk is hind left, front left, hind right, front right.
FOUR_BEAT = {"Hind_L": 0.0, "Front_L": 0.25, "Hind_R": 0.5, "Front_R": 0.75}
TROT = {"Hind_L": 0.0, "Front_R": 0.0, "Hind_R": 0.5, "Front_L": 0.5}
CREATURE_WALK = Gait(3.0, 30, 0.62, 0.55, 0.08, 0.25, (0, 0), (6, -12), (0, 0, 0, 0), (0, 24),
                     0.08, 5, 0.48, trunk=(6, 9, 10))
CREATURE_TROT = Gait(8.0, 16, 0.40, 0.65, 0.20, 0.30, (0, 0), (4, -8), (0, 0, 0, 0), (0, 30),
                     0.0, 2, 0.46, trunk=(4, 4, 7))


def for_size(gait: Gait, size: float) -> tuple:
    """(playback rate, ground speed) for a body `size` times as tall that plays the clip of the
    body of size 1. The angles stay, strides grow with the body, steps slow down with the square
    root of it, as in animals. The engine has to scale the shift of the root with the model.
    At rate 1 the scaled body covers `gait.speed * size`; that is the number a rate is counted from,
    see `matchSpeed` in ClipPlayer.luau."""
    if not size > 0:
        raise ValueError(f"a body of size {size} has no stride")
    rate = 1 / math.sqrt(size)
    return rate, gait.speed * size * rate


def creature_clip(name: str, gait: Gait, landings: dict, rig: Rig = CREATURE) -> dict:
    """A seamless walk or trot on the spot, for a four-legged body. It crouches just enough for
    every foot on the ground to be reached."""
    for crouch in range(0, 14):
        keys, worst = creature_keys(rig, gait, landings, crouch / 20)
        if worst < 0.02:
            break
    else:
        raise ValueError(f"a leg misses its step by {worst:.2f}; shorten the stride or the stance")
    feet = {f"{leg[:-2]}Paw_{leg[-1]}": landing for leg, landing in landings.items()}
    return gait_clip(name, rig, gait, keys, feet)


def creature_keys(rig: Rig, gait: Gait, landings: dict, crouch: float) -> tuple:
    """(keys, worst miss of a foot on the ground)"""
    tail = [Curve([0, 0.25, 0.5, 0.75, 1], [0, degrees, 0, -degrees, 0], loop=True)
            for degrees in (18, 30)]
    keys, worst = [], 0.0
    for index in range(gait.frames * 2):
        phase = index / gait.frames / 2
        pose, shift = creature_frame(gait, phase, tail, crouch)
        for leg, landing in landings.items():
            path = foot_path(gait, (phase - landing) % 1)
            legs, miss = creature_leg(rig, pose, shift, leg, path)
            pose.update(legs)
            worst = max(worst, miss if path[1] == 0 else 0)
        keys.append({"time": index / 60, "joints": pose, "root": shift})
    return keys, worst


def creature_frame(gait: Gait, phase: float, tail: list, crouch: float) -> tuple:
    """Body, head and tail. Hips and shoulders rise with their own pair of legs, so the back works
    like a hinge; the shoulder of the swinging front leg drops, the head nods with every front
    step, and the tail comes after the hips."""
    pitch, drop, nods = gait.trunk
    turn = wave(phase, 0.0, -gait.turn[0], gait.turn[0])
    tilt = wave(phase, 0.25, -gait.drop, gait.drop)
    lift = wave(2 * phase, 0.2, -pitch, pitch)
    shoulders = wave(phase, 0.55, -drop, drop)
    nod = wave(2 * phase, 0.85, -nods, nods)
    chest_turn = wave(phase, 0.05, -gait.turn[1], gait.turn[1])
    away = turn + chest_turn  # neck and head share the way back, so that the eyes stay in front
    pose = {"Hips": rot.euler(lift, turn, tilt),
            "Chest": rot.euler(-1.7 * lift, chest_turn, shoulders - tilt),
            "Neck": rot.euler(0.7 * lift + nod, -0.6 * away, -0.6 * shoulders),
            "Head": rot.euler(-0.6 * nod, -0.6 * away, -0.4 * shoulders),
            "Tail1": rot.euler(-26 + wave(2 * phase, 0.45, -7, 7), tail[0].at((phase - 0.12) % 1),
                               0),
            "Tail2": rot.euler(20 + wave(2 * phase, 0.75, -11, 11),
                               tail[1].at((phase - 0.30) % 1), 0)}
    rise = wave(2 * phase, 2 * gait.high, -gait.bob, 0) - crouch
    return pose, (wave(phase, 0.25, gait.sway, -gait.sway), rise, 0)


def creature_leg(rig: Rig, pose: dict, shift, leg: str, path: tuple) -> tuple:
    """Upper leg, lower leg, hock and paw for one foot of the path; (turns, miss)."""
    forward, height, heel = path
    limb = rig.legs[leg]
    paw = rig.ankles.get(limb.end, limb.end)
    placed = place_parts(rig, pose, shift)
    above, spot = placed[rig.parts[limb.upper].parent]
    hip = rot.add(spot, rot.rotate(above, rig.parts[limb.upper].joint))
    rest = place_parts(rig, {})[paw][1]
    sole = rest[0] * 0.9, height, rest[2] - forward
    foot, ankle = sole_to_ankle(rig, paw, rot.IDENTITY, sole, heel)
    end = foot
    if paw != limb.end:  # the hock leans forward as the heel comes up
        end = rot.turn((1, 0, 0), -(heel * 1.2 + 14 * forward / rig.parts[limb.end].size[1] / 2))
        ankle = rot.sub(ankle, rot.rotate(end, rig.parts[paw].joint))
    back = rot.inverse(above)
    upper, lower, _, miss = solve_limb(hinge_of(rig, limb), rot.rotate(back, rot.sub(ankle, hip)),
                                       rot.rotate(back, limb.pole))
    turns = {limb.upper: upper, limb.lower: lower,
             limb.end: rot.multiply(rot.inverse(rot.chain(above, upper, lower)), end)}
    if paw != limb.end:
        turns[paw] = rot.multiply(rot.inverse(end), foot)
    return turns, miss
