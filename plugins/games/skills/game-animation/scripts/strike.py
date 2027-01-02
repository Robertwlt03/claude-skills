"""Weapon swings and other keyed actions, solved from a few strong poses.

Start:  imported by make_examples.py or by a script of your own, not started itself
Needs:  Python 3.10 or newer, nothing else
A key is a dictionary; what it leaves out stays as in the key before:
  at      seconds, on whole frames    name    "windup", "contact", "follow", "recover" or any other
  thrust  True at a contact that stabs: the point leads there, not the edge
  hips    (lean, turn, tilt)          chest   the same, against the hips
  head    (lean, turn, tilt); it keeps to the front and follows the body by a quarter
  move    (right, up, forward) of the pelvis; a named key of a swing without it shifts the weight
          back for the wind-up and forward for the blow
  left    (swing, out, inward twist, elbow bend) of the free arm
  feet    {"Left": (right, forward, turn, height, heel), "Right": ...}; the last two may be left
          out. Another place is a step, down again a frame before the key; the same place with
          another turn pivots on the toes. `heel` lifts the heel in degrees, and it comes up by
          itself where the leg would be too short.
  hand    (right, up, forward) of the grip, counted from the right shoulder
  blade   (right, up, forward), where the blade points
Lean is positive forward, turn is positive to the left, tilt is positive to the left side.

The arm is solved only at the keys, for all of them together: at each key the solver lists legal
arm poses (elbow side and roll of the blade) and picks the row with the least twisting, with one
roll direction from wind-up to follow-through. Between the keys joint angles run along smooth
curves, so nothing can flip there. Then the edge is turned into the path the blade really takes at
contact, and the row is picked again.
"""

import math
import random

import rotation as rot
from clip import FORMAT, Curve, TurnCurve, roll_back
from hands import WRIST, arm_slide, left_hand, other_hand_price, overreach, wished_pole
from rigs import (R15, Rig, arm_points, depth_in_box, hinge_of, on_part, place_parts,
                  solve_limb)

FRAME = 1 / 30
DOWN, FORWARD = (0, -1, 0), (0, 0, -1)
SHOULDER = {"Right": 1, "Left": -1}
BODY = {"hips": (0, 0, 0), "chest": (0, 0, 0), "head": (0, 0, 0), "move": (0, 0, 0),
        "left": (0, 8, 0, 20)}
LEAD = {"hips": 3, "move": 3, "chest": 2, "head": 2, "left": -1}  # frames before the sword arm
WEIGHT = {"windup": (0.05, -0.28, -0.25), "contact": (0, -0.48, 0.20), "follow": (0, -0.55, 0.42)}
TRIES = 10  # arm poses tried for each key of a swing
SWING = ("windup", "contact", "follow")
SPARE_KNEE, HIGHEST_HEEL = 12, 60  # degrees: a leg straighter than this lifts its heel
SLIDE = 0.35  # share of a step that a stiff leg takes by sliding under the torso


def axes(values):
    """(right, up, forward) as the author writes it, into the rig's axes."""
    return values[0], values[1], -values[2]


def lean_turn_tilt(values):
    return rot.euler(pitch=-values[0], yaw=values[1], roll=values[2])


def weapon(length=4.0, angle=60.0, roll=0.0, part="RightHand", grip=(0, -0.290, 0), kind=None,
           second=None) -> dict:
    """How the hand holds the weapon. `angle` lies between blade and forearm: a neutral fist gives
    60 to 65 degrees; an unset Tool.Grip gives 90. `roll` turns the handle in the fist. `kind` is a
    class from CARRY in clip.py, `second` what `second_grip` in hands.py returns."""
    bent = math.radians(angle)
    blade = (0.0, -math.cos(bent), -math.sin(bent))
    edge = rot.rotate(rot.turn(blade, roll), (0.0, -math.sin(bent), math.cos(bent)))
    return {"part": part, "grip": grip, "blade": blade, "edge": edge, "length": length,
            **({"class": kind} if kind else {}), **({"second": second} if second else {})}


def fist() -> dict:
    """The bare right fist of a character whose arms are one piece: the point that hits is the end
    of the arm. Use it with `thrust` at contact."""
    return {"part": "Right Arm", "grip": (0.5, -1.5, 0), "blade": (0, -1, 0), "edge": (0, 0, -1),
            "length": 0.5}


