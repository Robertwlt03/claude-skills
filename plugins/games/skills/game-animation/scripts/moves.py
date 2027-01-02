"""More worked examples: a jab, two hands on a weapon, start, stop, crouch and death.

Start:  imported by make_examples.py, which writes them: --only jab,two-handed,transitions,low,death
Needs:  Python 3.10 or newer, nothing else
Copy the nearest one and change its keys; the fields are explained at the top of strike.py. All
times and poses are mine: they pass the checks and were looked at as strips, no game has run them.
"""

from dataclasses import replace

import gait
import rotation as rot
from hands import second_grip
from rigs import R6, R15
from strike import action_clip, fist, strike_clips, weapon

CALM = {"hips": (0, 0, 0), "chest": (2, 0, 0), "head": (0, 0, 0), "move": (0, -0.05, 0),
        "left": (2, 8, 5, 18), "right": (4, 8, 5, 20)}
FEET = {"Left": (-0.5, 0.05, 4), "Right": (0.5, -0.05, -6)}

# A jab on the six-part rig, right foot and right fist in front. The reach comes from three places:
# the right shoulder already points at the target, the hips go in, and the arm leaves its shoulder
# by up to 0.45 studs, which the eye reads as an arm that stretches. A body that turned much further
# in the blow would throw the fist sideways, because an arm in one piece has no elbow to make up
# for it.
READY = {"hips": (4, 36, 0), "head": (0, 0, 0), "move": (0, -0.05, 0), "left": (62, 8, 0, 0),
         "hand": (-0.45, -0.30, 1.30), "blade": (-0.10, 0.10, 1)}
JAB_STANCE = {"Left": (-0.60, -0.50, 12), "Right": (0.60, 0.55, 0)}
JAB = [
    {"at": 0, "feet": JAB_STANCE, **READY},
    {"at": 0.13, "name": "windup", "hips": (0, 36, 6), "move": (0, -0.08, -0.24),
     "left": (70, 4, 0, 0), "hand": (-0.30, -0.47, 1.00), "blade": (0.07, 0.08, 0.82)},
    {"at": 0.23, "name": "contact", "thrust": True, "hips": (1, 63, -5), "move": (0, -0.12, 0.32),
     "left": (50, 14, 0, 0), "hand": (-0.19, -0.27, 1.89), "blade": (-0.12, 0, 1),
     "feet": {"Left": (-0.60, -0.50, 12), "Right": (0.55, 0.95, 0)}},
    {"at": 0.30, "name": "follow", "hips": (5, 61, 6), "move": (0, -0.14, 0.44),
     "left": (46, 16, 0, 0), "hand": (-0.50, 0.16, 1.96), "blade": (-0.14, 0, 1)},
    {"at": 0.47, "name": "settle", "feet": JAB_STANCE, **READY, "move": (0, -0.06, -0.04)},
    {"at": 0.60, "name": "recover", **READY},
]

# A great hammer from above, right hand high on the handle, left hand at its end. Both hands stay
# in front of the breastbone, or the left arm is too short: that is what makes the chest turn. At
# contact the head of the hammer is still higher than the shoulders and the body tilts to the left
# of it; then it goes down to the right. So whoever stands behind sees it all the way.
HEAVY_STANCE = {"Left": (-0.60, 0.75, 0), "Right": (0.65, -0.55, -35)}
HEAVY_STEP = {"Left": (-0.65, 1.55, 0), "Right": (0.65, -0.55, -8)}
TWO_HANDS = {"hips": (0, -15, 0), "chest": (4, -12, 0), "head": (2, 0, 0), "move": (0, -0.28, 0),
             "hand": (0.11, 0.13, 1.26), "blade": (0.51, 0.84, 0.18)}
