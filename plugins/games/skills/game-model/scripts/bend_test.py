"""Bends every joint of a skinned model and measures what its skin does there.

Start:  blender -b --factory-startup --python-exit-code 1 --python bend_test.py --
        <model.blend|.glb|.fbx> [--kind person|avatar|four-legs] [--poses poses.json]
        [--allow Tail1] [--report <folder>] [--replace]
Needs:  Blender 5.0 or newer; preview.py, check_model.py, modelkit.py and verdict.py beside it.
        No render, no network, and no animation in the file: it uses its own poses
Knows joints by their names in the usual rigs (engines, avatar makers, Blender) and
bends the others a little. --poses gives own angles: {"Jaw": [["pitch", 30]], ...}, see
references/creatures.md. Three numbers per pose: longest stretch of an edge, flesh lost around the
joint, and skin that runs through itself. Before that: does each bone move the skin beside it?
Writes: poses.png (the eight poses nearest to a limit), check-result.json and check.log into
        --report (default: checks/bend). Exit code 0: passed. 1: findings. 2: not run.
A passed test does not mean that a run looks good; only an animation shows that.
"""

import argparse
import json
import math
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit
import preview
import verdict

# Limits are judgment, set on the example creature and on a plain person of tubes.
STRETCH = 3.5  # average edges that one edge may grow by
LOSS = 0.6  # of the flesh around a bent joint
CROSSING = 0.04  # of the whole skin, for each joint that is bent

FAR = 0.05  # of the model's diagonal, between a bone and the middle of the skin it moves

# What a joint must bear: toward a side (front, back, out, up, down), or around an axis: pitch
# (nod), yaw (look around), roll (tilt), with a sign.
PERSON = {
    "spine": [("pitch", 30), ("pitch", -20), ("roll", 20), ("yaw", 30)],
    "neck": [("pitch", 30), ("pitch", -30), ("yaw", 40)],
    "head": [("pitch", 25), ("pitch", -25), ("yaw", 40)],
    "clavicle": [("up", 20), ("front", 15)],
    "upperarm": [("front", 90), ("back", 40), ("out", 80), ("down", 60)],
    "lowerarm": [("front", 120)],
    "hand": [("front", 45), ("back", 45)],
    "upperleg": [("front", 90), ("back", 25), ("out", 40)],
    "lowerleg": [("back", 120)],
    "foot": [("pitch", 30), ("pitch", -30)],
}
AVATAR = PERSON | {"upperarm": [("front", 160), ("back", 60), ("out", 90), ("down", 60)]}
FOUR_LEGS = {
    "spine": [("pitch", 15), ("pitch", -15), ("yaw", 15)],
    "neck": [("pitch", 25), ("pitch", -25), ("yaw", 25)],
    "head": [("pitch", 25), ("pitch", -25), ("yaw", 25)],
    "upperarm": [("pitch", 30), ("pitch", -30)],
    "lowerarm": [("pitch", 40), ("pitch", -40)],
    "hand": [("pitch", 30), ("pitch", -30)],
    "upperleg": [("pitch", 30), ("pitch", -30)],
    "lowerleg": [("pitch", 35), ("pitch", -35)],
    "foot": [("pitch", 30), ("pitch", -30)],
    "tail": [("pitch", 35), ("pitch", -35), ("yaw", 35)],
}
OTHER = [("pitch", 15), ("pitch", -15), ("yaw", 15)]  # joints with a name nobody knows
KINDS = {"person": PERSON, "avatar": AVATAR, "four-legs": FOUR_LEGS}
TOGETHER = {  # several joints in one pose, where two legs pull at the same skin
    "person": {"crouch": {"upperleg": ("front", 90), "lowerleg": ("back", 110)}},
    "four-legs": {"leap": {"upperarm": ("pitch", -25), "upperleg": ("pitch", 25)}},
}
TOGETHER["avatar"] = TOGETHER["person"]
JOINTS = {  # the names of the usual rigs, without side, number and prefix
    "spine": "spine chest upperchest torso uppertorso abdomen",
    "neck": "neck", "head": "head", "clavicle": "clavicle shoulder collar",
    "upperarm": "upperarm arm frontupperleg frontthigh",
    "lowerarm": "lowerarm forearm frontlowerleg frontshin",
    "hand": "hand frontpaw frontfoot",
    "upperleg": "upperleg upleg thigh hindupperleg hindthigh",
    "lowerleg": "lowerleg leg shin calf hindlowerleg hindshin",
    "foot": "foot hock hindfoot", "tail": "tail",
}
JOINT_OF = {name: joint for joint, names in JOINTS.items() for name in names.split()}
PREFIXES = {"def", "org", "mixamorig", "j", "bip", "bip01", "b", "bone", "l", "r", "left", "right"}
TOWARD = {"front": Vector((0, -1, 0)), "back": Vector((0, 1, 0)), "up": Vector((0, 0, 1)),
          "down": Vector((0, 0, -1))}