def filled(keys: list) -> list:
    """Every key complete and on a whole frame, so that each value can be read as one curve."""
    state = {**BODY, "feet": {"Left": (-0.5, 0, 0, 0, 0), "Right": (0.5, 0, 0, 0, 0)}}
    rows = []
    if len(keys) < 2:
        raise ValueError("an action needs at least two keys")
    for index, key in enumerate(keys):
        if not isinstance(key.get("at"), (int, float)):
            raise ValueError(f"key {index}: 'at' is missing, the time in seconds")
        feet = {side: (*place, 0, 0)[:5] for side, place in key.get("feet", {}).items()}
        name, move = key.get("name", ""), state["move"]
        state = {**state, "move": WEIGHT.get(name, move), **key, "name": name,
                 "thrust": key.get("thrust", False), "feet": {**state["feet"], **feet}}
        state["at"] = round(key["at"] / FRAME) * FRAME
        if rows and state["at"] - rows[-1]["at"] < FRAME / 2:
            raise ValueError(f"key {index} ({name or 'no name'}) falls on the frame of the key "
                             f"before it or earlier; 'at' has to rise by 1/30 s or more")
        rows.append(dict(state))
    return rows


# Body and legs


class Foot:
    """One foot over time. It is held by its toes: they stay while it turns or lifts its heel."""

    def __init__(self, keys: list, side: str, half: float):
        self.half, self.moves, marks = half, [], []
        for index, key in enumerate(keys):
            right, forward, turned, height, heel = key["feet"][side]
            toes = rot.add((right, height, -forward), rot.rotate(
                rot.turn((0, 1, 0), turned), (0, 0, -half)))
            if index and keys[index - 1]["feet"][side][:2] == (right, forward):
                toes = marks[-1][0][0], height, marks[-1][0][2]
            marks.append((toes, turned, heel))
        for first, second, before, after in zip(keys, keys[1:], marks, marks[1:]):
            start, end, stays = first["at"], second["at"], before[0] == after[0]
            steps = not stays and before[0][1] == after[0][1] == 0
            if steps:
                end = max(end - FRAME, start + FRAME)
            if steps and second["name"] == "contact":  # it begins at the top of the wind-up
                start = max(start - 3 * FRAME, self.moves[-1][0] if self.moves else start)
            if self.moves:
                self.moves[-1] = (self.moves[-1][0], min(self.moves[-1][1], start),
                                  *self.moves[-1][2:])
            self.moves.append((start, end, before, after, stays and before[0][1] == 0))

    def at(self, time) -> tuple:
        """(middle of the sole, turn, heel)"""
        start, end, before, after, stays = next(
            (move for move in reversed(self.moves) if move[0] <= time), self.moves[0])
        u = rot.clamp((time - start) / (end - start), 0, 1)
        share = u * u * (3 - 2 * u)
        turned, heel = (a + (b - a) * share for a, b in zip(before[1:], after[1:]))
        toes = rot.add(before[0], rot.scale(rot.sub(after[0], before[0]), share))
        if not stays and before[0][1] == after[0][1] == 0:
            height = min(0.3, rot.length(rot.sub(after[0], before[0])) / 2)
            toes = rot.add(toes, (0, height * math.sin(math.pi * u) ** 2, 0))
        back = rot.rotate(rot.turn((0, 1, 0), turned), (0, 0, self.half))
        return rot.add(toes, back), turned, heel

    def planted(self, end: float) -> list:
        """[[from, to], ...]: the stretches in which the toes stay on the ground."""
        spans, since = [], self.moves[0][0]
        for start, stop, _, _, stays in self.moves:
            if not stays:
                spans.append([since, start])
                since = stop
        return [span for span in [*spans, [since, end]] if span[1] > span[0]]


class Body:
    """Hips, chest, head, free arm and feet over time, hips first and the free arm last."""

    def __init__(self, rig: Rig, keys: list, loop=False):
        self.rig, self.keys, self.loop = rig, keys, loop
        self.times = [key["at"] for key in keys]
        self.curves = {name: [Curve(self.times, values, loop)
                              for values in zip(*(key[name] for key in keys))] for name in BODY}
        self.feet = {side: Foot(keys, side, rig.parts[foot_name(rig, side)].size[2] / 2)
                     for side in SHOULDER}
        fast = [after["at"] - before["at"] for before, after in zip(keys, keys[1:])
                if after["name"] == "contact" or before is keys[0]]
        self.lead = min(1, min(fast) / (3 * FRAME))  # a short blow or start leaves a short lead
        self.known = {}

    def value(self, name, time):
        """Reads a channel early by its lead; the lead fades in and out at the ends of a clip."""
        start, end = self.times[0], self.times[-1]
        ramp = 0 if self.loop else rot.clamp(min(time - start, end - time) / 0.2, 0, 1)
        time += LEAD[name] * self.lead * FRAME * ramp
        return tuple(curve.at(time) for curve in self.curves[name])

    def pose(self, time):
        """(turns of all parts but the weapon arm, root shift)"""
        return self.whole(time)[:2]

    def slides(self, time) -> dict:
        """Legs in one piece that sit beside their hip, {part: shift}."""
        return self.whole(time)[2]

    def whole(self, time):
        if time not in self.known:  # the solver asks for the same moments again and again
            self.known[time] = self.posed(time)
        return self.known[time]

    def posed(self, time):
        hips, chest = (lean_turn_tilt(self.value(name, time)) for name in ("hips", "chest"))
        head = lean_turn_tilt(self.value("head", time))
        shift = axes(self.value("move", time))
        if self.rig.root == self.rig.chest:  # a body in one piece
            pose, trunk = {self.rig.root: rot.multiply(hips, chest)}, rot.multiply(hips, chest)
        else:
            pose, trunk = {self.rig.root: hips, self.rig.chest: chest}, rot.multiply(hips, chest)
        gaze = rot.multiply(rot.part_way(rot.IDENTITY, trunk, 0.25), head)
        pose[self.rig.head] = rot.multiply(rot.inverse(trunk), gaze)
        pose.update(free_arm(self.rig, "Left", *self.value("left", time)))
        placed = place_parts(self.rig, pose, shift)
        feet = {side: on_its_toes(self.rig, placed, side, *foot.at(time))
                for side, foot in self.feet.items()}
        slides = hip_slides(self.rig, placed, feet)
        pose.update(stand(self.rig, pose, shift, feet, slides)[0])
        if not self.rig.legs:
            shift = on_the_ground(self.rig, pose, shift, slides)
        return pose, shift, slides


