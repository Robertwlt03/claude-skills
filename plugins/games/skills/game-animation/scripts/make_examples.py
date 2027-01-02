"""Worked examples: idle, gaits, jump, hits, swings, two-handed weapons, crouch, start, stop, death.

Start:  python3 make_examples.py --out folder [--only walk,combo] [--force]
        python3 make_examples.py --vary 20 [--only overhead,combo] [--seed 9]
Needs:  Python 3.10 or newer, nothing else. Writes one JSON file per clip into the folder.
Copy the nearest example, here or in moves.py, and change its keys; the meaning of every field is at
the top of strike.py. Every clip is measured before it is written. Exit code 1 if one of them fails.
--vary writes nothing: it moves the hand and the blade of every key of a swing by chance and
counts how many of these versions pass, which tells how much a change of your own may cost.
"""

import argparse
import random
from dataclasses import replace
from functools import partial
from pathlib import Path

import gait
import moves
from check_clip import inspect, report
from clip import refuse_to_replace, run, save
from rigs import R6
from strike import SWING, action_clip, strike_clips

STANCE = {"Left": (-0.55, 0.70, 0), "Right": (0.60, -0.50, -35)}
GUARD = {"hips": (0, -15, 0), "chest": (4, -12, 0), "head": (2, 0, 0), "move": (0, -0.25, 0),
         "left": (35, 15, 20, 75), "hand": (0.45, -0.75, 1.05), "blade": (-0.3, 0.75, 0.6)}

# Where the front foot lands in a heavy blow, while the rear one turns on its toes
LUNGE = {"Left": (-0.60, 1.55, 0), "Right": (0.60, -0.50, -8)}

# A heavy cut: long wind-up, three frames of blow, long way back. The weight goes over the rear
# foot, then the front foot steps into the blow. The blade hangs behind the back at the top. It ends
# low on the left, beside the body: straight down, the body would hide it from the camera behind.
OVERHEAD = [
    {"at": 0, "feet": STANCE, **GUARD},
    {"at": 0.33, "name": "windup", "hips": (-6, -26, 0), "chest": (-14, -40, 0),
     "move": (0.10, -0.30, -0.42), "left": (80, 10, 20, 45), "hand": (0.30, 0.85, -0.05),
     "blade": (0.40, -0.10, -1)},
    {"at": 0.43, "name": "contact", "feet": LUNGE, "hips": (8, 14, 0), "chest": (18, 0, 0),
     "move": (0, -0.56, 0.42), "left": (-5, 28, 10, 70), "hand": (-0.35, -0.70, 1.45),
     "blade": (-0.45, 0.50, 0.75)},
    {"at": 0.53, "name": "follow", "hips": (10, 32, 0), "chest": (22, 34, 0),
     "move": (0, -0.76, 0.86), "left": (-55, 38, 10, 45), "hand": (-0.80, -1.05, 1.10),
     "blade": (-0.95, -0.20, 0.33)},
    {"at": 0.73, "hips": (9, 30, 0), "chest": (20, 31, 0), "move": (0, -0.70, 0.80),
     "left": (-48, 36, 10, 48), "hand": (-0.80, -1.05, 1.10), "blade": (-0.95, -0.12, 0.33)},
    {"at": 1.10, "name": "settle", "feet": STANCE, **GUARD, "hips": (-2, -18, 0),
     "chest": (1, -16, 0), "move": (0, -0.32, -0.08), "hand": (0.45, -0.70, 1.02)},
    {"at": 1.33, "name": "recover", **GUARD},
]