AROUND = {"pitch": "X", "roll": "Y", "yaw": "Z"}


@dataclass
class Skin:
    """All skinned meshes as one list of points, and how each point hangs on the bones."""

    models: list
    rig: object
    points: np.ndarray  # at rest
    faces: np.ndarray  # triangles
    edges: np.ndarray
    same: np.ndarray  # equal numbers for points that lie in one place at rest
    weights: dict  # bone: share of each point

    def moving(self, bones) -> np.ndarray:
        """For each point, how much of it follows these bones and all below them."""
        below = {child.name for name in bones
                 for child in (self.rig.data.bones[name],
                              *self.rig.data.bones[name].children_recursive)}
        return sum((self.weights[name] for name in below if name in self.weights),
                   np.zeros(len(self.points)))


@dataclass
class Result:
    name: str
    bones: list
    stretch: float
    loss: float
    crossing: float
    turns: dict

    @property
    def strain(self) -> float:
        """The number nearest to its limit, as a share of it."""
        return max(self.stretch / STRETCH, self.loss / LOSS,
                   self.crossing / (CROSSING * len(self.bones)))


# Reading the skin


def read_skin() -> Skin:
    meshes = [one for one in bpy.context.scene.objects if one.type == "MESH"]
    bound = {model: check_model.rig_of(check_model.Part(model, None)) for model in meshes}
    rigs = {rig for rig in bound.values() if rig}
    if len(rigs) != 1:
        kit.stop(f"needs one rig that moves a skin, found {len(rigs)}")
    rig = rigs.pop()
    models = [model for model in meshes if bound[model]]
    rest_pose(rig)
    triangles, edges, weights, first = [], [], defaultdict(list), 0
    for model in models:
        mesh = kit.evaluated_mesh(model)
        triangles += [[corner + first for corner in face.vertices] for face in mesh.loop_triangles]
        edges += [[end + first for end in edge.vertices] for edge in mesh.edges]
        names = [group.name for group in model.vertex_groups]
        for vertex in mesh.vertices:
            add_weights(weights, first + vertex.index, [
                (names[one.group], one.weight) for one in vertex.groups
                if names[one.group] in rig.data.bones])
        first += len(mesh.vertices)
    points = posed_points(models)
    size = np.linalg.norm(np.ptp(points, axis=0))
    _, same = np.unique((points / size * 1e5).round().astype(int), axis=0, return_inverse=True)
    spread = {}
    for bone, entries in weights.items():
        spread[bone] = np.zeros(first)
        for number, share in entries:
            spread[bone][number] = share
    return Skin(models, rig, points, np.array(triangles), np.array(edges), same.ravel(), spread)


def add_weights(weights: dict, number: int, groups: list):
    total = sum(weight for _, weight in groups)
    for bone, weight in groups:
        if total and weight:
            weights[bone].append((number, weight / total))