def free_arm(rig: Rig, side: str, swing, out, twist, bend) -> dict:
    sign = SHOULDER[side]
    upper = rot.chain(rot.turn((1, 0, 0), swing), rot.turn((0, 0, 1), out * sign),
                      rot.turn((0, 1, 0), twist * sign))
    if side not in rig.arms:
        return {f"{side} Arm": upper}
    limb = rig.arms[side]
    return {limb.upper: upper, limb.lower: rot.turn((1, 0, 0), max(bend, 3)),
            limb.end: rot.turn((1, 0, 0), 6)}  # keyed too, or a lower clip shows through


def foot_name(rig: Rig, side: str) -> str:
    return rig.legs[side].end if side in rig.legs else f"{side} Leg"


def on_its_toes(rig: Rig, placed: dict, side: str, sole, turned, heel) -> tuple:
    """(sole, turn, heel), the heel raised as far as the leg needs it: weight that moves forward
    pulls the rear foot onto its toes."""
    if side not in rig.legs:
        return sole, turned, heel
    limb, flat = rig.legs[side], rot.turn((0, 1, 0), turned)
    hip = on_part(placed, rig.root, rig.parts[limb.upper].joint)

    def short(pitch):
        ankle = sole_to_ankle(rig, limb.end, flat, sole, pitch)[1]
        return rot.length(rot.sub(ankle, hip)) - hinge_of(rig, limb).reach(SPARE_KNEE)

    if short(heel) <= 0 or short(HIGHEST_HEEL) >= short(heel):
        return sole, turned, heel
    low, high = heel, HIGHEST_HEEL
    for _ in range(12):
        middle = (low + high) / 2
        low, high = (middle, high) if short(middle) > 0 else (low, middle)
    return sole, turned, high


def hip_slides(rig: Rig, placed: dict, feet: dict) -> dict:
    """A leg in one piece takes part of a step by sliding forward or back under the torso. It
    comes up to its limit softly, so that no frame shows a stop."""
    if rig.legs:
        return {}
    turned, slides = placed[rig.root][0], {}
    for side, (sole, *_) in feet.items():
        part = rig.parts[f"{side} Leg"]
        ahead = rot.rotate(rot.inverse(turned), rot.sub(sole, on_part(placed, rig.root,
                                                                      part.joint)))[2]
        most = rig.slack[part.name]
        slides[part.name] = (0.0, 0.0, most * math.tanh(SLIDE * ahead / most))
    return slides


def stand(rig: Rig, pose: dict, shift, feet: dict, slides=None) -> tuple:
    """Legs that put each sole where it belongs. `feet`: {side: (sole, turn, heel lift)}, the lift
    in degrees around the toes, below 0 around the heel. Returns (turns, worst miss).
    """
    placed = place_parts(rig, pose, shift)
    turned, _ = placed[rig.root]
    result, worst = {}, 0.0
    for side, (sole, yaw, pitch) in feet.items():
        flat = rot.turn((0, 1, 0), yaw)
        if side not in rig.legs:  # a leg in one piece can only point at the foot
            part = rig.parts[f"{side} Leg"]
            hip = rot.add(part.joint, (slides or {}).get(part.name, (0, 0, 0)))
            aim = rot.rotate(rot.inverse(turned), rot.sub(sole, on_part(placed, rig.root, hip)))
            result[part.name] = rot.shortest(DOWN, aim)
            worst = max(worst, abs(rot.length(aim) - part.size[1]))
            continue
        limb = rig.legs[side]
        foot, ankle = sole_to_ankle(rig, limb.end, flat, sole, pitch)
        target = rot.sub(ankle, on_part(placed, rig.root, rig.parts[limb.upper].joint))
        aim = rot.rotate(rot.inverse(turned), target)
        toes = rot.rotate(rot.multiply(rot.inverse(turned), flat), FORWARD)
        # The knee turns with the leg: in front for a standing one, up for a leg kicked forward
        pole = rot.rotate(rot.shortest(DOWN, aim), toes)
        upper, lower, _, miss = solve_limb(hinge_of(rig, limb), aim, pole)
        result.update({limb.upper: upper, limb.lower: lower, limb.end: rot.multiply(
            rot.inverse(rot.chain(turned, upper, lower)), foot)})
        worst = max(worst, miss)
    return result, worst