# A light cut from right to left. The hand leads and the blade trails it by 30 to 60 degrees.
HORIZONTAL = [
    {"at": 0, "feet": STANCE, **GUARD},
    {"at": 0.13, "name": "windup", "hips": (0, -26, 0), "chest": (2, -34, 0),
     "move": (0.06, -0.30, -0.16), "left": (55, 10, 30, 50), "hand": (1.20, 0.05, -0.24),
     "blade": (0.04, 0.45, -0.72)},
    {"at": 0.23, "name": "contact", "feet": {"Left": (-0.55, 1.20, 0), "Right": (0.60, -0.50, -15)},
     "hips": (4, 12, 0), "chest": (8, 2, 0), "move": (0, -0.46, 0.32), "left": (-10, 30, 10, 70),
     "hand": (0.00, -0.35, 1.50), "blade": (0.65, 0.20, 0.75)},
    {"at": 0.33, "name": "follow", "hips": (4, 28, 0), "chest": (8, 32, 0),
     "move": (-0.05, -0.58, 0.62), "left": (-35, 30, 10, 60), "hand": (-1.28, -0.55, 1.03),
     "blade": (-0.88, 0.20, 0.63)},
    {"at": 0.60, "name": "settle", "feet": STANCE, **GUARD, "hips": (0, -18, 0),
     "chest": (2, -15, 0), "move": (0, -0.30, -0.05), "hand": (0.48, -0.72, 1.02)},
    {"at": 0.77, "name": "recover", **GUARD},
]

# A stab: the fist goes back to the hip, then the point runs straight ahead. Contact comes before
# the arm is long, because the blade has to go in, not only touch.
THRUST = [
    {"at": 0, "feet": STANCE, **GUARD},
    {"at": 0.23, "name": "windup", "hips": (0, -28, 0), "chest": (2, -40, 0),
     "move": (0.08, -0.32, -0.24), "left": (70, 12, 20, 25), "hand": (0.40, -0.65, 0.00),
     "blade": (-0.10, 0.10, 1)},
    {"at": 0.33, "name": "contact", "thrust": True,
     "feet": {"Left": (-0.60, 1.75, 0), "Right": (0.60, -0.50, -20)}, "hips": (5, 8, 0),
     "chest": (8, 6, 0), "move": (0, -0.50, 0.42), "left": (-20, 30, 10, 50),
     "hand": (0.05, -0.55, 1.44), "blade": (-0.06, 0.16, 1)},
    {"at": 0.43, "name": "follow", "hips": (7, 18, 0), "chest": (10, 16, 0),
     "move": (0, -0.60, 1.12), "left": (-50, 34, 10, 30), "hand": (-0.05, -0.36, 1.71),
     "blade": (-0.05, 0.03, 1)},
    {"at": 0.57, "hips": (6, 14, 0), "chest": (9, 12, 0), "move": (0, -0.58, 1.04),
     "left": (-44, 32, 10, 34), "hand": (-0.05, -0.42, 1.64), "blade": (-0.05, 0.05, 1)},
    {"at": 0.90, "name": "settle", "feet": STANCE, **GUARD, "hips": (-1, -18, 0),
     "chest": (2, -15, 0), "move": (0, -0.31, -0.07), "hand": (0.45, -0.70, 1.02)},
    {"at": 1.10, "name": "recover", **GUARD},
]