def rest_pose(rig):
    """In memory only: no clip, no driver and no constraint may move the rig along."""
    rig.animation_data_clear()
    rig.data.pose_position = "POSE"
    for bone in rig.pose.bones:
        for constraint in bone.constraints:
            constraint.mute = True
        bone.rotation_mode = "QUATERNION"
        bone.location, bone.scale, bone.rotation_quaternion = (0, 0, 0), (1, 1, 1), (1, 0, 0, 0)
    bpy.context.view_layer.update()


def posed_points(models) -> np.ndarray:
    places = []
    for model in models:
        mesh, world = kit.evaluated_mesh(model), np.array(model.matrix_world)
        flat = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", flat)
        places.append(flat.reshape(-1, 3) @ world[:3, :3].T + world[:3, 3])
        bpy.data.meshes.remove(mesh)
    return np.concatenate(places)


# Which poses


def joint_of(bone: str) -> str | None:
    """LeftForeArm, lowerarm_l, DEF-forearm.L.001 and J_Bip_L_LowerArm are all a lower arm."""
    words = [word.lower() for word in re.split(r"[^A-Za-z]+", bone) if word]
    while len(words) > 1 and words[0] in PREFIXES:
        words.pop(0)
    while len(words) > 1 and words[-1] in PREFIXES:
        words.pop()
    return JOINT_OF.get(re.sub(r"^(left|right)(?=.)", "", "".join(words)))


def side_of(rig, bone: str) -> float:
    """Left is +X in Blender for a model that looks along -Y."""
    return math.copysign(1.0, (rig.matrix_world @ rig.data.bones[bone].head_local).x)


def find_kind(rig) -> str:
    heights = [(rig.matrix_world @ bone.head_local).z for bone in rig.data.bones]
    hands = [(rig.matrix_world @ bone.head_local).z for bone in rig.data.bones
             if joint_of(bone.name) == "hand"]
    if hands and min(hands) < min(heights) + 0.3 * (max(heights) - min(heights)):
        return "four-legs"
    return "avatar" if {"UpperTorso", "LowerTorso"} <= set(rig.data.bones.keys()) else "person"


def plan_poses(skin: Skin, kind: str, own: dict) -> tuple[dict, list]:
    """Each pose as {bone: turn}, and the joints that are bent only because nobody knows them."""
    bones = [bone.name for bone in skin.rig.data.bones
             if bone.parent and skin.moving([bone.name]).any()]
    missing = set(own) - set(bones)
    if missing:
        kit.stop(f"no joint with skin is called {', '.join(sorted(missing))}")
    poses, unknown = {}, []
    for bone in bones:
        known = KINDS[kind].get(joint_of(bone))
        if not known and bone not in own:
            unknown.append(bone)
        turns = [(f"{bone} {way} {degrees:+g}", turn_of(skin.rig, bone, way, degrees))
                 for way, degrees in own.get(bone) or known or OTHER]
        poses |= {name: {bone: turn} for name, turn in turns if turn}
    for name, joints in TOGETHER[kind].items():
        together = {bone: turn_of(skin.rig, bone, *joints[joint_of(bone)]) for bone in bones
                    if joint_of(bone) in joints}
        if len(together) > 1:
            poses[name] = {bone: turn for bone, turn in together.items() if turn}
    return poses, unknown


def turn_of(rig, bone: str, way: str, degrees: float) -> Matrix | None:
    """The turn in the axes of the scene. None when the bone points that way already: an arm that
    hangs down cannot swing down."""
    if way in AROUND:
        return kit.turn(AROUND[way], degrees).to_3x3()
    rest = rig.data.bones[bone]
    along = (rig.matrix_world.to_3x3() @ (rest.tail_local - rest.head_local)).normalized()
    goal = Vector((side_of(rig, bone), 0, 0)) if way == "out" else TOWARD[way]
    axis = along.cross(goal)
    if axis.length < 0.3:
        return None
    if way == "down":  # an arm stops beside the body
        degrees = min(degrees, math.degrees(along.angle(goal)) - 15)
    return Matrix.Rotation(math.radians(degrees), 3, axis)