def on_the_ground(rig: Rig, pose: dict, shift, slides=None):
    """Legs in one piece cannot bend, so the body rises and falls until the lowest one stands."""
    placed = place_parts(rig, pose, shift, slides)
    lowest = min(on_part(placed, name, (0, part.middle[1] - part.size[1] / 2, z))[1]
                 for name, part in rig.parts.items() if name.endswith("Leg")
                 for z in (-part.size[2] / 2, part.size[2] / 2))
    return shift[0], shift[1] - lowest, shift[2]


def sole_to_ankle(rig: Rig, name: str, flat, sole, pitch):
    """World turn of a foot and the place of its joint. The toes stay when the heel lifts, the
    heel stays when the toes do."""
    part = rig.parts[name]
    bottom = part.middle[1] - part.size[1] / 2
    pivot = (0, bottom, part.middle[2] + part.size[2] * (-0.5 if pitch > 0 else 0.5))
    foot = rot.multiply(flat, rot.turn((1, 0, 0), -pitch))
    under = rot.add(sole, rot.rotate(flat, (0, 0, pivot[2] - part.middle[2])))
    return foot, rot.sub(under, rot.rotate(foot, pivot))


# The weapon arm


def arm_choices(rig: Rig, held: dict, hand, fists: list) -> list:
    """Legal arm poses for one key. `hand` counts from the shoulder; `fists` are ways to point the
    weapon, as (blade, edge, cost), all in the chest's axes. The best few of each are kept."""
    if "Right" not in rig.arms:
        return stiff_choices(held, hand, fists[0][0], rig.slack.get(held["part"], 0))
    hinge = hinge_of(rig, rig.arms["Right"])
    own = rot.inverse(rot.frame(held["blade"], held["edge"]))
    wish = rot.across(wished_pole(hand), rot.unit(hand))
    chest, shoulder = rig.parts[rig.chest], rig.parts[rig.arms["Right"].upper].joint
    still = {rig.chest: (rot.IDENTITY, (0, 0, 0))}
    kept = []
    for blade, edge, price in fists:
        price += other_hand_price(rig, held, hand, blade)
        fist = rot.multiply(rot.frame(blade, edge), own)
        wrist = rot.sub(hand, rot.rotate(fist, held["grip"]))
        choices = [arm_choice(hinge, fist, wrist, wish, swivel, price)
                   for swivel in range(-180, 180, 15)]
        for choice in choices:
            elbow = rot.add(shoulder, rot.rotate(choice["upper"], hinge.a))
            end = rot.add(shoulder, wrist)
            middle = rot.scale(rot.add(elbow, end), 0.5)
            depth = max(depth_in_box(still, chest, point) for point in (elbow, middle, end))
            choice["cost"] += 15 * max(depth + 0.30, 0)  # arms are about 0.43 thick
        kept += sorted(choices, key=lambda choice: choice["cost"])[:8]
    return sorted(kept, key=lambda choice: choice["cost"])[:60]


def stiff_choices(held: dict, hand, blade, slack: float) -> list:
    """An arm in one piece points at the hand and slides in the shoulder to reach it; the blade
    follows as well as it can."""
    slide, miss = arm_slide(held["grip"], rot.length(hand), slack)
    own = rot.inverse(rot.frame(rot.add(held["grip"], (0, -slide, 0)), held["blade"]))
    choices = []
    for off in range(-40, 41, 10):
        turned = rot.chain(rot.turn(hand, off), rot.frame(hand, blade), own)
        choices.append({"cost": (off / 40) ** 2, "upper": turned, "forearm": turned, "bend": 0,
                        "twist": 0, "flex": 0, "side": 0, "miss": miss, "slide": slide})
    return choices


def arm_choice(hinge, fist, wrist, wish, swivel, price) -> dict:
    pole = rot.rotate(rot.turn(wrist, swivel), wish)
    upper, bent, bend, miss = solve_limb(hinge, wrist, pole)
    twist, rest = rot.split_twist(
        rot.multiply(rot.inverse(rot.multiply(upper, bent)), fist), (0, 1, 0))
    side, _, flex = rot.to_vector(rest)
    cost = price + 1.4 * (1 - math.cos(math.radians(swivel))) + 20 * miss + overreach(
        flex / WRIST["flex"], side / WRIST["side"], twist / WRIST["twist"])
    lower = rot.chain(upper, bent, rot.turn((0, 1, 0), twist / 2))
    return {"cost": cost, "upper": upper, "forearm": lower, "bend": bend, "twist": twist,
            "flex": flex, "side": side, "miss": miss}