# Three cuts solved as one motion and cut at the links, so each end is the next beginning.
COMBO = [
    {"at": 0, "feet": STANCE, **GUARD},
    {"at": 0.13, "name": "windup", "hips": (0, -26, 0), "chest": (2, -34, 0),
     "move": (0.06, -0.30, -0.20), "left": (50, 10, 30, 55), "hand": (1.38, 0.01, -0.16),
     "blade": (0.04, 0.45, -0.72)},
    {"at": 0.23, "name": "contact", "feet": {"Left": (-0.55, 1.35, 0), "Right": (0.60, -0.50, -15)},
     "hips": (4, 10, 0), "chest": (8, 2, 0), "move": (0, -0.48, 0.38), "left": (0, 25, 10, 70),
     "hand": (0.00, -0.35, 1.50), "blade": (0.45, 0.22, 0.90)},
    {"at": 0.33, "name": "follow", "hips": (4, 26, 0), "chest": (8, 30, 0),
     "move": (-0.08, -0.60, 0.74), "left": (-25, 28, 10, 60), "hand": (-1.20, -0.31, 0.88),
     "blade": (-0.88, 0.20, 0.63)},
    {"at": 0.43, "name": "link", "hips": (2, 32, 0), "chest": (4, 36, 0),
     "move": (-0.18, -0.56, 0.52), "left": (-28, 28, 10, 56), "hand": (-1.17, -0.48, 1.12),
     "blade": (-0.66, 1.23, 0.27)},
    {"at": 0.60, "name": "windup", "hips": (-3, 36, 0), "chest": (-4, 42, 0),
     "move": (-0.24, -0.52, 0.36), "left": (-45, 32, 10, 40), "hand": (-0.85, -0.15, 1.27),
     "blade": (-0.75, 0.55, 0.00)},
    {"at": 0.70, "name": "contact", "hips": (5, 2, 0), "chest": (10, 2, 0),
     "feet": {"Left": (-0.55, 1.35, -14), "Right": (0.62, 0.05, -30)}, "move": (0.06, -0.52, 0.64),
     "left": (15, 20, 15, 70), "hand": (0.60, -0.45, 1.50), "blade": (-0.85, 0.35, 0.55)},
    {"at": 0.80, "name": "follow", "hips": (4, -22, 0), "chest": (8, -16, 0),
     "move": (0.20, -0.64, 1.02), "left": (45, 15, 25, 60), "hand": (1.55, -0.35, 0.95),
     "blade": (0.33, -0.31, 0.55)},
    {"at": 0.97, "name": "link", "hips": (0, -26, 0), "chest": (-2, -26, 0),
     "move": (0.12, -0.44, 0.52), "left": (55, 10, 25, 58), "hand": (0.95, 0.20, 0.85),
     "blade": (0.45, 0.50, 0.45)},
    {"at": 1.30, "name": "windup", "feet": {"Left": (-0.55, 1.05, 0)},
     "hips": (-7, -28, 0), "chest": (-15, -40, 0),
     "move": (0.10, -0.30, 0.10), "left": (85, 8, 20, 40), "hand": (0.30, 0.85, -0.05),
     "blade": (0.40, -0.10, -1)},
    {"at": 1.40, "name": "contact", "feet": {"Left": (-0.60, 2.10, 0), "Right": (0.62, 0.05, -8)},
     "hips": (8, 14, 0), "chest": (18, 0, 0), "move": (0, -0.58, 0.98), "left": (-5, 28, 10, 70),
     "hand": (-0.35, -0.70, 1.45), "blade": (-0.45, 0.50, 0.75)},
    {"at": 1.50, "name": "follow", "hips": (10, 32, 0), "chest": (22, 34, 0),
     "move": (0, -0.78, 1.42), "left": (-55, 38, 10, 45), "hand": (-0.80, -1.05, 1.10),
     "blade": (-0.95, -0.20, 0.33)},
    {"at": 1.70, "hips": (9, 30, 0), "chest": (20, 31, 0), "move": (0, -0.72, 1.32),
     "left": (-48, 36, 10, 48), "hand": (-0.80, -1.05, 1.10), "blade": (-0.95, -0.12, 0.33)},
    {"at": 2.07, "name": "settle", "feet": {"Left": STANCE["Left"], "Right": (0.62, 0.05, -30)},
     **GUARD, "hips": (-2, -18, 0), "chest": (1, -16, 0), "move": (0, -0.32, 0.24),
     "hand": (0.45, -0.70, 1.02)},
    {"at": 2.33, "name": "recover", "feet": STANCE, **GUARD},
]

STAND = {"hips": (0, 0, 0), "chest": (2, 0, 0), "head": (0, 0, 0), "move": (0, -0.05, 0),
         "left": (2, 8, 5, 18), "right": (4, 8, 5, 20)}


def idle_keys() -> list:
    """Breath in the chest, weight from one leg to the other, no two joints in step."""
    side = {"Left": (-0.55, 0.05, 6), "Right": (0.55, -0.05, -8)}
    return [
        {"at": 0, "feet": side, **STAND, "move": (-0.10, -0.06, 0), "hips": (0, 2, 1.5)},
        {"at": 1.0, "chest": (-1.5, 1, -1), "move": (-0.04, -0.03, 0), "left": (5, 10, 5, 22)},
        {"at": 2.0, "chest": (2.5, -1, -1), "move": (0.10, -0.07, 0), "hips": (0, -2, -1.5),
         "head": (0, -5, 0), "right": (0, 9, 5, 16)},
        {"at": 3.0, "chest": (-1.5, -1, 1), "move": (0.04, -0.03, 0), "right": (6, 10, 5, 24)},
        {"at": 4.0, **STAND, "move": (-0.10, -0.06, 0), "hips": (0, 2, 1.5)},
    ]