def bend(rig, turns: dict):
    for bone, turn in turns.items():
        own = (rig.matrix_world @ rig.data.bones[bone].matrix_local).to_3x3().normalized()
        rig.pose.bones[bone].rotation_quaternion = (own.inverted() @ turn @ own).to_quaternion()
    bpy.context.view_layer.update()


def unbend(rig):
    for bone in rig.pose.bones:
        bone.rotation_quaternion = (1, 0, 0, 0)
    bpy.context.view_layer.update()


# What the skin does


def measure(skin: Skin, name: str, turns: dict, crossed_at_rest: set) -> Result:
    bend(skin.rig, turns)
    now = posed_points(skin.models)
    unbend(skin.rig)
    return Result(name, list(turns), stretch(skin, now), flesh_lost(skin, now, list(turns)),
                  crossing(skin, now, crossed_at_rest), turns)


def stretch(skin: Skin, now: np.ndarray) -> float:
    before, after = (np.linalg.norm(points[skin.edges[:, 0]] - points[skin.edges[:, 1]], axis=1)
                     for points in (skin.points, now))
    return float((after - before).max() / before.mean())


def flesh_lost(skin: Skin, now: np.ndarray, bones: list) -> float:
    """The space between the joint and the skin that bends with it; for several joints the space
    inside the whole skin. Hard weights and wrong ones both make it shrink."""
    if len(bones) > 1:
        before, after = (cone(points, skin.faces, points.mean(axis=0))
                         for points in (skin.points, now))
        return max(0.0, 1 - after / before) if before > 0 else 0.0
    share = skin.moving(bones)[skin.faces]
    bending = skin.faces[(share.min(axis=1) < 0.98) & (share.max(axis=1) > 0.02)]
    joint = np.array(skin.rig.matrix_world @ skin.rig.data.bones[bones[0]].head_local)
    before, after = (cone(points, bending, joint) for points in (skin.points, now))
    smallest = 1e-6 * np.linalg.norm(np.ptp(skin.points, axis=0)) ** 3
    return max(0.0, 1 - after / before) if before > smallest else 0.0


def cone(points: np.ndarray, faces: np.ndarray, tip: np.ndarray) -> float:
    a, b, c = (points[faces[:, corner]] - tip for corner in range(3))
    return float(np.einsum("ij,ij->", a, np.cross(b, c)) / 6)


def crossing(skin: Skin, now: np.ndarray, at_rest: set) -> float:
    """Share of the skin that runs through other skin and did not do so at rest."""
    new = {face for pair in crossing_pairs(skin, now) - at_rest for face in pair}
    a, b, c = (skin.points[skin.faces[:, corner]] for corner in range(3))
    areas = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    return float(areas[list(new)].sum() / areas.sum())


def crossing_pairs(skin: Skin, points: np.ndarray) -> set:
    tree = BVHTree.FromPolygons(points.tolist(), skin.faces.tolist())
    corners = [set(row) for row in skin.same[skin.faces]]
    return {(one, other) for one, other in tree.overlap(tree)
            if one < other and not corners[one] & corners[other]}


def misplaced(skin: Skin) -> list[str]:
    """Bones whose skin lies beside another bone: swapped sides, or a name given twice."""
    world, findings = skin.rig.matrix_world, []
    limit = FAR * np.linalg.norm(np.ptp(skin.points, axis=0))
    ends = {bone.name: (world @ bone.head_local, world @ bone.tail_local)
            for bone in skin.rig.data.bones}
    for bone, weight in skin.weights.items():
        if not weight.any():
            continue
        middle = Vector(weight @ skin.points / weight.sum())
        away = {name: (middle - nearest_on(middle, *both)).length for name, both in ends.items()}
        closest = min(away, key=away.get)
        if away[bone] > limit + 2 * away[closest]:
            findings.append(f"{bone} moves the skin beside {closest}")
    return findings