GREAT = [
    {"at": 0, "feet": HEAVY_STANCE, **TWO_HANDS},
    {"at": 0.40, "name": "windup", "hips": (-13, -18, 2), "chest": (-18, -19, -6),
     "move": (0.10, -0.32, -0.46), "hand": (-0.25, 0.87, 0.81), "blade": (-0.16, 0.66, -0.74)},
    {"at": 0.57, "name": "contact", "feet": HEAVY_STEP, "hips": (4, 8, 10), "chest": (18, 0, 3),
     "move": (0, -0.60, 0.44), "hand": (-1.13, -0.72, 1.09), "blade": (-0.24, 0.31, 0.92)},
    {"at": 0.67, "name": "follow", "hips": (7, 18, 0), "chest": (25, 7, 0),
     "move": (0, -0.82, 0.84), "hand": (-0.69, -1.00, 0.93), "blade": (0.55, -0.22, 0.81)},
    {"at": 0.90, "hips": (11, 16, 0), "chest": (29, 6, -5), "move": (0, -0.76, 0.78),
     "hand": (-0.63, -0.97, 0.76), "blade": (0.36, 0.02, 0.93)},
    {"at": 1.13, "hips": (1, 2, 2), "chest": (10, -2, 0), "move": (0, -0.55, 0.38),
     "hand": (-0.02, 0.11, 1.70), "blade": (0.52, 0.62, 0.59)},
    {"at": 1.40, "name": "settle", "feet": HEAVY_STANCE, **TWO_HANDS, "hips": (-2, -18, 0),
     "chest": (1, -14, 0), "move": (0, -0.34, -0.08), "hand": (0.18, 0.20, 1.24),
     "blade": (0.50, 0.86, 0.10)},
    {"at": 1.63, "name": "recover", **TWO_HANDS},
]

# A pole weapon stabs from the guard. The left hand leads with its palm up, the right one pushes,
# and the chest stays turned through the blow, or the point would leave its line.
# It goes a little up, toward the head, past the right shoulder: level, the body would hide all of
# it from behind.
LEVEL = {"hips": (2, -30, 0), "chest": (4, -30, 0), "head": (2, 0, 0), "move": (0, -0.30, 0),
         "hand": (0.35, -0.62, 0.96), "blade": (-0.22, 0.16, 0.96)}
POLE_THRUST = [
    {"at": 0, "feet": HEAVY_STANCE, **LEVEL},
    {"at": 0.27, "name": "windup", "hips": (0, -34, 0), "chest": (2, -36, 0),
     "move": (0.06, -0.36, -0.30), "hand": (0.11, -0.57, 0.79), "blade": (0, 0.38, 0.93)},
    {"at": 0.37, "name": "contact", "thrust": True, "feet": HEAVY_STEP, "hips": (5, -28, 0),
     "chest": (13, -36, -3), "move": (0, -0.56, 0.48), "hand": (0.16, -0.50, 1.19),
     "blade": (0.04, 0.48, 0.88)},
    {"at": 0.47, "name": "follow", "hips": (6, -26, 0), "chest": (9, -32, 0),
     "move": (0, -0.66, 1.00), "hand": (0.35, -0.65, 1.16), "blade": (-0.01, 0.25, 0.97)},
    {"at": 0.63, "hips": (5, -27, 0), "chest": (8, -32, 0), "move": (0, -0.62, 0.94),
     "hand": (0.42, -0.63, 1.19), "blade": (-0.03, 0.36, 0.93)},
    {"at": 1.00, "name": "settle", "feet": HEAVY_STANCE, **LEVEL, "hips": (0, -33, 0),
     "chest": (2, -32, 0), "move": (0, -0.36, -0.08), "hand": (0.42, -0.58, 0.96),
     "blade": (-0.18, 0.18, 0.97)},
    {"at": 1.20, "name": "recover", **LEVEL},
]


def jab_clips(rig=R6) -> list:
    return strike_clips(["r6-jab"], JAB, fist(), rig)


def two_handed_clips() -> list:
    hammer = weapon(length=4.2, kind="hammer", second=second_grip(R15, -0.75))
    pole = weapon(length=4.4, kind="polearm", second=second_grip(R15, 0.8, underhand=True))
    return [*strike_clips(["great-overhead"], GREAT, hammer),
            *strike_clips(["polearm-thrust"], POLE_THRUST, pole)]


