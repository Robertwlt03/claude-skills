"""Tests the solver, the gaits and every check of check_clip.py.

Start:  python3 test_clip.py [Checks.test_feet ...] [--processes 2]
Needs:  Python 3.10 or newer, nothing else. Takes up to a minute in four processes at once, longer
in fewer. Writes only into a temporary folder that it deletes. With names, only those tests run.
Every check gets one clip that must pass and one, broken on purpose, that must fail in this check.
"""

import argparse
import copy
import json
import math
import subprocess
import sys
import tempfile
import unittest
import zlib
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import product
from pathlib import Path

import check_clip
import gait
import make_examples as examples
import moves
import rotation as rot
from clip import Curve, TurnCurve, blend, duration, load, reduce_keys, roll_back, sample, save
from hands import second_grip
from rigs import R6, R15, hinge_of, on_part, place_parts, solve_limb
from retarget import chosen_motion, retargeted
from strike import (Body, action_clip, filled, nudge, solve_strike, stand, strike_clips, weapon,
                    wished_pole)

HERE = Path(__file__).resolve().parent
CLIPS = {}  # every example by name; each process gets them before its first test


def changed(name: str, change, **plan) -> dict:
    """A copy of an example with `change(key, index)` applied to every key."""
    clip = copy.deepcopy(CLIPS[name])
    clip["keys"] = [copy.deepcopy(key) for key in clip["keys"]]  # first and last share a pose
    for index, key in enumerate(clip["keys"]):
        change(key, index)
    clip["plan"].update(plan)
    return clip


def turned(part: str, turn, only=None):
    def change(key, index):
        if only is None or index in only:
            key["joints"][part] = rot.multiply(key["joints"][part], turn)
    return change


def keep(_key, _index):
    pass


class Rotation(unittest.TestCase):
    def test_axes(self):
        """The signs every pose relies on: a hanging arm swings forward with a turn around +X."""
        forward = rot.rotate(rot.turn((1, 0, 0), 90), (0, -1, 0))
        self.assertAlmostEqual(forward[2], -1)
        self.assertAlmostEqual(rot.rotate(rot.euler(yaw=90), (0, 0, -1))[0], -1)

    def test_twist_is_split_off(self):
        whole = rot.multiply(rot.turn((0, 1, 0), 70), rot.turn((1, 0, 0.4), 35))
        twist, rest = rot.split_twist(whole, (0, 1, 0))
        self.assertAlmostEqual(twist, 70, places=6)
        self.assertAlmostEqual(rot.angle(rest), 35, places=6)

    def test_vector_and_back(self):
        for axis, degrees in (((1, 2, 3), 170), ((0, 1, 0), -40), ((1, 0, 0), 0.001)):
            q = rot.turn(axis, degrees)
            self.assertLess(rot.angle(rot.between(q, rot.from_vector(rot.to_vector(q)))), 1e-4)


class Limbs(unittest.TestCase):
    def test_arm_and_leg_reach_their_target(self):
        for limb, pole in ((R15.arms["Right"], (0.4, -1, 0.3)), (R15.legs["Left"], (0, 0, -1))):
            hinge = hinge_of(R15, limb)
            for target in ((0.2, -1.2, -0.6), (0.5, -0.6, -1.1), (-0.3, -1.4, 0.4)):
                upper, lower, bend, miss = solve_limb(hinge, target, pole)
                end = rot.rotate(upper, rot.add(hinge.a, rot.rotate(lower, hinge.b)))
                self.assertLess(rot.length(rot.sub(end, target)), 1e-6)
                self.assertLess(miss, 1e-9)
                self.assertTrue(3 <= bend <= 146)

    def test_a_target_out_of_reach_is_reported(self):
        miss = solve_limb(hinge_of(R15, R15.arms["Right"]), (0, -3, 0), (1, 0, 0))[3]
        self.assertGreater(miss, 1)

    def test_standing_character_touches_the_ground(self):
        foot = R15.parts["LeftFoot"]
        sole = on_part(place_parts(R15, {}), "LeftFoot",
                       (0, foot.middle[1] - foot.size[1] / 2, 0))
        self.assertAlmostEqual(sole[1], 0, delta=0.002)


class Playback(unittest.TestCase):
    def test_curve_never_passes_its_keys(self):
        curve = Curve([0, 1, 1.2, 3], [0, 10, 11, -5], push=[1])
        values = [curve.at(time / 100) for time in range(301)]
        self.assertLessEqual(max(values), 11 + 1e-9)
        self.assertGreaterEqual(min(values), -5 - 1e-9)

    def test_a_pushed_key_is_hit_at_full_speed(self):
        curve = Curve([0, 1, 2], [0, 10, 12], push=[1])
        self.assertGreater(curve.at(1) - curve.at(0.99), curve.at(0.5) - curve.at(0.49))

    def test_turns_pass_through_their_keys(self):
        turns = [rot.turn((1, 0, 0), 20), rot.turn((0, 1, 0), 80), rot.turn((1, 1, 0), 40)]
        curve = TurnCurve([0, 0.5, 1], turns)
        for time, turn in zip((0, 0.5, 1), turns):
            self.assertLess(rot.angle(rot.between(curve.at(time), turn)), 1e-4)

    def test_uneven_keys_take_another_way(self):
        """The reason for a key on every frame: far apart, the two ways of blending disagree."""
        start, end = rot.turn((1, 0, 0), 170), rot.turn((0, 1, 0), 170)
        ways = [blend(start, end, 0.5, even) for even in (True, False)]
        self.assertGreater(rot.angle(rot.between(*ways)), 20)

    def test_reduction_keeps_the_motion_and_the_checks(self):
        clip = CLIPS["horizontal"]

        def passes(smaller):
            return not any(check_clip.inspect(smaller).values())

        smaller = reduce_keys(clip, passes)
        self.assertLess(len(smaller["keys"]), len(clip["keys"]))
        worst = max(rot.angle(rot.between(sample(smaller, key["time"])[0][name], turn))
                    for key in clip["keys"] for name, turn in key["joints"].items())
        self.assertLessEqual(worst, 1.01)
        self.assertIs(reduce_keys(clip, lambda smaller: False), clip)

    def test_roll_back_ignores_trembling(self):
        self.assertAlmostEqual(roll_back([5, 5, -1, 5, -1, 5]), 1)
        self.assertAlmostEqual(roll_back([10, 10, -8, -8, 10]), 16)


