"""Shows clips in Blender, exports them as GLB, and reads recorded motion into the clip format.

Start:  blender -b --factory-startup --python-exit-code 1 --python blender_clip.py -- <options>
        write --clips a.json b.json --out moves.glb [--blend moves.blend] [--force]
        read --file dance.fbx --out dance.json [--name dance] [--motion Run] [--in-place]
             [--map names.json] [--force]
Needs:  Blender 5.0 or newer; the other scripts of this folder beside it
`write` builds a stand-in of boxes for the rig, gives it one action per clip, exports, reads the
GLB again and compares it with the clips. `read` takes FBX, GLB or BVH; a file with several motions
needs --motion. The map is a JSON object from R15 parts to bone names and names only the parts whose
bones are called something else than in most motion libraries. Writes only the given files, over an
existing one only with --force.
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rotation as rot
from clip import duration, load, placed_at, refuse_to_replace, run, save
from retarget import COMMON_NAMES, chosen_motion, retargeted
from rigs import RIGS, place_parts

FPS = 60
# The rig's right, up and back become Blender's -X, Z and Y: the character looks along -Y.
TO_BLENDER = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0)))
TURN = TO_BLENDER.to_quaternion()


def vector(point) -> Vector:
    return TO_BLENDER @ Vector(point)


def quaternion(turned) -> Quaternion:
    return TURN @ Quaternion(turned) @ TURN.inverted()


# Writing


def build_rig(rig):
    """An armature with a bone per part, tails up, so that a bone's axes are easy to follow."""
    armature = bpy.data.objects.new(rig.name, bpy.data.armatures.new(rig.name))
    bpy.context.scene.collection.objects.link(armature)
    bpy.context.view_layer.objects.active = armature
    bpy.ops.object.mode_set(mode="EDIT")
    for part in rig.order():
        bone = armature.data.edit_bones.new(part.name)
        bone.head = vector(place_parts(rig, {})[part.name][1])
        bone.tail = bone.head + Vector((0, 0, 0.3))
        bone.parent = armature.data.edit_bones[part.parent] if part.parent else None
    bpy.ops.object.mode_set(mode="OBJECT")
    for bone in armature.pose.bones:
        bone.rotation_mode = "QUATERNION"
    return armature