# Start, stop


def joined(clip: dict, loop: dict, frames=4, front=False) -> dict:
    """Leads the end of a clip into the first pose of a loop, or the front out of it. Planted feet
    end where the blending begins, because from there on the loop has the say."""
    target, start, end = loop["keys"][0], clip["keys"][0]["time"], clip["keys"][-1]["time"]
    width = frames / 30
    keys = []
    for key in clip["keys"]:
        near = (key["time"] - start if front else end - key["time"]) / width
        share = gait.ease(rot.clamp(1 - near, 0, 1))
        keys.append({**key, "joints": {
            name: rot.part_way(turned, target["joints"][name], share)
            for name, turned in key["joints"].items()},
            "root": rot.add(key["root"], rot.scale(rot.sub(target["root"], key["root"]), share))})
    low, high = (start + width, end) if front else (start, end - width)
    spans = {foot: [[max(one, low), min(two, high)] for one, two in rows
                    if min(two, high) - max(one, low) > 1 / 30]
             for foot, rows in clip["plan"]["plants"].items()}
    return {**clip, "keys": keys, "plan": {**clip["plan"], "plants": spans, "joined": True}}


def transition_clips() -> list:
    """Out of a stand into the run, and out of the run into a stand."""
    run = gait.biped_clip("run", gait.RUN)
    start = [
        {"at": 0, "feet": FEET, **CALM},
        {"at": 0.10, "hips": (8, -4, 0), "chest": (12, 8, 0), "move": (0, -0.34, 0.16),
         "left": (-18, 10, 5, 45), "right": (22, 10, 5, 55),
         "feet": {"Left": (-0.45, 0.10, 2, 0.12, 20), "Right": (0.5, -0.05, -6)}},
        {"at": 0.27, "hips": (10, -10, 0), "chest": (18, 18, 0), "move": (0, -0.20, 0.52),
         "left": (-40, 10, 5, 65), "right": (45, 10, 5, 85),
         "feet": {"Left": (-0.35, 0.85, 0, 0.35, 0), "Right": (0.5, -0.05, -6)}},
        {"at": 0.37, "hips": (8, -10, 0), "chest": (17, 20, 0), "move": (0, -0.20, 0.45),
         "feet": {"Left": (-0.30, 0.95, 0, 0.10, -8), "Right": (0.4, -0.30, -4, 0.15, 40)}},
    ]
    brace = {"Left": (-0.50, 1.35, 0), "Right": (0.50, -0.55, -12)}
    stop = [  # the leg that is thrown ahead brakes, and then pushes the body back over the other
        {"at": 0, "hips": (0, -6, 0), "chest": (6, 10, 0), "head": (2, 0, 0),
         "move": (0, -0.30, -0.10), "left": (-30, 14, 5, 55), "right": (38, 14, 5, 70),
         "feet": {**brace, "Left": (-0.50, 1.35, 0, 0.12, -22)}},
        {"at": 0.17, "hips": (-22, -8, 0), "chest": (-4, 4, 0), "head": (6, 0, 0),
         "move": (0, -0.74, -0.20), "left": (38, 36, 5, 35), "right": (44, 34, 5, 40),
         "feet": brace},
        {"at": 0.30, "hips": (-6, -8, 0), "chest": (16, 2, 0), "head": (2, 0, 0),
         "move": (0, -0.86, 0.10), "left": (48, 24, 5, 30), "right": (42, 24, 5, 30)},
        {"at": 0.43, "hips": (4, -6, 0), "chest": (12, 2, 0), "move": (0, -0.66, 0.20),
         "left": (22, 16, 5, 30), "right": (16, 16, 5, 30)},
        {"at": 0.67, **CALM, "move": (0, -0.10, -0.03), "feet": {"Left": (-0.50, 0.10, 4)}},
        {"at": 0.87, **CALM, "feet": {"Left": (-0.50, 0.10, 4), "Right": (0.50, -0.10, -8)}},
    ]
    return [joined(action_clip("start-run", start, priority="Movement"), run),
            joined(action_clip("stop-run", stop, priority="Movement"), run, front=True)]