class Solver(unittest.TestCase):
    def test_grip_and_blade_hit_the_contact_key(self):
        keys, held = filled(examples.HORIZONTAL), weapon(roll=30)
        body, arm, report = solve_strike(R15, keys, held)
        contact = keys[2]
        pose, shift = body.pose(contact["at"])
        placed = place_parts(R15, {**pose, **arm.pose(contact["at"])}, shift)
        grip = on_part(placed, "RightHand", held["grip"])
        shoulder = placed["RightUpperArm"][1]
        right, up, forward = contact["hand"]
        self.assertLess(rot.length(rot.sub(rot.sub(grip, shoulder), (right, up, -forward))), 0.01)
        blade = rot.rotate(placed["RightHand"][0], held["blade"])
        self.assertLess(rot.angle_between(
            blade, (contact["blade"][0], contact["blade"][1], -contact["blade"][2])), 0.5)
        self.assertEqual(report["strained"], [])

    def test_impossible_pose_is_named(self):
        keys = copy.deepcopy(examples.HORIZONTAL)
        keys[2]["hand"] = (0, 0, 3)
        report = solve_strike(R15, filled(keys), weapon())[2]
        self.assertTrue(any("contact" in note and "reach" in note for note in report["strained"]))

    def test_nudging_finds_an_easier_pose(self):
        keys, held = copy.deepcopy(examples.HORIZONTAL), weapon(roll=30)
        keys[3]["blade"] = (-1, 0, -0.4)  # further round than the wrist can carry it
        before = solve_strike(R15, filled(keys), held)[2]
        nudged = nudge(keys, held, tries=14)
        self.assertLess(solve_strike(R15, filled(nudged), held)[2]["cost"], before["cost"] - 1)
        self.assertEqual([key["at"] for key in nudged], [key["at"] for key in keys])

    def test_unfit_keys_are_named(self):
        for change, words in ((lambda keys: keys[0].pop("hand"), "first key .* hand"),
                              (lambda keys: keys[0].pop("blade"), "first key .* blade"),
                              (lambda keys: keys[2].update(at=keys[1]["at"] + 0.01), "key 2"),
                              (lambda keys: keys[2].pop("at"), "key 2: 'at'")):
            keys = copy.deepcopy(examples.HORIZONTAL)
            change(keys)
            with self.assertRaisesRegex(ValueError, words):
                strike_clips(["cut"], keys, weapon())

    def test_missing_names_are_refused(self):
        keys = [{**key, "name": ""} for key in examples.HORIZONTAL]
        with self.assertRaises(ValueError):
            strike_clips(["cut"], keys, weapon())

    def test_nudging_takes_keys_that_leave_a_field_out(self):
        keys = copy.deepcopy(examples.HORIZONTAL)
        for field in ("hand", "blade"):
            del keys[3][field]
        self.assertEqual(len(nudge(keys, weapon(), tries=5)), len(keys))

    def test_a_raised_hand_sends_the_elbow_forward(self):
        self.assertLess(wished_pole((0.3, 1.8, -0.2))[2], 0)
        self.assertGreater(wished_pole((0.4, -0.8, -0.4))[2], 0)

    def test_a_thrust_leads_with_the_point_for_any_edge(self):
        for roll in (0, 60):
            clip = strike_clips(["thrust"], examples.THRUST, weapon(roll=roll))[0]
            self.assertEqual(check_clip.inspect(clip)["edge"], [])
        cut = copy.deepcopy(CLIPS["thrust"])
        cut["plan"]["thrust"] = False
        turned_edge = dict(cut["weapon"], edge=rot.cross(cut["weapon"]["blade"],
                                                         cut["weapon"]["edge"]))
        found = [check_clip.inspect({**cut, "weapon": held})["edge"]
                 for held in (cut["weapon"], turned_edge)]
        self.assertTrue(any(found))  # as a cut, the turn of the handle would matter

    def test_the_weight_shifts_by_itself(self):
        keys = [{name: value for name, value in key.items() if name != "move"}
                for key in examples.HORIZONTAL]
        body = Body(R15, filled(keys))
        ahead = [-body.pose(index / 30)[1][2] for index in range(24)]
        self.assertGreater(max(ahead[4:]) - min(ahead[:6]), 0.5)

    def test_a_step_ends_before_contact_and_a_turn_keeps_the_toes(self):
        body = Body(R15, filled(examples.OVERHEAD))
        contact = examples.OVERHEAD[2]["at"]
        self.assertTrue(any(start <= contact - 0.03 and end > contact
                            for start, end in body.feet["Left"].planted(1.33)))
        toes = []
        for time in (0, 0.2, 0.43, 0.6):
            pose, shift = body.pose(time)
            foot = R15.parts["RightFoot"]
            tip = 0, foot.middle[1] - foot.size[1] / 2, foot.middle[2] - foot.size[2] / 2
            toes.append(on_part(place_parts(R15, pose, shift), "RightFoot", tip))
        self.assertLess(max(rot.length(rot.sub(toe, toes[0])) for toe in toes), 0.02)

    def test_a_high_kick_keeps_the_knee_in_front(self):
        last = -1
        for height in (0.2, 0.8, 1.4, 2.0, 2.4):
            legs, _ = stand(R15, {}, (0, 0, 0), {"Right": ((0.5, height, -1.6), 0, 0)})
            knee = rot.rotate(legs["RightUpperLeg"], (0, -1, 0))
            self.assertLess(knee[2], 0, f"knee behind the hip at {height}")
            self.assertGreater(knee[1], last, f"the knee drops as the foot rises to {height}")
            last = knee[1]

    def test_a_body_of_another_size_keeps_its_feet(self):
        """Built at size 1, played at the rate for its size: still a clip that stands."""
        for size in (0.5, 2, 3):
            rate, speed = gait.for_size(gait.CREATURE_WALK, size)
            clip = gait.creature_clip("big", gait.CREATURE_WALK, gait.FOUR_BEAT)
            for key in clip["keys"]:
                key["time"] /= rate
            plan = clip["plan"]
            plan["plants"] = {foot: [[start / rate, end / rate] for start, end in spans]
                              for foot, spans in plan["plants"].items()}
            for event in clip["events"]:
                event["time"] /= rate
            # On the body of size 1 the ground goes by 1/size as fast as under the big one
            plan["speed"] = speed / size
            self.assertEqual(check_clip.inspect(clip)["feet"], [], size)
            self.assertAlmostEqual(speed, 3 * size ** 0.5, places=6)

    def test_a_stride_too_long_is_refused(self):
        with self.assertRaises(ValueError):
            gait.biped_clip("leap", replace(gait.WALK, speed=16))
        with self.assertRaises(ValueError):
            gait.for_size(gait.WALK, 0)