def links(row: list, after: list, frames: float) -> list:
    """For every pair of neighboring choices: (cost of the turn, twist of upper arm, of forearm).
    Turning costs, twisting around the bones costs more."""
    table = []
    for second in after:
        line = []
        for first in row:
            whole = rot.to_vector(rot.between(first["upper"], second["upper"]))
            rolls = whole[1], rot.to_vector(rot.between(first["forearm"], second["forearm"]))[1]
            cost = 0.3 * (rot.length(whole) / 90) ** 2 + sum(
                0.5 * (roll / 90) ** 2 + max(abs(roll) / frames - 14, 0) / 7 for roll in rolls)
            line.append((cost, *rolls))
        table.append(line)
    return table


def best_rows(rows: list, tables: list, names: list) -> list:
    """The cheapest rows of choices through all keys. Every swing has one roll direction, chosen
    at its wind-up; twisting back inside the swing is close to forbidden."""
    start = [(choice["cost"], [index]) for index, choice in enumerate(rows[0])]
    best = {1: start, -1: start}
    for key, (row, table) in enumerate(zip(rows[1:], tables), 1):
        if names[key - 1] == "windup":  # a new swing may roll the other way
            best = dict.fromkeys(best, [min(pair) for pair in zip(*best.values())])
        strict = names[key] in SWING[1:]
        best = {way: [min((cost + choice["cost"] + turn[0] + (0.25 * sum(
            max(-roll * way - 3, 0) for roll in turn[1:]) if strict else 0), [*path, index])
            for (cost, path), turn in zip(before, line))
            for index, (choice, line) in enumerate(zip(row, table))]
            for way, before in best.items()}
    found = [option for options in best.values() for option in sorted(options)[:4]]
    return [(cost, [row[index] for row, index in zip(rows, path)]) for cost, path in found]


class Arm:
    """The chosen row as curves: the shoulder as a rotation, all else as single angles."""

    def __init__(self, rig: Rig, times: list, row: list, contacts: list):
        self.rig, self.limb = rig, rig.arms.get("Right")
        self.elbow = rig.parts[self.limb.lower].joint if self.limb else DOWN
        self.upper = TurnCurve(times, [choice["upper"] for choice in row], contacts)
        self.angles = [Curve(times, [choice[name] for choice in row], push=contacts)
                       for name in ("bend", "twist", "flex", "side")]
        self.slide = None if self.limb else Curve(times, [choice["slide"] for choice in row],
                                                  push=contacts)

    def pose(self, time) -> dict:
        if not self.limb:
            return {"Right Arm": self.upper.at(time)}
        bend, twist, flex, side = (curve.at(time) for curve in self.angles)
        shared = rot.turn((0, 1, 0), twist / 2)  # half in the forearm, half in the wrist
        return {self.limb.upper: self.upper.at(time),
                self.limb.lower: rot.multiply(rot.turn((1, 0, 0), bend), shared),
                self.limb.end: rot.multiply(shared, rot.from_vector((side, 0.0, flex)))}

    def slides(self, time) -> dict:
        """Where an arm in one piece sits beside its shoulder, {part: shift}."""
        if not self.slide:
            return {}
        return {"Right Arm": rot.rotate(self.upper.at(time), (0, -self.slide.at(time), 0))}

    def faults(self, swings: list) -> float:
        """What the keys cannot show: how much faster a part of the arm rolls than the eye
        forgives, how far it rolls back within a swing, and how deep the forearm gets into the
        chest. The clip is looked at 60 times a second, like in the check."""
        first, last = self.upper.times[0], self.upper.times[-1]
        times = [first + index / 60 for index in range(round((last - first) * 60) + 1)]
        poses, shots = [tuple(self.pose(time).values()) for time in times], []
        for pose in poses:
            turned, shot = rot.IDENTITY, []
            for turn in pose:
                turned = rot.multiply(turned, turn)
                shot.append(turned)
            shots.append(shot)
        faults = sum(self.squeeze(time) for time in times[::2])
        for one, two, three in zip(poses[::2], poses[2::2], poses[4::2]):  # a joint that whips
            faults += sum(3 * max(rot.angle(rot.between(rot.part_way(*ends, 0.5), middle)) - 26, 0)
                          for middle, *ends in zip(two, one, three))
        for part, way in zip(range(len(shots[0])), (rot.unit(self.elbow), DOWN, DOWN)):
            turns = [2 * rot.dot(rot.to_vector(rot.between(before[part], after[part])), way)
                     for before, after in zip(shots, shots[1:])]
            faults += sum(max(abs(roll) - 22, 0) * 5 for time, roll in zip(times, turns)
                          if all(abs(time - contact) > 0.049 for _, contact, _ in swings))
            faults += sum(5 * max(roll_back([roll for time, roll in zip(times, turns)
                                             if start <= time <= end]) / 2 - 7, 0)
                          for start, _, end in swings)
        return faults

    def squeeze(self, time) -> float:
        """Price for a forearm that lies in the chest at a moment between the keys."""
        if not self.limb:
            return 0.0
        placed, chest = place_parts(self.rig, self.pose(time)), self.rig.parts[self.rig.chest]
        deepest = max(depth_in_box(placed, chest, point) + radius
                      for point, radius in arm_points(self.rig, placed, self.limb))
        return 40 * max(deepest - 0.22, 0) + 300 * max(deepest - 0.26, 0)  # the check allows 0.28