def jump_keys() -> list:
    """Five frames down, arms a frame ahead of the legs, then the pose in the air, which drifts on.
    The game lifts the character; the clip only takes the feet off the ground under it."""
    def feet(left, right):
        return {"Left": (-0.5, left[0], 0, left[1]), "Right": (0.5, right[0], 0, right[1])}

    return [
        {"at": 0, **STAND, "move": (0, -0.12, 0)},
        {"at": 0.17, "hips": (8, 0, 0), "chest": (14, 0, 0), "move": (0, -0.40, 0),
         "left": (-35, 12, 5, 25), "right": (-35, 12, 5, 25), "feet": feet((0, 0), (0, 0))},
        {"at": 0.33, "hips": (0, 0, 0), "chest": (-6, 4, 0), "move": (0, 0, 0.05),
         "left": (62, 15, 5, 45), "right": (50, 15, 5, 40),
         "feet": feet((0.10, 0.25), (-0.15, 0.15))},
        {"at": 0.53, "chest": (2, 4, 0), "left": (55, 24, 5, 50), "right": (40, 24, 5, 45),
         "feet": feet((0.45, 0.85), (-0.30, 0.45))},
        {"at": 0.80, "hips": (4, 0, 0), "chest": (6, 2, 0), "left": (40, 32, 5, 40),
         "right": (30, 32, 5, 35), "feet": feet((0.30, 0.40), (-0.05, 0.20))},
    ]


def hit_keys(lean, turn, tilt, back, side) -> list:
    """No wind-up: the body is thrown within two frames, swings past, and settles."""
    def pose(share, sink):
        return {"hips": (lean * 0.35 * share, turn * 0.4 * share, tilt * 0.4 * share),
                "chest": (lean * share + 2, turn * share, tilt * share),
                "head": (-lean * 0.4 * share, turn * 0.5 * share, -tilt * 0.8 * share),
                "move": (side * share, -0.05 - sink, -back * share),
                "left": (2 + 30 * share, 8 + 22 * share, 5, 18 + 40 * share),
                "right": (4 + 24 * share, 8 + 26 * share, 5, 20 + 30 * share)}
    return [{"at": 0, **STAND}, {"at": 0.07, **pose(1, 0.12)}, {"at": 0.15, **pose(0.75, 0.16)},
            {"at": 0.27, **pose(-0.12, 0.03)}, {"at": 0.40, **STAND}]


# Named after the side the blow comes from.
HITS = {"hit-from-front": (-24, 6, 0, 0.30, 0), "hit-from-back": (23, -5, 0, -0.30, 0),
        "hit-from-left": (-6, -22, -14, 0.06, 0.24), "hit-from-right": (-6, 22, 14, 0.06, -0.24)}


def hit_clips() -> list:
    return [action_clip(name, hit_keys(*blow)) for name, blow in HITS.items()]


def r6_clips() -> list:
    """The old six-part rig has no elbow, wrist, waist or knee: the same keys, and the end of the
    cut turns less, because the hips carry the stiff legs with them."""
    calm = [{**key, "hips": (9, 12, 0), "chest": (20, 12, 0)} if 0.5 < key["at"] < 0.8 else key
            for key in OVERHEAD]
    calm[1] = {**calm[1], "chest": (-14, -24, 0)}  # a body in one piece winds up less far
    calm[2] = {**calm[2], "feet": {**LUNGE, "Left": (-0.60, 1.05, 0)}}  # and a shorter step
    calm[3] = {**calm[3], "move": (0, -0.64, 0.54)}  # stiff legs let the hips go less far
    calm[4] = {**calm[4], "move": (0, -0.60, 0.50)}
    grip = {"part": "Right Arm", "grip": (0.5, -1.5, 0), "blade": (0, 0, -1),
            "edge": (0, -1, 0), "length": 4.0}
    walk = replace(gait.RUN, stance=0.22, lift=0.5, bob=0.15, ahead=0.5)
    return [*strike_clips(["r6-overhead"], calm, grip, R6),
            gait.biped_clip("r6-run", walk, R6)]