def nearest_on(point: Vector, head: Vector, tail: Vector) -> Vector:
    along = tail - head
    share = (point - head).dot(along) / max(along.length_squared, 1e-12)
    return head + along * min(1.0, max(0.0, share))


def faults(result: Result) -> list[str]:
    found = []
    if result.stretch > STRETCH:
        found.append(f"an edge grows by {result.stretch:.1f} average edges, limit {STRETCH:g}")
    if result.loss > LOSS:
        found.append(f"{result.loss:.0%} of the flesh there is gone, limit {LOSS:.0%}")
    limit = CROSSING * len(result.bones)
    if result.crossing > limit:
        found.append(f"{result.crossing:.1%} of the skin runs through itself, "
                     f"limit {limit:.0%}")
    return found


def test_all(skin: Skin, poses: dict) -> list[Result]:
    at_rest = crossing_pairs(skin, skin.points)
    return [measure(skin, name, turns, at_rest) for name, turns in poses.items()]


def draw_poses(skin: Skin, results: list[Result]) -> np.ndarray:
    pictures = []
    for result in results:
        bend(skin.rig, result.turns)
        pictures.append(preview.draw(preview.triangles_of(skin.models), "high-front", 320)[0])
        unbend(skin.rig)
    empty = np.full_like(pictures[0], preview.PAPER)
    return preview.sheet(pictures + [empty] * (-len(pictures) % preview.COLUMNS))


def read_own(path: Path | None) -> dict:
    """Own poses; a way nobody knows stops the test, it is not left out."""
    if not path:
        return {}
    own = json.loads(path.read_text(encoding="utf-8-sig"))
    for bone, way, degrees in ((bone, *turn) for bone, turns in own.items() for turn in turns):
        if way not in {*TOWARD, *AROUND, "out"} or not 0 < abs(degrees) <= 180:
            kit.stop(f"{bone}: unknown turn {way} {degrees}")
    return own


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="bend_test.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("--kind", choices=KINDS, help="default: told from the bones")
    parser.add_argument("--poses", type=Path, help="own angles for some joints")
    parser.add_argument("--allow", action="append", default=[], metavar="BONE",
                        help="accept what bending this bone shows")
    parser.add_argument("--report", type=Path, default=Path("checks/bend"))
    parser.add_argument("--replace", action="store_true", help="write over an older poses.png")
    options = parser.parse_args(arguments)
    picture = options.report / "poses.png"
    kit.keep_files([picture], options.replace)
    verdict.clear_result(options.report)
    picture.unlink(missing_ok=True)
    own = read_own(options.poses)
    check_model.open_model(options.model)
    check_model.drop_helpers()
    skin = read_skin()
    kind = options.kind or find_kind(skin.rig)
    poses, unknown = plan_poses(skin, kind, own)
    results = test_all(skin, poses)
    found = verdict.Findings()
    found.check("bones", misplaced(skin))
    for result in results:
        faulty = faults(result)
        if set(result.bones) <= set(options.allow):
            found.notes += [f"allowed: {result.name}: {fault}" for fault in faulty]
            faulty = []
        found.check(result.name, faulty)
    worst = sorted(results, key=lambda result: -result.strain)[:8]
    preview.save(draw_poses(skin, worst), picture)
    found.notes += [f"{one.name}: stretch {one.stretch:.1f}, flesh -{one.loss:.0%}, "
                    f"through itself {one.crossing:.1%}" for one in worst[:3]]
    found.notes.append(f"bent as {kind}; look at {picture}, in rows: "
                       f"{', '.join(one.name for one in worst)}")
    if unknown:
        found.notes.append(f"names not known, bent by 15 degrees only: {', '.join(unknown)}")
    return verdict.report("bend_test", f"{len(results)} poses", found, options.report)


if __name__ == "__main__":
    kit.run(main)