def t_pose_source(clip: dict, around: float) -> tuple:
    """The clip as a recording of somebody else: arms out in the rest pose, a body 40 times as
    big with other proportions, looking another way. Returns (rest, frames)."""
    rest_turns = {f"{side}UpperArm": rot.turn((0, 0, 1), 90 * sign)
                  for side, sign in (("Right", 1), ("Left", -1))}
    turn = rot.turn((0, 1, 0), around)

    def put(pose, shift):
        placed = place_parts(R15, pose, shift)
        result = {}
        for name, (own, spot) in placed.items():
            spot = rot.scale(rot.rotate(turn, spot), 40)
            result[name] = rot.multiply(turn, own), spot
        return result

    start = put(rest_turns, (0, 0, 0))
    frames = [put({name: tuple(own) for name, own in key["joints"].items()}, key["root"])
              for key in clip["keys"]]
    # A file's bones have axes of their own: turn them all by a fixed amount in their rest pose.
    odd = rot.turn((1, 2, 3), 77)
    rest = {name: (rot.multiply(own, odd), spot) for name, (own, spot) in start.items()}
    moved = [{name: (rot.multiply(own, odd), spot) for name, (own, spot) in frame.items()}
             for frame in frames]
    return rest, moved


class Retargeting(unittest.TestCase):
    def test_a_recording_comes_back_as_the_same_motion(self):
        for name, around in (("run", 0), ("overhead", 180), ("idle", 65)):
            with self.subTest(clip=name, around=around):
                clip = CLIPS[name]
                rest, frames = t_pose_source(clip, around)
                again = retargeted(name, rest, frames, 1 / clip["keys"][1]["time"])
                self.assert_same_motion(clip["keys"], again["keys"])
                self.assertFalse(check_clip.inspect(again)["hinges"])

    def assert_same_motion(self, *clips):
        for keys in zip(*clips):
            self.assert_same(*(place_parts(R15, key["joints"], key["root"]) for key in keys))

    def assert_same(self, first, second):
        for part, (_, spot) in first.items():
            self.assertLess(rot.length(rot.sub(spot, second[part][1])), 0.06, part)
        for part in ("RightHand", "LeftHand", "RightFoot", "UpperTorso", "Head"):
            self.assertLess(rot.angle(rot.between(first[part][0], second[part][0])), 3, part)

    def test_missing_bones_are_named(self):
        rest, frames = t_pose_source(CLIPS["idle"], 0)
        del rest["LeftHand"]
        with self.assertRaisesRegex(ValueError, "LeftHand"):
            retargeted("idle", rest, frames, 30)

    def test_one_of_many_motions_is_named(self):
        names = ["Armature|Run", "Armature|Run_Fast", "Armature|Idle"]
        self.assertEqual(chosen_motion(["only"], None), "only")
        self.assertEqual(chosen_motion(names, "Run"), "Armature|Run")
        self.assertEqual(chosen_motion(names, "Armature|Idle"), "Armature|Idle")
        for wanted in (None, "Walk", "Armature"):
            with self.assertRaisesRegex(ValueError, "Run_Fast"):
                chosen_motion(names, wanted)


BROKEN = {
    "root is no number": lambda clip: clip["keys"][3].update(root=(0, math.nan, 0)),
    "three numbers for a turn": lambda clip: clip["keys"][3]["joints"].update(Head=(1, 0, 0)),
    "a key without time": lambda clip: clip["keys"][3].pop("time"),
    "a key without joints": lambda clip: clip["keys"][3].pop("joints"),
    "no name": lambda clip: clip.pop("name"),
    "weapon on an unknown part": lambda clip: clip["weapon"].update(part="Tail"),
    "weapon on a part without keys": lambda clip: [key["joints"].pop("RightHand")
                                                   for key in clip["keys"]],
    "blade without a direction": lambda clip: clip["weapon"].update(blade=[0, 0, 0]),
    "event after the end": lambda clip: clip["events"][0].update(time=9),
    "foot planted after the end": lambda clip: clip["plan"]["plants"].update(Left=[[0, 9]]),
    "unknown foot": lambda clip: clip["plan"]["plants"].update(Middle=[[0, 1]]),
    "contact before the wind-up": lambda clip: clip["plan"].update(contact=0.1),
    "no wind-up": lambda clip: clip["plan"].pop("windup"),
    "no follow-through": lambda clip: clip["plan"].pop("follow"),
    "a thrust with nothing but a contact": lambda clip: clip.update(
        plan={"contact": 0.4, "thrust": True}),
    "wind-up and contact at once": lambda clip: clip["plan"].update(
        windup=clip["plan"]["contact"]),
    "unknown kind": lambda clip: clip["plan"].update(kind=["strike"]),
    "a clip of one frame": lambda clip: clip.update(keys=clip["keys"][:2], events=[], plan={}),
    "a number without end": lambda clip: clip["keys"][3].update(root=(10 ** 400, 0, 0)),
    "shifts that are none": lambda clip: clip["keys"][3].update(shifts=None),
    "shifts of words": lambda clip: clip["keys"][3].update(shifts={"Head": ["a", 0, 0]}),
    "a list for a part": lambda clip: clip["weapon"].update(part=["RightHand"]),
    "a class nobody knows": lambda clip: clip["weapon"].update({"class": "umbrella"}),
    "a second grip without a place": lambda clip: clip["weapon"].update(second={
        "part": "LeftHand", "grip": [0, 0, 0], "fist": [0, 0, 1]}),
    "a second grip on no part": lambda clip: clip["weapon"].update(second={"part": "Tail"}),
    "a word for a loop": lambda clip: clip.update(loop="no"),
}
JUNK = (None, "x", [], {}, [["x"]], -1, True, 10 ** 400, math.nan)


def places_of(value, way=()):
    """The way to every value inside a clip, with a few keys only."""
    inside = value.items() if isinstance(value, dict) else enumerate(value[:2]) if isinstance(
        value, (list, tuple)) else ()
    for name, item in inside:
        yield (*way, name)
        yield from places_of(item, (*way, name))


def replaced(clip: dict, way: tuple, value) -> dict:
    if not way:
        return value
    copied = dict(clip) if isinstance(clip, dict) else list(clip)
    copied[way[0]] = replaced(copied[way[0]], way[1:], value)
    return copied