def whole_body(rig: Rig, body: Body, arm: Arm, time) -> tuple:
    """(turns, root shift, slides) of body and weapon arm together, as `place_parts` takes them."""
    pose, shift, slides = body.whole(time)
    return {**pose, **arm.pose(time)}, shift, {**slides, **arm.slides(time)}


def in_chest(rig: Rig, body: Body, key: dict) -> tuple:
    """Grip and blade of a key from the shoulder, in the axes of the chest at that moment."""
    pose, shift = body.pose(key["at"])
    chest, _ = place_parts(rig, pose, shift)[rig.chest]
    back = rot.inverse(chest)
    return (rot.rotate(back, axes(key["hand"])), rot.rotate(back, rot.unit(axes(key["blade"]))),
            back)


def swings_of(keys: list) -> list:
    """[(wind-up, contact, follow-through)] in seconds, for every swing of the keys."""
    swings, times = [], {}
    for key in keys:
        times[key["name"]] = key["at"]
        if key["name"] == "follow":
            swings.append(tuple(times.pop(name, None) for name in SWING))
    if not swings or None in sum(swings, ()):
        raise ValueError('every swing needs keys named "windup", "contact" and "follow"')
    return swings


def solve_strike(rig: Rig, keys: list, held: dict, rounds=5) -> tuple:
    """(body, arm, report) for complete keys, with one swing or a whole combo in them."""
    if missing := [field for field in ("hand", "blade") if field not in keys[0]]:
        raise ValueError(f"the first key of a swing needs {' and '.join(missing)}; "
                         "the keys after it may leave them out")
    body, swings = Body(rig, keys), swings_of(keys)
    times, names = body.times, [key["name"] for key in keys]
    contacts = [index for index, name in enumerate(names) if name == "contact"]
    frames = [(after - before) / FRAME for before, after in zip(times, times[1:])]
    places = [in_chest(rig, body, key) for key in keys]
    rows = [arm_choices(rig, held, hand, free_fists(blade, name != "contact"))
            for (hand, blade, _), name in zip(places, names)]
    tables = [links(*pair, count) for pair, count in zip(zip(rows, rows[1:]), frames)]
    tried = []

    def judged(row, cost):
        """What the row really costs, measured on the curves between its keys."""
        arm = Arm(rig, times, row, contacts)
        hits = [edge_error(rig, body, arm, held, keys[index]) for index in contacts]
        cost += sum(error / 10 + max(error - 25, 0) for _, error in hits)
        cost += arm.faults(swings)
        cost += sum(40 * max(0.8 - pace_at_contact(rig, body, arm, held, swing), 0)
                    for swing in swings)
        tried.append((cost, len(tried), arm, row, hits))
        return tried[-1]

    for number in range(rounds):
        solved = [judged(row, cost) for cost, row in best_rows(rows, tables, names)]
        if number >= max(rounds - 2, 1):
            solved.append(refined(min(solved), rows, tables, names, judged))
        cuts = [(index, path) for index, (path, _) in zip(contacts, min(solved)[-1])
                if not keys[index]["thrust"]]
        for index, path in cuts:
            hand, blade, back = places[index]
            way = rot.rotate(back, path)
            rows[index] = arm_choices(rig, held, hand, [
                (blade, rot.rotate(rot.turn(blade, off), way), 0) for off in range(-20, 21, 10)])
        tables = [links(*pair, count) if {index, index + 1} & set(contacts) else table
                  for index, (table, pair, count)
                  in enumerate(zip(tables, zip(rows, rows[1:]), frames))]
    total, _, arm, row, hits = min(tried)
    return body, arm, {"cost": total, "edge_error": max(error for _, error in hits),
                       "strained": strained(names, row)}