SWINGS = {"overhead": (["overhead"], OVERHEAD), "horizontal": (["horizontal"], HORIZONTAL),
          "thrust": (["thrust"], THRUST), "combo": (["combo-1", "combo-2", "combo-3"], COMBO)}
EXAMPLES = {
    "idle": lambda: [action_clip("idle", idle_keys(), loop=True, priority="Idle", kind="idle")],
    "walk": lambda: [gait.biped_clip("walk", gait.WALK)],
    "jog": lambda: [gait.biped_clip("jog", gait.JOG)],
    "run": lambda: [gait.biped_clip("run", gait.RUN)],
    "sprint": lambda: [gait.biped_clip("sprint", gait.SPRINT)],
    "jump": lambda: [action_clip("jump", jump_keys(), priority="Movement")],
    "hits": hit_clips,
    **{name: partial(strike_clips, *swing) for name, swing in SWINGS.items()},
    "creature": lambda: [
        gait.creature_clip("creature-walk", gait.CREATURE_WALK, gait.FOUR_BEAT),
        gait.creature_clip("creature-trot", gait.CREATURE_TROT, gait.TROT)],
    "r6": r6_clips,
    "jab": moves.jab_clips,
    "two-handed": moves.two_handed_clips,
    "transitions": moves.transition_clips,
    "low": moves.low_clips,
    "death": moves.death_clips,
}


def passes(clips: list) -> bool:
    after = [*clips[1:], None]
    return not any(findings for clip, following in zip(clips, after)
                   for findings in inspect(clip, following).values())


def vary(names: list, tries: int, seed: int):
    """How many versions pass whose hands (0.08 studs) and blades (0.12 of their length) are off by
    chance, as if somebody had written the keys a little differently."""
    for name in names:
        chance, passed = random.Random(seed), 0
        clips, keys = SWINGS[name]
        for _ in range(tries):
            moved = [{**key, **{field: [part + chance.gauss(0, spread) for part in key[field]]
                                for field, spread in (("hand", 0.08), ("blade", 0.12))
                                if key.get("name") in (*SWING, "link") and field in key}}
                     for key in keys]
            passed += passes(strike_clips(clips, moved))
        print(f"{name}: {passed} of {tries} changed versions pass every check, seed {seed}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path)
    parser.add_argument("--only", help="names, separated by commas")
    parser.add_argument("--force", action="store_true", help="replace existing clips")
    parser.add_argument("--vary", type=int, default=0, metavar="COUNT")
    parser.add_argument("--seed", type=int, default=9)
    options = parser.parse_args()
    known = SWINGS if options.vary else EXAMPLES
    wanted = ([name.strip() for name in options.only.split(",") if name.strip()]
              if options.only else list(known))
    if unknown := set(wanted) - set(known):
        parser.error(f"unknown: {', '.join(sorted(unknown))}; known: {', '.join(known)}")
    if options.vary:
        vary(wanted, options.vary, options.seed)
        return 0
    if not options.out:
        parser.error("--out is missing: the folder for the clips")
    options.out.mkdir(parents=True, exist_ok=True)
    failed = 0
    for name in wanted:
        clips = EXAMPLES[name]()
        chained = clips[1:] if name == "combo" else []
        for clip in clips:
            refuse_to_replace(options.out / f"{clip['name']}.json", force=options.force)
        for clip, following in zip(clips, [*chained, *[None] * len(clips)]):
            failed += report(clip, inspect(clip, following), set())
            print("".join(f"  strained  {note}\n" for note
                          in clip["plan"].get("solver", {}).get("strained", [])), end="")
            save(clip, options.out / f"{clip['name']}.json", options.force)
    return 1 if failed else 0


if __name__ == "__main__":
    run(main)