# Crouch


CROUCH = replace(gait.WALK, speed=3.5, frames=26, stance=0.60, lift=0.24, bob=0.06, lean=(18, 16),
                 turn=(8, -20), arms=(-4, 30, 50, 66), roll=(6, 16), drop=2, knee=62, low=True)


def low_clips() -> list:
    """Standing low and sneaking. Going down is a fade of 0.15 to 0.2 s between two loops."""
    down = {"hips": (16, -10, 0), "chest": (16, -6, 0), "head": (-6, 0, 0),
            "move": (0, -0.82, 0.05), "left": (34, 12, 15, 62), "right": (22, 12, 15, 66)}
    feet = {"Left": (-0.55, 0.45, 6), "Right": (0.55, -0.40, -20)}
    keys = [
        {"at": 0, "feet": feet, **down},
        {"at": 0.9, "chest": (13.5, -5, 1), "move": (-0.06, -0.79, 0.05), "left": (36, 13, 15, 65)},
        {"at": 1.8, "chest": (17, -7, 0), "move": (-0.02, -0.84, 0.07), "hips": (17, -8, 1),
         "head": (-6, 6, 0), "right": (25, 13, 15, 62)},
        {"at": 2.7, "chest": (14, -6, -1), "move": (0.05, -0.80, 0.05), "left": (32, 12, 15, 60)},
        {"at": 3.6, **down},
    ]
    return [action_clip("crouch", keys, loop=True, priority="Idle", kind="idle"),
            gait.biped_clip("crouch-walk", CROUCH)]


# Death


def death_clips() -> list:
    """Hit, knees give way, seat, back, and a small bounce. It ends lying: the game holds the last
    pose, or hands over to a ragdoll when the seat touches the ground."""
    keys = [
        {"at": 0, "feet": FEET, **CALM},
        {"at": 0.10, "hips": (-10, 6, 0), "chest": (-22, 10, 4), "head": (14, 0, 0),
         "move": (0, -0.22, -0.22), "left": (34, 32, 5, 50), "right": (26, 34, 5, 45)},
        {"at": 0.33, "hips": (-14, 8, 2), "chest": (12, 8, 2), "head": (16, 0, 4),
         "move": (0, -0.95, -0.62), "left": (26, 30, 5, 40), "right": (16, 32, 5, 40)},
        {"at": 0.60, "hips": (-42, 8, 2), "chest": (4, 6, 0), "head": (-8, 0, 6),
         "move": (0, -1.60, -1.22), "left": (-4, 44, 5, 40), "right": (-10, 46, 5, 36)},
        {"at": 0.83, "hips": (-86, 6, 0), "chest": (-3, 2, 0), "head": (-62, 0, 8),
         "move": (0, -1.66, -1.45), "left": (6, 58, 5, 26), "right": (4, 64, 5, 22),
         "feet": {"Left": (-0.62, 0.30, 14), "Right": (0.58, 0.10, -18)}},
        {"at": 0.97, "hips": (-82, 6, 0), "chest": (1, 2, 0), "head": (-52, 0, 10),
         "move": (0, -1.60, -1.47), "left": (9, 62, 5, 22), "right": (7, 68, 5, 18),
         "feet": {"Left": (-0.72, 0.45, 24), "Right": (0.62, 0.20, -26)}},
        {"at": 1.17, "hips": (-87, 6, 0), "chest": (-2, 2, 0), "head": (-62, 0, 16),
         "move": (0, -1.66, -1.48), "left": (4, 64, 5, 18), "right": (3, 70, 5, 14),
         "feet": {"Left": (-0.85, 0.62, 34), "Right": (0.66, 0.30, -32)}},
    ]
    clip = action_clip("death-back", keys, priority="Action4")
    return [{**clip, "plan": {**clip["plan"], "ends": "down"}}]