def refined(best: tuple, rows: list, tables: list, names: list, judged) -> tuple:
    """Goes on from the best row: swaps one arm pose of the swing at a time for a neighbor that
    links well, as long as the measured curves get better."""
    for index in 2 * [place for place, name in enumerate(names) if name in (*SWING, "link")]:
        spots = [rows[place].index(choice) for place, choice in enumerate(best[3])]

        def price(pick):
            path = [*spots[:index], pick, *spots[index + 1:]]
            return (sum(rows[place][spot]["cost"] for place, spot in enumerate(path))
                    + sum(table[two][one][0] for table, one, two in zip(tables, path, path[1:])))

        for pick in sorted(range(len(rows[index])), key=price)[:TRIES]:
            row = [*best[3][:index], rows[index][pick], *best[3][index + 1:]]
            best = min(best, judged(row, price(pick)))
    return best


def nudge(keys: list, held: dict, rig: Rig = R15, tries=40, seed=1) -> list:
    """Moves hands and blades of the named keys a little, as long as that makes the swing easier
    for the arm. For a swing that a check refuses and a pose that looks right as it is; look at
    the result, because the easy pose may be the weaker one."""
    chance, whole = random.Random(seed), filled(keys)
    best = solve_strike(rig, filled(keys), held, rounds=3)[2]["cost"]
    for _ in range(tries):
        moved = [dict(key) for key in keys]
        index = chance.choice([index for index, key in enumerate(moved)
                               if key.get("name") in (*SWING, "link")])
        field, spread = chance.choice((("hand", 0.12), ("blade", 0.2)))
        values = moved[index].get(field, whole[index][field])  # a key may leave a field out
        moved[index][field] = tuple(round(part + chance.gauss(0, spread), 2) for part in values)
        cost = solve_strike(rig, filled(moved), held, rounds=3)[2]["cost"]
        if cost < best:
            best, keys = cost, moved
    return keys


def strained(names: list, row: list) -> list:
    """Keys that ask for more than an arm can do, in words the author can act on."""
    notes = [f"{name or 'key'}: grip {choice['miss']:.2f} out of reach"
             for name, choice in zip(names, row) if choice["miss"] > 0.02]
    return notes + [f"{name or 'key'}: wrist {part} {choice[part]:.0f} of {limit} degrees"
                    for name, choice in zip(names, row) for part, limit in WRIST.items()
                    if abs(choice[part]) > limit + 1]


def free_fists(blade, slack: bool) -> list:
    """Every roll of the edge, and where the blade need not point exactly, 20 degrees around."""
    side = rot.unit(rot.across((0, 0, 1) if abs(blade[2]) < 0.9 else (0, 1, 0), blade))
    tilts = [(blade, 0)]
    if slack:
        tilts += [(rot.rotate(rot.turn(axis, degrees), blade), 0.3) for degrees in (-20, 20)
                  for axis in (side, rot.cross(blade, side))]
    return [(way, rot.rotate(rot.turn(way, degrees), rot.across(side, way)), price)
            for way, price in tilts for degrees in range(0, 360, 20)]


def pace_at_contact(rig: Rig, body: Body, arm: Arm, held: dict, swing: tuple) -> float:
    """How fast the tip is at contact, as a share of its top speed in the swing."""
    start, contact, end = swing
    tip = rot.add(held["grip"], rot.scale(held["blade"], held["length"]))
    times = [start + index / 60 for index in range(round((end - start) * 60) + 1)]
    spots = []
    for time in times:
        placed = place_parts(rig, *whole_body(rig, body, arm, time))
        spots.append(on_part(placed, held["part"], tip))
    ways = [rot.length(rot.sub(after, before)) for before, after in zip(spots, spots[1:])]
    return max(way for time, way in zip(times, ways) if abs(time - contact) < 0.018) / max(ways)


def edge_error(rig: Rig, body: Body, arm: Arm, held: dict, key: dict) -> tuple:
    """(way of the blade at contact, angle between that way and what should lead: the edge in a
    cut, the point in a thrust)"""
    def spots(moment):
        placed = place_parts(rig, *whole_body(rig, body, arm, moment))
        return [on_part(placed, held["part"], rot.add(held["grip"], rot.scale(
            held["blade"], held["length"] * share))) for share in (0, 0.7)], placed

    (before, _), (after, _), (now, placed) = (spots(key["at"] + off) for off in (-0.01, 0.01, 0))
    blade, path = rot.unit(rot.sub(now[1], now[0])), rot.sub(after[1], before[1])
    if key["thrust"]:
        return path, rot.angle_between(path, blade)
    way = rot.unit(rot.across(path, blade))
    return way, rot.angle_between(way, rot.rotate(placed[held["part"]][0], held["edge"]))


# Clips