class Checks(unittest.TestCase):
    def results(self, clip, **options):
        return check_clip.inspect(clip, **options)

    def assert_finds(self, check, clip, **options):
        found = self.results(clip, **options)[check]
        self.assertTrue(found, f"{check} found nothing")

    def test_every_example_passes(self):
        chain = {"combo-1": "combo-2", "combo-2": "combo-3"}
        for name, clip in CLIPS.items():
            with self.subTest(clip=name):
                found = self.results(clip, following=CLIPS.get(chain.get(name)))
                self.assertEqual({k: v for k, v in found.items() if v}, {})

    def test_every_check_runs_on_some_example(self):
        ran = {name for clip in CLIPS.values()
               for name, found in self.results(clip, following=clip, blended=clip).items()
               if found is not None}
        self.assertEqual(ran, set(check_clip.CHECKS))

    def test_data(self):
        def swap(key, index):
            key["time"] = 1.0 if index == 3 else key["time"]
        self.assert_finds("data", changed("walk", swap))
        for name, change in BROKEN.items():
            clip = copy.deepcopy(CLIPS["overhead"])
            change(clip)
            with self.subTest(broken=name):
                self.assert_finds("data", clip)
        self.assert_finds("data", changed("walk", lambda key, _: key["joints"].update(Wing=(
            1, 0, 0, 0))))
        self.assert_finds("data", changed("walk", lambda key, _: key["joints"].update(Head=(
            1, 1, 0, 0))))
        self.assert_finds("data", changed("walk", lambda key, _: key.update(
            shifts={"LeftUpperArm": (0, 0.3, 0)})))

    def test_no_damage_crashes_a_check(self):
        """Any value of a clip may be junk: that is a finding or a clean result, no traceback."""
        clip = copy.deepcopy(CLIPS["hit-from-front"])
        clip.update(weapon={**CLIPS["overhead"]["weapon"], "class": "sword",
                            "second": second_grip(R15, -0.5)},
                    events=[{"time": 0.1, "name": "HitStart"}])
        clip["plan"].update(kind="strike", windup=0.1, contact=0.2, follow=0.3)
        few = {**clip, "keys": [{**key, "joints": {name: key["joints"][name] for name in (
            "LowerTorso", "UpperTorso", "RightUpperArm", "RightLowerArm", "RightHand",
            "LeftHand")}}
            for key in clip["keys"]]}
        for way, junk in product(places_of(few), JUNK):
            with self.subTest(way=way, junk=str(junk)[:9]):
                self.assertIsInstance(self.results(replaced(few, way, junk)), dict)

    def test_a_blow_without_hips_is_measured(self):
        clip = changed("overhead", lambda key, _: [key["joints"].pop(part) for part in (
            "LowerTorso", "LeftUpperLeg", "LeftLowerLeg", "LeftFoot", "RightUpperLeg",
            "RightLowerLeg", "RightFoot")])
        self.assertIsNone(self.results(clip)["weight"])
        self.assertEqual(self.results(clip)["order"], [])

    def test_loop(self):
        last = len(CLIPS["walk"]["keys"]) - 1
        self.assert_finds("loop", changed("walk", turned("Head", rot.turn((0, 1, 0), 8), [last])))
        clip = copy.deepcopy(CLIPS["idle"])  # same pose at both ends, but it bounces off the seam
        for key in clip["keys"]:
            swing = 80 * abs(math.sin(math.pi * key["time"] / duration(clip)))
            key["joints"]["Head"] = rot.turn((0, 1, 0), swing)
        clip["keys"][-1]["joints"]["Head"] = clip["keys"][0]["joints"]["Head"]
        self.assert_finds("loop", clip)

        def sway(key, _):  # fast legs are no excuse for a head that is thrown around
            key["joints"]["Head"] = rot.turn((0, 1, 0), 60 * math.sin(
                math.pi * key["time"] / duration(CLIPS["run"])))
        found = self.results(changed("run", sway))["loop"]
        self.assertTrue(any("Head" in finding for finding in found), found)
        jump = changed("idle", lambda key, _: key.update(root=(key["time"] * 0.1, 0, 0)))
        self.assert_finds("loop", jump)

    def test_a_loop_is_a_circle(self):
        """A jump next to the seam is found like one in the middle, and one foot may land on the
        seam if the other does the same elsewhere."""
        last = len(CLIPS["idle"]["keys"]) - 1
        turn = rot.turn((1, 0, 0), 29)
        places = ([0, last], [last - 1], [1], [last - 1, 0, last], [0, 1, last])
        for where, part in product(places, CLIPS["idle"]["keys"][0]["joints"]):
            with self.subTest(keys=where, part=part):
                self.assert_finds("speed", changed("idle", turned(part, turn, where)))
        for speed, frames in ((22, 13), (20, 13), (25, 11)):
            clip = gait.biped_clip("s", replace(gait.SPRINT, speed=speed, frames=frames))
            self.assertEqual({k: v for k, v in self.results(clip).items() if v}, {})

        def rest(key, index):  # 0.2 s still before the seam and 0.2 s behind it
            if index < 7 or index > last - 7:
                key.update(copy.deepcopy({"joints": first["joints"], "root": first["root"]}))
        first = CLIPS["idle"]["keys"][0]
        self.assert_finds("still", changed("idle", rest))

    def test_a_foot_that_stands_across_the_seam(self):
        """It slides 0.04 studs before the seam and 0.04 behind it: each is too little to see."""
        def creep(key, _):
            time = key["time"]
            slid = 0.04 * (time if time < 1 else 2 - time if time < 3 else time - 4)
            key["root"] = rot.add(key["root"], (slid, 0, 0))
        plants = {"Left": [[0, 1], [3, 4]]}
        self.assertEqual(self.results(changed("idle", keep, plants=plants))["feet"], [])
        self.assert_finds("feet", changed("idle", creep, plants=plants))

    def test_speed(self):
        self.assert_finds("speed", changed("idle", turned("Head", rot.turn((0, 1, 0), 80),
                                                          range(60, 200))))

    def test_one_bad_key(self):
        """A key that jumps out and back is found at every place, in the swing too."""
        places = (("idle", "UpperTorso", 60, 35), ("overhead", "Head", 12, 60),
                  ("overhead", "UpperTorso", 11, 60), ("run", "LeftUpperArm", 14, 35))
        for (clip, part, index, degrees), axis in product(places, ((1, 0, 0), (0, 1, 0))):
            with self.subTest(clip=clip, part=part, axis=axis):
                found = self.results(changed(clip, turned(part, rot.turn(axis, degrees),
                                                          [index])))["speed"]
                self.assertTrue(any(part in finding for finding in found), found)

    def test_a_bad_key_does_not_excuse_itself(self):
        """Its neighbors are bent by it, and must be judged without it."""
        places = (("jump", 0.23), ("overhead", 0.20), ("horizontal", 0.5), ("hit-from-front", 0.2))
        for (clip, time), axis, part in product(places, ((1, 0, 0), (0, 1, 0)),
                                                CLIPS["jump"]["keys"][0]["joints"]):
            with self.subTest(clip=clip, part=part, axis=axis):
                self.assert_finds("speed", changed(clip, turned(part, rot.turn(axis, 50),
                                                                [round(time * 30)])))

    def test_a_swing_excuses_only_what_whips(self):
        """A head or a leg that turns in one frame of the blow and stays there."""
        clip = CLIPS["overhead"]
        since = range(round(0.37 * 30), len(clip["keys"]))
        for part, degrees in (("Head", 170), ("Head", 60), ("LeftUpperArm", 120),
                              ("UpperTorso", 90)):
            with self.subTest(part=part, degrees=degrees):
                self.assert_finds("speed", changed("overhead", turned(
                    part, rot.turn((0, 1, 0), degrees), since)))

    def test_the_root_is_judged_like_a_joint(self):
        for clip, shift in product(("run", "jump", "sprint"), ((0, 1.5, 0), (0.5, 0, 0))):
            def lift(key, index, to=shift):
                key["root"] = rot.add(key["root"], to) if index == 12 else key["root"]
            with self.subTest(clip=clip, shift=shift):
                self.assert_finds("speed", changed(clip, lift))

    def test_a_clip_with_fewer_keys_a_second(self):
        clip, keys = copy.deepcopy(CLIPS["idle"]), []
        for index in range(81):
            pose, shift = sample(CLIPS["idle"], index / 20)
            keys.append({"time": index / 20, "joints": pose, "root": shift})
        clip["keys"] = keys
        self.assertEqual(self.results(clip)["speed"], [])
        keys[40]["joints"]["Head"] = rot.multiply(keys[40]["joints"]["Head"],
                                                  rot.turn((0, 1, 0), 45))
        self.assert_finds("speed", clip)

    def test_other_timings_from_the_tables_pass(self):
        """What strikes.md and locomotion.md recommend is not refused by the checks."""
        frames = 0, 3, 6, 9, 16, 20
        light = [{**key, "at": frame / 30} for key, frame in zip(examples.HORIZONTAL, frames)]
        clips = strike_clips(["light"], light)
        for blow in examples.HITS.values():
            keys = examples.hit_keys(*blow)
            clips.append(action_clip("hit", [keys[0], {**keys[1], "at": 0.1}, *keys[2:]]))
        for speed, count in ((12, 14), (18, 18), (20, 16), (24, 14), (26, 13)):
            clips.append(gait.biped_clip("run", replace(gait.RUN, speed=speed, frames=count)))
        for speed, count in ((4, 24), (5, 22), (7, 24)):
            clips.append(gait.biped_clip("walk", replace(gait.WALK, speed=speed, frames=count)))
        for clip in clips:
            with self.subTest(clip=clip["name"], plan=clip["plan"]):
                self.assertEqual({k: v for k, v in self.results(clip).items() if v}, {})

    def test_a_jump_between_two_keys(self):
        self.assert_finds("speed", changed("idle", turned("UpperTorso", rot.turn((0, 1, 0), 32),
                                                          range(60, 121))))

    def test_weight(self):
        def stay(key, _):
            key["root"] = (key["root"][0], key["root"][1], 0)
        self.assert_finds("weight", changed("overhead", stay))
        self.assert_finds("weight", changed("horizontal", stay))

    def test_order(self):
        clip = changed("overhead", keep)
        keys = CLIPS["overhead"]["keys"]
        for index, key in enumerate(clip["keys"]):  # hips and chest come five frames late
            late = keys[max(index - 5, 0)]["joints"]
            key["joints"].update({part: late[part] for part in ("LowerTorso", "UpperTorso")})
        self.assert_finds("order", clip)

    def test_gait(self):
        def stiff(*parts):
            return lambda key, _: key["joints"].update(dict.fromkeys(parts, rot.IDENTITY))
        self.assert_finds("gait", changed("walk", stiff("LowerTorso", "UpperTorso")))
        self.assert_finds("gait", changed("creature-walk", stiff("Hips", "Chest", "Neck")))
        plants = {"Left": [[0, 0.3]], "Right": [[0.2, 0.5333]]}
        self.assert_finds("gait", changed("run", keep, plants=plants))
        folded = replace(gait.WALK, knee=45)
        clip = gait.biped_clip("folded", folded)
        self.assertTrue(any("push-off" in finding for finding in self.results(clip)["gait"]))

    def test_roll(self):
        def spin(key, index):
            key["joints"]["RightLowerArm"] = rot.multiply(
                key["joints"]["RightLowerArm"], rot.turn((0, 1, 0), 40 * index))
        self.assert_finds("roll", changed("idle", spin))

    def test_reversals(self):
        clip = CLIPS["horizontal"]
        middle = round(clip["plan"]["contact"] * 30)
        self.assert_finds("reversals", changed("horizontal", turned(
            "RightHand", rot.turn((0, 1, 0), 50), [middle])))

    def test_wrist(self):
        self.assert_finds("wrist", changed("overhead", turned("RightHand",
                                                              rot.turn((0, 0, 1), 85))))

    def test_hinges(self):
        self.assert_finds("hinges", changed("idle", turned("LeftLowerArm",
                                                           rot.turn((1, 0, 0), -60))))
        self.assert_finds("hinges", changed("idle", turned("LeftLowerArm",
                                                           rot.turn((0, 0, 1), 40))))

        def flip(key, index):
            """Elbow jumps to the other side while shoulder and wrist stay."""
            limb = R15.arms["Left"]
            side = 1 if index < 60 else -1
            upper, lower, *_ = solve_limb(hinge_of(R15, limb), (0, -1.1, 0), (side, 0, 0.2))
            key["joints"].update({limb.upper: upper, limb.lower: lower})
        self.assert_finds("hinges", changed("idle", flip))

    def test_arm_in_body(self):
        self.assert_finds("arm in body", changed("idle", turned("LeftUpperArm",
                                                                rot.turn((0, 0, 1), 45))))

    def test_blade_in_body(self):
        clip = changed("overhead", keep)
        clip["weapon"]["blade"], clip["weapon"]["edge"] = (-1, 0, 0), (0, -1, 0)
        self.assert_finds("blade in body", clip)

    def test_feet(self):
        self.assert_finds("feet", changed("run", keep, speed=11))
        self.assert_finds("feet", changed("walk", lambda key, _: key.update(
            root=rot.add(key["root"], (0, 0.2, 0)))))
        for plants, found in (({"Left": [], "Right": []}, False), ({"Left": [[0.1, 0.1]]}, True)):
            result = self.results(changed("run", keep, plants=plants))["feet"]
            self.assertEqual(bool(result), found)  # nothing measured is no pass
            self.assertNotEqual(result, [])

    def test_root(self):
        self.assert_finds("root", changed("hit-from-front", lambda key, _: key.update(
            root=(0, 0, key["time"]))))

    def test_edge(self):
        clip = changed("horizontal", keep)
        held = clip["weapon"]
        held["edge"] = rot.rotate(rot.turn(held["blade"], 90), held["edge"])
        self.assert_finds("edge", clip)

    def test_contact(self):
        self.assert_finds("contact", changed("horizontal", keep, contact=0.65,
                                                 follow=0.7))
        self.assert_finds("contact", CLIPS["overhead"], window=(0.1, 0.2))
        self.assertEqual(self.results(CLIPS["horizontal"], window=(0.2, 0.35))["contact"], [])
        self.assert_finds("contact", CLIPS["run"], window=(0.1, 0.2))  # asked for, not there
        fist = changed("overhead", keep)
        fist["weapon"] = None
        self.assertIsNone(self.results(fist)["contact"])
        self.assert_finds("contact", fist, window=(0.1, 0.2))
        self.assertEqual(self.results(fist, window=(0.3, 0.5))["contact"], [])

    def test_markers(self):
        def marked(**times):
            clip = changed("overhead", keep)
            clip["events"] = [{"name": name, "time": time} for name, time in times.items()]
            return clip

        self.assertEqual(self.results(CLIPS["overhead"])["markers"], [])
        self.assertIsNone(self.results(CLIPS["run"])["markers"])
        for times in ({"HitStart": 0.55, "HitEnd": 0.4}, {"HitStart": 0.4},
                      {"HitStart": 0.5, "HitEnd": 0.6},
                      {"HitStart": 0.4, "HitEnd": 0.55, "ControlBack": 0.45}):
            with self.subTest(**times):
                self.assert_finds("markers", marked(**times))
        twice = changed("overhead", keep)
        twice["events"] = [*twice["events"], twice["events"][0]]
        self.assert_finds("markers", twice)

    def test_control_comes_back_before_the_end(self):
        for name in ("overhead", "horizontal", "thrust", "combo-3"):
            clip = CLIPS[name]
            times = {event["name"]: event["time"] for event in clip["events"]}
            self.assertLess(times["ControlBack"], duration(clip) - 0.05, name)
            self.assertGreaterEqual(times["ControlBack"], times["HitEnd"], name)
            self.assertLess(min(abs(key["time"] - times["ControlBack"])
                                for key in clip["keys"]), 1e-3, name)
        with self.assertRaisesRegex(ValueError, "share"):
            strike_clips(["x"], examples.HORIZONTAL, weapon(), free=2)

    def test_start_and_still(self):
        def freeze(key, index):
            if index < 12:
                key.update(copy.deepcopy({"joints": first["joints"], "root": first["root"]}))
        first = CLIPS["overhead"]["keys"][0]
        clip = changed("overhead", freeze)
        self.assert_finds("start", clip)
        self.assert_finds("still", clip)

    def test_head(self):
        """A nod of 30 degrees, and a quick shake that stays small."""
        for axis, size, waves in (((1, 0, 0), 15, 1), ((0, 1, 0), 6, 4)):
            def wag(key, _, turn=axis, most=size, often=waves):
                share = key["time"] / duration(CLIPS["run"])
                key["joints"]["Head"] = rot.multiply(key["joints"]["Head"], rot.turn(
                    turn, most * math.sin(2 * math.pi * often * share)))
            with self.subTest(axis=axis):
                self.assert_finds("head", changed("run", wag))

    def test_shoulders_that_turn_with_the_hips(self):
        for name in ("walk", "jog", "run", "sprint"):
            def follow(key, _):
                key["joints"]["UpperTorso"] = key["joints"]["LowerTorso"]
            found = self.results(changed(name, follow))["gait"]
            self.assertTrue(any("instead of against" in finding for finding in found), found)

    def test_second_grip(self):
        """Every frame counts: one of them with a loose hand is enough."""
        for name, turn, only in (("great-overhead", rot.turn((1, 0, 0), 30), [20]),
                                 ("polearm-thrust", rot.turn((1, 0, 0), 25), None)):
            with self.subTest(clip=name):
                self.assert_finds("grip", changed(name, turned("LeftUpperArm", turn, only)))
        across = changed("great-overhead", turned("LeftHand", rot.turn((0, 1, 0), 80)))
        self.assertTrue(any("across" in found for found in self.results(across)["grip"]))

    def test_an_upside_down_weapon(self):
        for name in ("polearm-thrust", "great-overhead"):
            clip = changed(name, keep)
            held = clip["weapon"]
            held["blade"] = rot.scale(held["blade"], -1)
            held["second"] = {**held["second"], "at": -held["second"]["at"],
                              "fist": rot.scale(held["second"]["fist"], -1)}
            found = self.results(clip)["grip"]
            with self.subTest(clip=name):
                self.assertTrue(found and not any("palm" in finding for finding in found), found)

    def test_legs_with_knees_stay_apart(self):
        """Both thighs turned in by 12 degrees: the feet stand 0.33 studs apart."""
        def inward(key, _):
            for side, way in (("Left", 1), ("Right", -1)):
                name = f"{side}UpperLeg"
                key["joints"][name] = rot.multiply(rot.turn((0, 0, 1), 12 * way),
                                                   key["joints"][name])
        self.assert_finds("legs", changed("idle", inward))

    def test_neck(self):
        for turn in ((0, 150, 0), (0, -95, 0), (-70, 0, 0), (0, 0, 60)):
            with self.subTest(turn=turn):
                self.assert_finds("neck", changed("idle", turned("Head", rot.euler(*turn))))
        self.assertEqual(self.results(changed("idle", turned("Head", rot.euler(0, 60, 0))))["neck"],
                         [])

    def test_a_blow_in_slow_motion(self):
        """Every pose stays right when all times are tripled; only the force is gone."""
        for name, times in (("great-overhead", 3), ("overhead", 3), ("horizontal", 0.3)):
            clip = changed(name, lambda key, _, slow=times: key.update(time=key["time"] * slow))
            plan = clip["plan"]
            plan.update({mark: plan[mark] * times for mark in ("windup", "contact", "follow")})
            plan["plants"] = {foot: [[time * times for time in span] for span in spans]
                              for foot, spans in plan["plants"].items()}
            clip["events"] = [{**event, "time": event["time"] * times} for event in clip["events"]]
            with self.subTest(clip=name):
                self.assert_finds("tempo", clip)

    def test_a_weapon_hidden_by_the_body(self):
        """The same arms, and a hammer that the body covers: in front of the belly at contact."""
        def sunk(key, _):
            key["joints"]["RightUpperArm"] = rot.multiply(
                rot.turn((1, 0, 0), -45), key["joints"]["RightUpperArm"])
        self.assert_finds("visible", changed("great-overhead", sunk))
        bare = CLIPS["r6-jab"]
        self.assertIsNone(self.results(bare)["visible"])  # a fist is no weapon to look for

    def test_legs_in_one_piece_stay_apart(self):
        def cross(key, _):
            for side, way in (("Left", 1), ("Right", -1)):
                key["joints"][f"{side} Leg"] = rot.multiply(
                    rot.turn((0, 0, 1), 16 * way), key["joints"][f"{side} Leg"])
        self.assert_finds("legs", changed("r6-run", cross))

    def test_a_stiff_arm_gains_reach_by_sliding(self):
        """The same jab with and without the slide, and one that slides too far."""
        def reach(clip):
            tips = []
            for key in clip["keys"]:
                placed = place_parts(R6, key["joints"], key["root"], key.get("shifts"))
                shoulder = on_part(placed, "Torso", R6.parts["Right Arm"].joint)
                tips.append(rot.length(rot.sub(on_part(placed, "Right Arm", (0.5, -1.5, 0)),
                                               shoulder)))
            return max(tips)

        contact = CLIPS["r6-jab"]["plan"]["contact"]
        key = min(CLIPS["r6-jab"]["keys"], key=lambda one: abs(one["time"] - contact))
        placed = place_parts(R6, key["joints"], key["root"], key["shifts"])
        fist = on_part(placed, "Right Arm", (0.5, -1.5, 0))
        self.assertGreater(placed["Torso"][1][2] - fist[2], 2.6)  # studs ahead of the torso

        still = moves.jab_clips(replace(R6, slack={**R6.slack, "Right Arm": 0}))[0]
        self.assertGreater(reach(CLIPS["r6-jab"]), reach(still) + 0.25)
        most = max(rot.length(key["shifts"]["Right Arm"]) for key in CLIPS["r6-jab"]["keys"])
        self.assertLessEqual(most, R6.slack["Right Arm"] + 1e-6)

        def pull(key, _):
            key["shifts"] = {**key["shifts"], "Right Arm": (0, -0.6, 0)}
        self.assert_finds("data", changed("r6-jab", pull))

    def test_blend(self):
        """Gaits that fade into each other land together; one a quarter of a step late does not."""
        for one, two in (("walk", "jog"), ("jog", "run"), ("run", "sprint")):
            self.assertEqual(self.results(CLIPS[one], blended=CLIPS[two])["blend"], [])
        whole = duration(CLIPS["run"])
        late = {foot: [[(time + whole / 8) % whole for time in span] for span in spans]
                for foot, spans in CLIPS["run"]["plan"]["plants"].items()}
        self.assertTrue(self.results(CLIPS["walk"], blended=changed(
            "run", keep, plants=late))["blend"])
        self.assertTrue(self.results(CLIPS["walk"], blended=CLIPS["overhead"])["blend"])

    def test_floor(self):
        self.assert_finds("floor", changed("death-back", lambda key, _: key.update(
            root=rot.add(key["root"], (0, -0.25, 0)))))

    def test_start_and_stop_lead_into_the_run(self):
        for one, two in (("start-run", "run"), ("run", "stop-run")):
            self.assertEqual(self.results(CLIPS[one], following=CLIPS[two])["next"], [])
        self.assert_finds("next", CLIPS["start-run"], following=CLIPS["walk"])

    def test_the_stop_brakes(self):
        """The front foot lands far ahead of the hips while the trunk leans back."""
        clip = CLIPS["stop-run"]
        ahead = []
        for key in clip["keys"]:
            placed = place_parts(R15, key["joints"], key["root"])
            lean = rot.rotate(placed["LowerTorso"][0], (0, 1, 0))[2]
            ahead.append((placed["LowerTorso"][1][2] - placed["LeftFoot"][1][2]) * (lean > 0.1))
        self.assertGreater(max(ahead), 1.3)

    def test_next(self):
        self.assert_finds("next", CLIPS["combo-1"], following=CLIPS["combo-3"])