def build_body(rig, armature, weapon):
    """All boxes as one mesh, each fixed to its bone."""
    boxes = [(part.name, rot.add(place_parts(rig, {})[part.name][1], part.middle), part.size,
              rot.IDENTITY) for part in rig.order()]
    if weapon:
        joint = place_parts(rig, {})[weapon["part"]][1]
        middle = rot.add(rot.add(joint, weapon["grip"]),
                         rot.scale(weapon["blade"], weapon["length"] / 2))
        boxes.append((weapon["part"], middle, (weapon["length"], 0.35, 0.1),
                      rot.frame(weapon["blade"], weapon["edge"])))
    points, faces, owners = [], [], []
    for name, middle, size, turned in boxes:
        first = len(points)
        for corner in range(8):
            half = tuple(size[i] / 2 * (1 if corner >> i & 1 else -1) for i in range(3))
            points.append(vector(rot.add(middle, rot.rotate(turned, half))))
            owners.append(name)
        faces += [tuple(first + i for i in face) for face in (
            (0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    mesh = bpy.data.meshes.new("Body")
    mesh.from_pydata(points, [], faces)
    body = bpy.data.objects.new("Body", mesh)
    bpy.context.scene.collection.objects.link(body)
    for index, name in enumerate(owners):
        group = body.vertex_groups.get(name) or body.vertex_groups.new(name=name)
        group.add([index], 1.0, "REPLACE")
    body.parent = armature
    body.modifiers.new("Rig", "ARMATURE").object = armature


def add_key(bone, key, frame):
    own = bone.bone.matrix_local.to_quaternion()
    turned = own.inverted() @ quaternion(key["joints"].get(bone.name, rot.IDENTITY)) @ own
    if turned.dot(bone.rotation_quaternion) < 0:
        turned.negate()  # the same turn, on the near side of the last key
    bone.rotation_quaternion = turned
    bone.keyframe_insert("rotation_quaternion", frame=frame)
    if bone.parent is None:
        bone.location = own.inverted() @ vector(key.get("root", (0, 0, 0)))
    elif bone.name in key.get("shifts", {}):
        bone.location = own.inverted() @ vector(key["shifts"][bone.name])
    else:
        return
    bone.keyframe_insert("location", frame=frame)


def add_action(armature, clip):
    """One action per clip, a key wherever the clip has one, straight lines between them."""
    armature.animation_data_create().action = bpy.data.actions.new(clip["name"])
    for key in clip["keys"]:
        # 31.99998 instead of 32 would cost the export its last frame, and a loop its seam
        frame = round((key["time"] - clip["keys"][0]["time"]) * FPS, 2)
        for bone in armature.pose.bones:
            add_key(bone, key, frame)
    action = armature.animation_data.action
    for curve in action.layers[0].strips[0].channelbag(action.slots[0]).fcurves:
        for point in curve.keyframe_points:
            point.interpolation = "LINEAR"


def compare(clips, path):
    """Reads the GLB again and returns the largest difference to the clips, in degrees and studs."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    bpy.ops.import_scene.gltf(filepath=str(path))
    armature = next(thing for thing in bpy.data.objects if thing.type == "ARMATURE")
    gaps = [gap for clip in clips for gap in gaps_of(clip, armature)]
    return max(gap[0] for gap in gaps), max(gap[1] for gap in gaps)


def gaps_of(clip, armature):
    """(degrees, studs) for every part at five moments of the clip."""
    action = min((action for action in bpy.data.actions
                  if action.name.startswith(clip["name"])), key=lambda found: len(found.name))
    armature.animation_data.action = action
    armature.animation_data.action_slot = action.slots[0]
    for share in (0, 0.3, 0.5, 0.8, 1):
        time = round(duration(clip) * share * 30) / 30
        show(time * FPS + action.frame_range[0])
        for name, (turned, spot) in placed_at(clip, clip["keys"][0]["time"] + time).items():
            bone = armature.pose.bones[name]
            now = (armature.matrix_world @ bone.matrix).to_quaternion() @ (
                armature.matrix_world @ bone.bone.matrix_local).to_quaternion().inverted()
            same = min(abs(now.dot(quaternion(turned))), 1)
            yield (math.degrees(2 * math.acos(same)),
                   (armature.matrix_world @ bone.head - vector(spot)).length)


def show(frame: float):
    bpy.context.scene.frame_set(int(frame), subframe=frame % 1)
    bpy.context.view_layer.update()


def check_target(target: Path | None, ending: str, options):
    """The exporter adds a missing ending by itself, and would then replace a file that nobody
    looked at. With an ending each, --out and --blend cannot be one file either."""
    if target is None:
        return
    if target.suffix != ending:
        raise ValueError(f"{target}: this file needs the ending {ending}")
    refuse_to_replace(target, options.clips, options.force)


def write(options) -> int:
    for target, ending in ((options.out, ".glb"), (options.blend, ".blend")):
        check_target(target, ending, options)
    clips = [load(path) for path in options.clips]
    if len({clip["rig"] for clip in clips}) > 1:
        raise ValueError("all clips of one file must be for the same rig")
    if len({clip["name"] for clip in clips}) < len(clips):
        raise ValueError("two clips have the same name; Blender would rename one of them")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    rig = RIGS[clips[0]["rig"]]
    armature = build_rig(rig)
    build_body(rig, armature, next((clip["weapon"] for clip in clips if clip.get("weapon")), None))
    for clip in clips:
        add_action(armature, clip)
    if options.blend:
        for action in bpy.data.actions:
            action.use_fake_user = True
        bpy.ops.wm.save_as_mainfile(filepath=str(options.blend.resolve()))
    bpy.ops.export_scene.gltf(filepath=str(options.out.resolve()), export_format="GLB",
                              export_animation_mode="ACTIONS", export_force_sampling=True)
    degrees, studs = compare(clips, options.out.resolve())
    print(f"{options.out}: {len(clips)} clips, read again: at most {degrees:.2f} degrees and "
          f"{studs:.3f} studs off")
    return 0 if degrees < 1 and studs < 0.02 else 1


# Reading


def moves_bones(action) -> bool:
    return any(curve.data_path.startswith("pose.bones") for layer in action.layers
               for strip in layer.strips for bag in strip.channelbags for curve in bag.fcurves)


def choose_motion(armature, wanted: str | None):
    """Puts one of the file's motions on the skeleton; the only one is already there."""
    motions = {action.name: action for action in bpy.data.actions if moves_bones(action)}
    if not motions:
        raise ValueError("the file holds no motion of bones")
    action = motions[chosen_motion(list(motions), wanted)]
    if armature.animation_data.action != action:
        for track in armature.animation_data.nla_tracks:
            track.mute = True  # the importer parks the other motions there
        armature.animation_data.action = action
        armature.animation_data.action_slot = action.slots[0]


def open_motion(path: Path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kind = path.suffix.lower()
    if kind == ".fbx":
        bpy.ops.import_scene.fbx(filepath=str(path))
    elif kind in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=str(path))
    elif kind == ".bvh":
        bpy.ops.import_anim.bvh(filepath=str(path), update_scene_fps=True)
    else:
        raise ValueError(f"{path.name}: only .fbx, .glb, .gltf and .bvh")
    rigs = [thing for thing in bpy.data.objects
            if thing.type == "ARMATURE" and thing.animation_data and thing.animation_data.action]
    if not rigs:
        raise ValueError(f"{path.name} holds no skeleton with an animation")
    return rigs[0]


def bones_for(armature, names: dict) -> dict:
    """{part: bone}, whatever stands before a colon in the file's names."""
    known = {bone.name.split(":")[-1]: bone for bone in armature.pose.bones}
    missing = {part: name for part, name in names.items() if name.split(":")[-1] not in known}
    if missing:
        raise ValueError(f"bones not found: {missing}; the file has {', '.join(sorted(known))}")
    return {part: known[name.split(":")[-1]] for part, name in names.items()}


def in_rig_axes(matrix) -> tuple:
    turned = TURN.inverted() @ matrix.to_quaternion() @ TURN
    return tuple(turned), tuple(TO_BLENDER.inverted() @ matrix.translation)


def read(options) -> int:
    refuse_to_replace(options.out, filter(None, (options.file, options.map)), options.force)
    own = json.loads(options.map.read_text(encoding="utf-8")) if options.map else {}
    if not isinstance(own, dict) or set(own) - set(COMMON_NAMES):
        raise ValueError(f"{options.map}: a map has parts of the rig on the left, one of "
                         f"{', '.join(COMMON_NAMES)}")
    names = {**COMMON_NAMES, **own}
    armature = open_motion(options.file)
    choose_motion(armature, options.motion)
    bones = bones_for(armature, names)
    world = armature.matrix_world
    rest = {part: in_rig_axes(world @ bone.bone.matrix_local) for part, bone in bones.items()}
    render = bpy.context.scene.render
    fps = render.fps / render.fps_base
    start, end = armature.animation_data.action.frame_range
    frames = []
    for index in range(round((end - start) / fps * 30) + 1):
        show(start + index * fps / 30)
        frames.append({part: in_rig_axes(world @ bone.matrix) for part, bone in bones.items()})
    clip = retargeted(options.name or options.file.stem, rest, frames, 30,
                      in_place=options.in_place)
    save(clip, options.out, options.force)
    print(f"{options.out}: {duration(clip):.2f} s, source turned by "
          f"{clip['plan']['turned']:.0f} degrees to look forward")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands = parser.add_subparsers(dest="command", required=True)
    writing = commands.add_parser("write")
    writing.add_argument("--clips", nargs="+", type=Path, required=True)
    writing.add_argument("--out", type=Path, required=True)
    writing.add_argument("--blend", type=Path)
    reading = commands.add_parser("read")
    reading.add_argument("--file", type=Path, required=True)
    reading.add_argument("--out", type=Path, required=True)
    reading.add_argument("--name")
    reading.add_argument("--motion", help="which motion, when the file holds several")
    reading.add_argument("--map", type=Path)
    reading.add_argument("--in-place", action="store_true")
    for command in (writing, reading):
        command.add_argument("--force", action="store_true", help="replace existing files")
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    return {"write": write, "read": read}[options.command](options)


if __name__ == "__main__":
    run(main)