def bake(pose_at, end: float, start=0.0, fps=30) -> list:
    """A key on every frame. Evenly spaced keys are the case that Roblox blends cleanly."""
    keys = []
    for index in range(round((end - start) * fps) + 1):
        pose, shift, slides = pose_at(start + index / fps)
        keys.append({"time": index / fps, "joints": pose, "root": shift,
                     **({"shifts": slides} if slides else {})})
    return keys


def plants_of(body: Body) -> dict:
    return {side: foot.planted(body.times[-1]) for side, foot in body.feet.items()}


def strike_clips(names: list, keys: list, held: dict | None = None, rig: Rig = R15,
                 hit=(-1, 3), free=0.7) -> list:
    """Finished clips, one per name. All keys are solved as one motion and then cut at the keys
    named "link", so every clip starts exactly where the one before it ends. Without `held` the
    solver also looks for the best turn of the handle in the fist, the same one for all clips.
    `hit` opens and closes the hit window, in frames around each contact. `free` is the share of
    the way back after which the player has control again; None for a blow nobody may leave."""
    if free is not None and not 0 <= free <= 1:
        raise ValueError(f"free is a share of the way back from 0 to 1, not {free}")
    keys = filled(keys)
    grips = [held] if held else [weapon(roll=roll) for roll in range(-45, 61, 15)]
    if len(grips) > 1:  # a quick look at all of them, a thorough one at the best three
        quick = {id(grip): solve_strike(rig, keys, grip, rounds=1)[2]["cost"] for grip in grips}
        grips = sorted(grips, key=lambda grip: quick[id(grip)])[:3]
    solved = [(*solve_strike(rig, keys, grip), grip) for grip in grips]
    body, arm, report, held = min(solved, key=lambda result: result[2]["cost"])
    links_at = [key["at"] for key in keys if key["name"] == "link"]
    cuts = [keys[0]["at"], *links_at, keys[-1]["at"]]
    swings = swings_of(keys)
    if not len(names) == len(swings) == len(cuts) - 1:
        raise ValueError(f"{len(names)} names, {len(swings)} swings, {len(cuts) - 1} pieces")

    shots = [whole_body(rig, body, arm, cuts[0] + index * FRAME)
             for index in range(round((cuts[-1] - cuts[0]) / FRAME) + 1)]
    if "second" in held:
        shots, gaps = left_hand(rig, shots, held)
        report["strained"] += [f"{key['name'] or 'key'}: left hand {gap:.2f} short of the second "
                               "grip" for key in keys
                               if (gap := gaps[round((key["at"] - cuts[0]) / FRAME)]) > 0.02]

    def pose_at(time):
        return shots[round((time - cuts[0]) / FRAME)]

    clips = []
    thrusts = [key["thrust"] for key in keys if key["name"] == "contact"]
    for name, start, end, swing, thrust in zip(names, cuts, cuts[1:], swings, thrusts):
        windup, contact, follow = (time - start for time in swing)
        plants = {side: [[max(low, start) - start, min(high, end) - start] for low, high in spans
                         if low < end and high > start] for side, spans in plants_of(body).items()}
        events = [{"time": contact + hit[0] * FRAME, "name": "HitStart"},
                  {"time": contact + hit[1] * FRAME, "name": "HitEnd"}]
        if free is not None:  # on a whole frame, where a key stands that can carry it
            way_back = math.floor((end - start - follow) * free / FRAME + 1e-6) * FRAME
            events.append({"time": max(follow + way_back, events[-1]["time"]),
                           "name": "ControlBack"})
        clips.append({
            "format": FORMAT, "name": name, "rig": rig.name, "loop": False, "priority": "Action",
            "keys": bake(pose_at, end, start), "weapon": held,
            "events": events,
            "plan": {"kind": "strike", "speed": 0, "plants": plants, "windup": windup,
                     "contact": contact, "follow": follow, "thrust": thrust,
                     "chained": len(names) > 1, "linked": start > cuts[0], "solver": report}})
    return clips


def action_clip(name: str, keys: list, rig: Rig = R15, loop=False, priority="Action",
                kind="action") -> dict:
    """An action without a weapon path (hit reaction, idle, jump). `right` steers the other arm
    like `left`; without it the arm mirrors the left one."""
    keys = filled(keys)
    body = Body(rig, keys, loop)
    rights = [key.get("right", key["left"]) for key in keys]
    curves = [Curve(body.times, values, loop) for values in zip(*rights)]

    def pose_at(time):
        pose, shift, slides = body.whole(time)
        right = free_arm(rig, "Right", *(curve.at(time) for curve in curves))
        return {**pose, **right}, shift, slides

    keyframes = bake(pose_at, body.times[-1])
    if loop:
        keyframes[-1] = {**keyframes[0], "time": keyframes[-1]["time"]}
    return {"format": FORMAT, "name": name, "rig": rig.name, "loop": loop, "priority": priority,
            "keys": keyframes, "events": [],
            "plan": {"kind": kind, "speed": 0, "plants": plants_of(body)}}
