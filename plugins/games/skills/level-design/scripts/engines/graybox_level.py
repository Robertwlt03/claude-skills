"""Builds the gray boxes of a level file in the open Unreal level and reads them back for reach.mjs.

Start:  in the editor's Python console, with this file in the project's Content/Python folder:
        import graybox_level
        graybox_level.build(r"<level.json>")
        graybox_level.read(r"<level.json>", r"<built.json>", "/Game/<path>/BP_Hero.BP_Hero_C")
Needs:  the Python Editor Script Plugin, a level file with "engine": "unreal". Touches only actors
        with its own tag, and none of them once a person has changed one. Writes "<level>.made.json"
        beside the level file, and the built file. It does not save the map. Written from the
        documentation, not yet run in Unreal.
"""

import json
from pathlib import Path

import unreal

__all__ = ["build", "read"]  # both are called by hand in the editor

CUBE = "/Engine/BasicShapes/Cube.Cube"  # 100 cm on each side, pivot in the middle
SAME = 0.1  # cm or degrees


def build(level_path):
    plan = _plan(level_path)
    made_path = Path(level_path).with_suffix(".made.json")
    old = _ours(level_path)
    if old:
        made = json.loads(made_path.read_text("utf-8")) if made_path.exists() else None
        if made is None or not _is_same(made, _measure(old)):
            raise RuntimeError("the graybox was changed by hand: nothing touched, ask its author")
    elif made_path.exists():
        raise RuntimeError(f"built before, but not found: load its World Partition region or the "
                           f"right map, or delete {made_path.name} to start anew")
    mesh = unreal.load_asset(CUBE)
    editor = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    pieces = [(raw["id"], raw) for raw in plan.get("nodes", [])]
    pieces += [(raw.get("id", f"block{i}"), raw) for i, raw in enumerate(plan.get("blocks", []))]
    with unreal.ScopedEditorTransaction("Graybox"):
        for actor in old:
            editor.destroy_actor(actor)
        new = [_add(editor, mesh, level_path, name, raw) for name, raw in pieces]
    made_path.write_text(json.dumps(_measure(new), indent=2), "utf-8")
    unreal.log(f"graybox: built {len(new)} boxes, the map is not saved yet")


def read(level_path, built_path, character_class=None):
    built = _measure(_ours(level_path))
    if character_class:
        built["movement"] = _movement(character_class)
    Path(built_path).write_text(json.dumps(built, indent=2), "utf-8")
    unreal.log(f"graybox: read {len(built['boxes'])} boxes, {len(built['unread'])} not measured")


def _plan(level_path):
    plan = json.loads(Path(level_path).read_text("utf-8-sig"))
    if plan.get("engine") != "unreal":
        raise ValueError(f"{level_path} is not a level file for unreal")
    return plan


def _tag(level_path):
    return f"Graybox:{Path(level_path).stem}"


def _ours(level_path):
    editor = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    tag = _tag(level_path)
    return [a for a in editor.get_all_level_actors() if tag in [str(t) for t in a.tags]]


def _add(editor, mesh, level_path, name, raw):
    (x, y, top), (width, depth, height) = raw["at"], raw["size"]
    place = unreal.Vector(x, y, top - height / 2)
    turn = unreal.Rotator(roll=0, pitch=0, yaw=raw.get("yaw", 0))
    actor = editor.spawn_actor_from_class(unreal.StaticMeshActor, place, turn)
    actor.static_mesh_component.set_static_mesh(mesh)
    actor.set_actor_scale3d(unreal.Vector(width / 100, depth / 100, height / 100))
    actor.set_actor_label(name)
    actor.tags = [unreal.Name(_tag(level_path)), unreal.Name(f"id:{name}")]
    actor.set_folder_path("Graybox")
    return actor


def _measure(actors):
    boxes, unread = [], []
    for actor in actors:
        name = next((str(t)[3:] for t in actor.tags if str(t).startswith("id:")), None)
        part = getattr(actor, "static_mesh_component", None)
        mesh = part.static_mesh if part else None
        if not name or not mesh or mesh.get_path_name() != CUBE:
            unread.append(actor.get_actor_label())
            continue
        place, turn = actor.get_actor_location(), actor.get_actor_rotation()
        scale = actor.get_actor_scale3d()
        size = [abs(scale.x) * 100, abs(scale.y) * 100, abs(scale.z) * 100]
        boxes.append({
            "id": name, "at": [place.x, place.y, place.z + size[2] / 2], "size": size,
            "yaw": turn.yaw, "tilted": max(abs(turn.roll), abs(turn.pitch)) > 0.5,
            # components and attached actors, so that a lamp hung on it by hand is noticed
            "parts": len(actor.get_components_by_class(unreal.ActorComponent))
            + len(actor.get_attached_actors()),
        })
    boxes.sort(key=lambda box: (box["id"], box["at"]))
    return {"engine": "unreal", "boxes": boxes, "unread": sorted(unread)}


def _is_same(made, now):
    if len(made["boxes"]) != len(now["boxes"]) or made["unread"] != now["unread"]:
        return False
    for a, b in zip(made["boxes"], now["boxes"]):
        turn = abs((a["yaw"] - b["yaw"] + 180) % 360 - 180)
        far = [abs(p - q) for key in ("at", "size") for p, q in zip(a[key], b[key])]
        if any(a[key] != b[key] for key in ("id", "tilted", "parts")):
            return False
        if max(far + [turn]) > SAME:
            return False
    return True


def _movement(character_class):
    """The defaults of the Character class. Blueprints and abilities may change them in play."""
    hero = unreal.get_default_object(unreal.load_class(None, character_class))
    move = hero.get_editor_property("character_movement")
    body = hero.get_editor_property("capsule_component")
    world = unreal.get_default_object(unreal.PhysicsSettings)
    gravity = world.get_editor_property("default_gravity_z")
    return {
        "speed": move.get_editor_property("max_walk_speed"),
        "jumpSpeed": move.get_editor_property("jump_z_velocity"),
        "gravity": abs(gravity * move.get_editor_property("gravity_scale")),
        "step": move.get_editor_property("max_step_height"),
        "maxSlope": move.get_editor_property("walkable_floor_angle"),
        "bodyWidth": body.get_editor_property("capsule_radius") * 2,
        "bodyHeight": body.get_editor_property("capsule_half_height") * 2,
        "source": f"defaults of {character_class} and the project's gravity",
    }