class CommandLine(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.here = Path(folder.name)
        self.good, self.bad = self.here / "good.json", self.here / "bad.json"
        save(CLIPS["run"], self.good)
        save(changed("run", keep, speed=11), self.bad)

    def run_script(self, script, *options):
        return subprocess.run([sys.executable, script, *options], capture_output=True, text=True,
                              check=False)

    def check(self, *options):
        return self.run_script(HERE / "check_clip.py", *options).returncode

    def test_exit_codes(self):
        self.assertEqual(load(self.good)["name"], "run")
        self.assertEqual(self.check(self.good), 0)
        self.assertEqual(self.check(self.good, self.bad), 1)
        for clip, word in ((self.good, "PASS"), (self.bad, "FAIL")):
            first = self.run_script(HERE / "check_clip.py", clip).stdout.splitlines()[0]
            self.assertRegex(first, rf"^{word}  check_clip  \d+/\d+$")
        self.assertEqual(self.check(self.bad, "--allow", "feet"), 0)

    def test_bad_input_is_one_line_and_exit_code_2(self):
        clip = json.loads(self.good.read_text(encoding="utf-8"))
        cases = {"a list": [1, 2], "a word": "clip", "no keys": {**clip, "keys": []},
                 "keys that are none": {**clip, "keys": [1, 2]},
                 "events that are none": {**clip, "events": 5},
                 "plants that are none": {**clip, "plan": {"plants": [1]}}}
        for name, content in cases.items():
            self.bad.write_text(json.dumps(content), encoding="utf-8")
            result = self.run_script(HERE / "check_clip.py", self.bad)
            with self.subTest(case=name):
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertEqual(result.stderr.count("\n"), 1, result.stderr)
        self.bad.write_text("{", encoding="utf-8")
        self.assertEqual(self.check(self.bad), 2)
        self.assertEqual(self.check(self.here / "missing.json"), 2)
        self.bad.write_text("[" * 200000, encoding="utf-8")
        self.assertEqual(self.check(self.bad), 2)
        self.assertEqual(self.check(self.good, "--contact", "nan,nan"), 2)
        self.assertEqual(self.check(self.good, "--contact", "0.4,0.1"), 2)

    def test_a_crash_is_no_finding(self):
        code = "from clip import run; run(lambda: {}['x'])"
        result = subprocess.run([sys.executable, "-c", code], cwd=HERE, capture_output=True,
                                text=True, check=False)
        self.assertEqual((result.returncode, result.stderr.count("\n")), (2, 1), result.stderr)
        self.assertIn("KeyError", result.stderr)

    def test_a_link_to_the_script_works(self):
        link = self.here / "check.py"
        link.symlink_to(HERE / "check_clip.py")
        self.assertEqual(self.run_script(link, self.good).returncode, 0)
        self.assertEqual(self.run_script(link, self.bad).returncode, 1)

    def test_a_report_never_lands_on_a_clip(self):
        before = self.good.read_bytes()
        self.assertEqual(self.check(self.good, "--json", self.good, "--force"), 2)
        self.assertEqual(self.check(self.good, "--json", self.bad), 2)
        self.assertEqual(self.good.read_bytes(), before)
        report = self.here / "report.json"
        self.assertEqual(self.check(self.good, self.bad, "--json", report), 1)
        rows = json.loads(report.read_text(encoding="utf-8"))
        self.assertEqual([row["clip"] for row in rows], ["run", "run"])  # one name, two clips
        self.assertTrue(rows[1]["checks"]["feet"])

    def test_another_name_for_the_same_file(self):
        """A second link stands in for M.json beside m.json, which many disks take for one."""
        before, other = self.good.read_bytes(), self.here / "other.json"
        other.hardlink_to(self.good)
        self.assertEqual(self.check(self.good, "--json", other, "--force"), 2)
        self.assertEqual(self.good.read_bytes(), before)

    def test_save_replaces_only_when_told(self):
        self.bad.write_text("mine", encoding="utf-8")
        with self.assertRaises(ValueError):
            save(CLIPS["run"], self.bad)
        self.assertEqual(self.bad.read_text(encoding="utf-8"), "mine")
        save(CLIPS["run"], self.bad, force=True)
        self.assertEqual(load(self.bad)["name"], "run")

    def test_pictures_and_examples_replace_nothing(self):
        strip, before = HERE / "pose_strip.py", self.bad.read_bytes()
        picture = self.here / "strip.png"
        self.assertEqual(self.run_script(strip, self.good, self.bad).returncode, 2)
        self.assertEqual(self.bad.read_bytes(), before)
        self.assertEqual(self.run_script(strip, self.good, picture, "--count", "2").returncode, 0)
        self.assertEqual(picture.read_bytes()[:4], b"\x89PNG")
        self.assertEqual(self.run_script(strip, self.good, picture).returncode, 2)
        self.assertEqual(self.run_script(strip, self.good, picture, "--force", "--count",
                                         "2").returncode, 0)
        # A long weapon fits: nothing but the ground touches the rim of the picture
        save(CLIPS["great-overhead"], self.here / "great.json")
        for view in ("back", "side"):
            self.assertEqual(self.run_script(strip, self.here / "great.json", picture, "--force",
                                             "--view", view, "--count", "6").returncode, 0)
            self.assertEqual(rim_colors(picture), 1, view)
        make = HERE / "make_examples.py"
        for options, code in ((("--only", "run"), 0), (("--only", "walk, sprint"), 0),
                              (("--only", "run"), 2),
                              (("--only", "run", "--force"), 0)):
            self.assertEqual(self.run_script(make, "--out", self.here, *options).returncode, code)


def rim_colors(picture: Path) -> int:
    """How many colors the topmost row of a picture has; a weapon that is cut off adds one."""
    data = picture.read_bytes()
    width = int.from_bytes(data[16:20])
    length = int.from_bytes(data[33:37])
    row = zlib.decompress(data[41:41 + length])[1:1 + 3 * width]
    return len({row[index:index + 3] for index in range(0, len(row), 3)})


def made(name: str) -> list:
    return examples.EXAMPLES[name]()


def take(clips: dict):
    CLIPS.update(clips)


def tried(name: str) -> tuple:
    """(what went wrong in one test, how many ran)"""
    result = unittest.TestResult()
    unittest.defaultTestLoader.loadTestsFromName(name, sys.modules[__name__]).run(result)
    wrong = [*result.failures, *result.errors]
    return [f"FAIL: {test.id()}\n{text}" for test, text in wrong], result.testsRun


def names_of(suite):
    for test in suite:
        if isinstance(test, unittest.TestSuite):
            yield from names_of(test)
        else:
            yield ".".join(test.id().split(".")[-2:])


def main(wanted: list, processes: int) -> int:
    loader = unittest.defaultTestLoader
    names = wanted or list(names_of(loader.loadTestsFromModule(sys.modules[__name__])))
    with ProcessPoolExecutor(processes) as pool:
        clips = {clip["name"]: clip for row in pool.map(made, examples.EXAMPLES) for clip in row}
    with ProcessPoolExecutor(processes, initializer=take, initargs=(clips,)) as pool:
        # The two that take longest go first, or the others wait for them at the end
        rows = list(pool.map(tried, sorted(names, key=lambda name: "nudging" not in name)))
    wrong = [text for texts, _ in rows for text in texts]
    print(*wrong, f"{'FAIL' if wrong else 'PASS'}  test_clip  {sum(ran for _, ran in rows)} tests, "
          f"{len(wrong)} failed", sep="\n")
    return 1 if wrong else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Tests the solver, the gaits and every check.")
    parser.add_argument("names", nargs="*", metavar="Class.test")
    parser.add_argument("--processes", type=int, default=4)
    options = parser.parse_args()
    sys.exit(main(options.names, options.processes))
