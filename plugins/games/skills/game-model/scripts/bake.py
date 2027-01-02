"""Bakes a detailed model onto a light one: normal map, shading, roughness, metal and color.

Start:  blender -b --factory-startup --python-exit-code 1 --python bake.py --
        --low <model> --high <model> --out <folder> [--size 1024] [--unwrap]
        [--maps normal,shading,roughness,color] [--samples 16] [--reach 0.05] [--name Crate]
        [--report <folder>] [--replace]
Needs:  Blender 5.0 or newer; check_model.py, modelkit.py and verdict.py beside it. Models as
        .blend, GLB or FBX, both in the same place and size. Runs on the processor with at most
        four threads; time grows with pixels and triangles, so try 256 first
The normal map comes first and alone: when it is wrong, the script stops before the rest. Green
points up, as Roblox, Unity, Godot and glTF want it; turn it around for Unreal when you import it.
--high may be the same file as --low, to turn a material of nodes into pictures. --unwrap makes
new UVs, with hard edges only where islands end. --reach is how far outside the light model the
rays start, in units (default: 2% of its diagonal).
Writes: one PNG for each map and the light model with them as .blend, GLB and FBX into --out;
        check-result.json and check.log into --report (default: checks/bake). Exit code 0: passed.
        1: findings. 2: something could not be done. Whether the maps look good, a person decides.
"""

import argparse
import math
import os
import sys
from dataclasses import dataclass
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit
import verdict

MAPS = ("normal", "shading", "roughness", "metal", "color")  # in the order they are baked
INPUTS = {"roughness": "Roughness", "metal": "Metallic", "color": "Base Color"}
ORDINARY = {"roughness": 0.5, "metal": 0.0, "color": (0.8, 0.8, 0.8, 1.0)}
REACH = 0.02  # share of the diagonal
FURTHEST = 0.15  # share of the diagonal; what lies further out belongs to something else
TRIAL = 256  # pixels of the small pictures that look for a better --reach
PADDING = 128  # the color runs over the edge by the width divided by this
# The next six are judgment.
EMPTY = 0.005  # share of the used pixels that no ray may miss
FILLED = 0.2  # share of the picture that carries surface at least
TWICE = 0.005  # share of the used pixels that two faces may claim
INWARD = 0.02  # share of the normal map that may point into the surface
FLAT = 2 / 255  # a normal map that moves less than this holds nothing
ISLAND_ANGLE = 66  # degrees; the bend at which --unwrap starts a new island


# Reading and preparing both models


def read_both(low: Path, high: Path) -> tuple[list, list]:
    """The light model and the detailed one, side by side in one scene."""
    check_model.open_model(low)
    light = visible_meshes(bpy.context.scene.objects)
    if not high.is_file():
        kit.stop(f"no such file: {high}")
    before = set(bpy.data.objects)
    if high.samefile(low):
        for model in light:
            copy_with_materials(model)
    elif high.suffix.lower() == ".blend":  # opening it would close the other one
        with bpy.data.libraries.load(str(high)) as (there, here):
            here.objects = there.objects
    else:
        check_model.load(high)
    arrived = set(bpy.data.objects) - before
    for model in arrived - set(bpy.context.scene.objects):
        bpy.context.scene.collection.objects.link(model)
    for armature in bpy.data.armatures:
        armature.pose_position = "REST"  # both stand alike, whatever pose was saved
    detailed = visible_meshes(arrived)
    if not light or not detailed:
        kit.stop("one of the two files holds no model")
    return light, detailed


def copy_with_materials(model):
    copy = model.copy()
    copy.data = model.data.copy()
    for number, material in enumerate(model.data.materials):
        copy.data.materials[number] = material.copy() if material else None


def visible_meshes(models) -> list:
    return [one for one in models if one.type == "MESH" and len(one.data.polygons)
            and not check_model.is_helper(one.name)]


def settle(model):
    """Applies what shapes the light mesh and cuts it into the triangles that are exported. The
    bones stay, in their rest pose."""
    bones = [one for one in model.modifiers if one.type == "ARMATURE"]
    for modifier in bones:
        modifier.show_viewport = False
    model.modifiers.new("Triangles", "TRIANGULATE")
    model.data = kit.evaluated_mesh(model)
    for modifier in [one for one in model.modifiers if one not in bones]:
        model.modifiers.remove(modifier)
    for modifier in bones:
        modifier.show_viewport = True
    if model.data.uv_layers:
        model.data.uv_layers.active.active_render = True  # the one that is baked and exported


def unwrap(models: list):
    """New islands for all parts on one picture. Inside an island every edge becomes soft, since
    a hard edge without a seam shows as a line in the baked light."""
    for model in models:
        model.data.materials.clear()  # unwrapping would stretch all to the shape of its picture
        weld(model.data)
        if "custom_normal" in model.data.attributes:
            model.data.attributes.remove(model.data.attributes["custom_normal"])
        while model.data.uv_layers:
            model.data.uv_layers.remove(model.data.uv_layers[0])
        model.data.uv_layers.new(name="UVMap")
        model.data.shade_smooth()
        for mark in ("use_edge_sharp", "use_seam"):
            model.data.edges.foreach_set(mark, [False] * len(model.data.edges))
    select(models)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(ISLAND_ANGLE))
    bpy.ops.object.mode_set(mode="OBJECT")
    for model in models:
        part_islands(model.data)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin_method="FRACTION", margin=1 / PADDING)  # on both sides
    bpy.ops.uv.seams_from_islands(mark_seams=True, mark_sharp=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def weld(mesh):
    """Without it, each face of an exported file would be an island."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    check_model.weld(bm)
    bm.to_mesh(mesh)
    bm.free()


def part_islands(mesh):
    """Two sides of a box may come to lie edge to edge. The packer takes them for one island and
    leaves no gap, so each is drawn in a little first."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    layer, waiting = bm.loops.layers.uv.active, set(bm.faces)
    while waiting:
        places = [corner[layer] for face in grow_island(waiting, layer) for corner in face.loops]
        middle = sum((place.uv for place in places), Vector((0, 0))) / len(places)
        for place in places:
            place.uv = middle.lerp(place.uv, 0.98)
    bm.to_mesh(mesh)
    bm.free()


def grow_island(waiting: set, layer) -> list:
    """Takes one face out of the waiting ones, with all that hang on it over soft edges."""
    island, border = [], [waiting.pop()]
    while border:
        face = border.pop()
        island.append(face)
        beside = {edge.link_loops[0].face if edge.link_loops[1].face is face
                  else edge.link_loops[1].face for edge in face.edges if is_joined(edge, layer)}
        border += beside & waiting
        waiting -= beside
    return island


def is_joined(edge, layer) -> bool:
    """Both faces show the same places of the picture at both ends, and the bend is small."""
    if len(edge.link_loops) != 2 or edge.calc_face_angle(math.pi) > math.radians(ISLAND_ANGLE):
        return False
    one, other = edge.link_loops
    return ((one[layer].uv - other.link_loop_next[layer].uv).length < 1e-6
            and (one.link_loop_next[layer].uv - other[layer].uv).length < 1e-6)


def select(models: list):
    bpy.ops.object.select_all(action="DESELECT")
    for model in models:
        model.select_set(True)
    bpy.context.view_layer.objects.active = models[0]


def one_target(models: list, material):
    """A joined copy of all light parts: they share one picture, so they are baked at once."""
    copies = []
    for model in models:
        copy = bpy.data.objects.new("Target", model.data.copy())
        copy.matrix_world = model.matrix_world
        bpy.context.scene.collection.objects.link(copy)
        copies.append(copy)
    select(copies)
    if len(copies) > 1:
        bpy.ops.object.join()
    wear(copies[0], material)
    return copies[0]


def wear(model, material):
    model.data.materials.clear()
    model.data.materials.append(material)
    model.data.polygons.foreach_set("material_index", [0] * len(model.data.polygons))


def used_pixels(mesh, size: int) -> np.ndarray:
    """How many triangles claim the middle of each pixel."""
    places = np.array([corner.vector[:] for corner in mesh.uv_layers.active.uv]) * size - 0.5
    claims = np.zeros((size, size), dtype=int)
    for triangle in mesh.loop_triangles:
        a, b, c = places[list(triangle.loops)]
        low = np.maximum(np.ceil(np.min((a, b, c), axis=0)), 0).astype(int)
        high = np.minimum(np.floor(np.max((a, b, c), axis=0)), size - 1).astype(int)
        x, y = np.meshgrid(np.arange(low[0], high[0] + 1), np.arange(low[1], high[1] + 1))
        sides = [(end[0] - start[0]) * (y - start[1]) - (end[1] - start[1]) * (x - start[0])
                 for start, end in ((a, b), (b, c), (c, a))]
        edge = 1e-3  # a middle right on the border of two triangles belongs to neither
        claims[y, x] += np.min(sides, axis=0) > edge
        claims[y, x] += np.max(sides, axis=0) < -edge
    return claims


# Baking


def set_up(models: list, target, diagonal: float):
    """Only the detailed model is seen by the rays."""
    scene = bpy.context.scene
    scene.render.engine, scene.cycles.device = "CYCLES", "CPU"
    scene.render.threads_mode, scene.render.threads = "FIXED", min(4, os.cpu_count() or 1)
    scene.world = bpy.data.worlds.new("Around")
    scene.world.light_settings.distance = diagonal / 4  # further away nothing darkens a corner
    for model in scene.objects:
        model.hide_render = model not in models and model is not target
    for model in models:
        give_materials(model)
    bpy.ops.object.select_all(action="DESELECT")
    for model in [*models, target]:
        model.hide_set(False)
        model.select_set(True)
    bpy.context.view_layer.objects.active = target


def give_materials(model):
    """A face without a material would be baked black."""
    if not model.data.materials:
        model.data.materials.append(None)
    for slot in model.material_slots:
        slot.material = slot.material or bpy.data.materials.new("Plain")


def show(models: list, what: str):
    """Lets the detailed model shine in one of its own values, so that no lamp changes it."""
    for material in {slot.material for model in models for slot in model.material_slots}:
        nodes, links = material.node_tree.nodes, material.node_tree.links
        surface = next((one for one in nodes if one.type == "BSDF_PRINCIPLED"), None)
        if not surface:
            kit.stop(f"{material.name}: only materials with a Principled BSDF can be baked")
        shine = surface.inputs["Emission Color"]
        for link in list(shine.links):
            links.remove(link)
        surface.inputs["Emission Strength"].default_value = 1.0
        source = surface.inputs[INPUTS[what]] if what in INPUTS else None
        if source and source.links:
            links.new(source.links[0].from_socket, shine)
        else:
            value = source.default_value if source else 1.0
            shine.default_value = value if what == "color" else (value, value, value, 1.0)


def bake(kind: str, image, target, options, reach: float, samples: int):
    """One picture. Rays start `reach` outside the light model and go as far into it."""
    nodes = target.data.materials[0].node_tree.nodes
    node = nodes.new("ShaderNodeTexImage")
    node.image, nodes.active = image, node
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=reach,
                        max_ray_distance=2 * reach, margin=max(2, image.size[0] // PADDING),
                        margin_type="EXTEND", use_clear=True, normal_space="TANGENT")
    nodes.remove(node)


def new_picture(name: str, options, is_data: bool):
    image = bpy.data.images.new(name, options.size, options.size, is_data=is_data)
    image.filepath_raw, image.file_format = str(options.out / f"{name}.png"), "PNG"
    image["unsaved"] = True  # export writes it together with the model
    return image


def values_of(image) -> np.ndarray:
    values = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(values)
    return values.reshape(image.size[1], image.size[0], -1)[:, :, :3]


# Judging


@dataclass
class Trial:
    """What the rays of one --reach met."""

    reach: float
    empty: float  # share of the used pixels where no ray met the detailed model
    inward: float  # share of the others where the normal points into the surface

    @property
    def passes(self) -> bool:
        return self.empty <= EMPTY and self.inward <= INWARD


def reach_faults(trial: Trial) -> list[str]:
    return [f"{trial.empty:.1%} of the used pixels stay empty: no ray met the detailed model "
            f"within {trial.reach:.3g} units"] if trial.empty > EMPTY else []


def inward_faults(trial: Trial) -> list[str]:
    return [f"{trial.inward:.0%} points into the surface"] if trial.inward > INWARD else []


def flat_faults(colors: np.ndarray, used: np.ndarray, trial: Trial) -> list[str]:
    """What no ray met is flat too, for another reason."""
    if trial.empty > EMPTY or np.abs(colors[used] - (0.5, 0.5, 1.0)).max() > FLAT:
        return []
    return ["it is flat: the detailed model has nothing that the light one lacks"]


def reach_advice(failed: Trial, try_out, largest: float) -> str:
    """Bakes small pictures with other reaches; only one that passed is recommended."""
    steps = (0.5, 2, 0.25, 4, 0.125, 8)
    if failed.inward <= INWARD:  # rays that miss need to start further out, most of the time
        steps = (2, 0.5, 4, 0.25, 8, 0.125)
    trials = [failed]
    for reach in (failed.reach * step for step in steps):
        if reach > largest:
            continue
        trials.append(try_out(reach))
        if trials[-1].passes:
            word = "larger" if reach > failed.reach else "smaller"
            return f"give a {word} --reach: {reach:.3g} passed a trial"
    tried = f"from {min(one.reach for one in trials):.3g} to {max(one.reach for one in trials):.3g}"
    if min(one.empty for one in trials) > EMPTY:
        return (f"no --reach {tried} helps; check that both models lie in one place and have the "
                "same parts")
    if all(one.inward > INWARD for one in trials if one.empty < 0.5):
        return f"no --reach {tried} helps; faces look the wrong way, turn them outward"
    return (f"no single --reach {tried} fits: small ones miss the detail, large ones start inside "
            "another part; move the parts apart or bake them one by one")


def size_of(model) -> float:
    low, high = check_model.bounds(vert.co for vert in model.data.vertices)
    return (high - low).length


def use_faults(mesh, filled: float) -> list[str]:
    """Small islands in one corner need another cure than many slivers all over the picture."""
    if filled >= FILLED:
        return []
    places = np.array([corner.vector[:] for corner in mesh.uv_layers.active.uv]).clip(0, 1)
    around = float(np.prod(np.ptp(places, axis=0)))
    cure = "scale them up" if around < 0.5 else "pack them closer, or make fewer"
    return [f"only {filled:.1%} of the picture carries surface; the islands spread over "
            f"{around:.0%} of it: {cure}"]


def picture_faults(pictures: dict, used: np.ndarray) -> list[str]:
    """A roughness or metal map may be black all over; a color or a shading map may not."""
    return [f"{pictures[name].name} is black" for name in ("color", "shading")
            if name in pictures and values_of(pictures[name])[used].max() < 0.02]


def space_faults(pictures: dict) -> list[str]:
    return [f"{image.name}: gives {name}, but is marked as {image.colorspace_settings.name}"
            for name, image in pictures.items()
            if image.colorspace_settings.is_data == (name == "color")]


# The finished material


def dress(material, pictures: dict):
    """The maps in the places where the exporters look for them."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes["Principled BSDF"]
    material.use_backface_culling = True
    for name, value in ORDINARY.items():
        surface.inputs[INPUTS[name]].default_value = value
    for name, image in pictures.items():
        node = nodes.new("ShaderNodeTexImage")
        node.image, node.label = image, name
        if name in INPUTS:
            links.new(node.outputs["Color"], surface.inputs[INPUTS[name]])
        elif name == "normal":
            bend = nodes.new("ShaderNodeNormalMap")
            links.new(node.outputs["Color"], bend.inputs["Color"])
            links.new(bend.outputs["Normal"], surface.inputs["Normal"])
        else:
            links.new(node.outputs["Color"], shading_slot(nodes))


def shading_slot(nodes):
    """Blender has no place for baked shading; the glTF exporter looks for a group of this name."""
    group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    node = nodes.new("ShaderNodeGroup")
    node.node_tree = group
    return node.inputs["Occlusion"]


def parse(arguments: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="bake.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--low", type=Path, required=True, help="the model for the game")
    parser.add_argument("--high", type=Path, required=True, help="the detailed model")
    parser.add_argument("--out", type=Path, required=True, help="folder for pictures and model")
    parser.add_argument("--name", help="of the new files (default: the light file's, _baked)")
    parser.add_argument("--maps", type=map_names, default=[one for one in MAPS if one != "metal"],
                        help=f"any of {','.join(MAPS)}")
    parser.add_argument("--size", type=int, default=1024, choices=(64, 128, 256, 512, 1024, 2048,
                                                                   4096))
    parser.add_argument("--samples", type=int, default=16, help="rays for each pixel of shading")
    parser.add_argument("--reach", type=float, help="how far outside the rays start, in units")
    parser.add_argument("--unwrap", action="store_true", help="make new UVs")
    parser.add_argument("--report", type=Path, default=Path("checks/bake"))
    parser.add_argument("--replace", action="store_true", help="write over files of that name")
    options = parser.parse_args(arguments)
    if options.samples < 1 or options.reach is not None and not 0 < options.reach < math.inf:
        parser.error("--samples and --reach are above 0")
    options.name = options.name or f"{options.low.stem}_baked"
    return options


def map_names(text: str) -> list[str]:
    names = text.split(",")
    if not set(names) <= set(MAPS):
        raise argparse.ArgumentTypeError(f"give some of {','.join(MAPS)}")
    return [name for name in MAPS if name in names]


def prepare(options) -> tuple[list, list, object, np.ndarray]:
    light, detailed = read_both(options.low, options.high)
    missing = check_model.unreadable_pictures(detailed)
    if missing:
        kit.stop(f"picture missing: {', '.join(missing)}")
    for model in light:
        settle(model)
    if options.unwrap:
        unwrap(light)
    bare = [model.name for model in light if not model.data.uv_layers]
    if bare:
        kit.stop(f"no UVs: {', '.join(bare)}; unwrap them, or give --unwrap")
    target = one_target(light, bpy.data.materials.new(options.name))
    claims = used_pixels(target.data, options.size)
    if not claims.any():
        kit.stop("no UV island lies on the picture")
    return light, detailed, target, claims


def send_rays(detailed: list, target, options, reach: float, size: int) -> Trial:
    """Two quick pictures: where a ray met anything, and which way the surface looks there."""
    image = bpy.data.images.new("Trial", size, size, is_data=True)
    used = used_pixels(target.data, size) > 0
    show(detailed, "hit")
    bake("EMIT", image, target, options, reach, 1)
    met = used & (values_of(image).min(axis=2) > 0.5)
    bake("NORMAL", image, target, options, reach, 1)
    inward = (values_of(image)[met][:, 2] < 0.5).mean() if met.any() else 0.0
    bpy.data.images.remove(image)
    return Trial(reach, 1 - met.sum() / used.sum(), inward)


def bake_all(detailed: list, target, claims: np.ndarray, options, found) -> dict:
    """The finished pictures by name; only the normal map when that one is wrong already."""
    diagonal = size_of(target)
    reach = options.reach or REACH * diagonal
    largest, pictures = max(reach, FURTHEST * diagonal), {}

    def try_out(other: float) -> Trial:
        return send_rays(detailed, target, options, other, min(options.size, TRIAL))

    set_up(detailed, target, diagonal)
    trial = send_rays(detailed, target, options, reach, options.size)
    missed, inward = reach_faults(trial), inward_faults(trial)
    advice = f"; {reach_advice(trial, try_out, largest)}" if missed or inward else ""
    found.check("reach", [fault + advice for fault in missed])
    for name in options.maps:
        if found.failures and name != "normal":
            found.not_run.append(f"{name}: not baked, because what comes before it is wrong")
            continue
        image = new_picture(f"{options.name}_{name.capitalize()}", options, name != "color")
        if name in INPUTS:
            show(detailed, name)
        kind = {"normal": "NORMAL", "shading": "AO"}.get(name, "EMIT")
        bake(kind, image, target, options, reach, options.samples if name == "shading" else 4)
        pictures[name] = image
        if name == "normal":
            found.check("normal", [fault + advice for fault in inward]
                        or flat_faults(values_of(image), claims > 0, trial))
    return pictures


def main(arguments: list[str]) -> int:
    options = parse(arguments)
    kit.SESSION.replace = options.replace
    kit.keep_files([*(options.out / f"{options.name}{ending}" for ending in kit.FILE_ENDINGS),
                    *(options.out / f"{options.name}_{one.capitalize()}.png"
                      for one in options.maps)], options.replace)
    verdict.clear_result(options.report)
    options.out.mkdir(parents=True, exist_ok=True)
    found = verdict.Findings()
    light, detailed, target, claims = prepare(options)
    twice = (claims > 1).sum() / (claims > 0).sum()
    found.check("islands", [f"{twice:.1%} of the used pixels belong to two faces; move mirrored "
                            "halves by one whole unit, or give --unwrap"] if twice > TWICE else [])
    filled = (claims > 0).mean()
    found.check("use", use_faults(target.data, filled))
    pictures = bake_all(detailed, target, claims, options, found)
    found.check("pictures", picture_faults(pictures, claims > 0))
    found.check("color space", space_faults(pictures))
    material = target.data.materials[0]
    dress(material, pictures)
    for model in light:
        wear(model, material)
    rigs = {check_model.rig_of(check_model.Part(model, None)) for model in light} - {None}
    for model in [*detailed, target]:
        bpy.data.objects.remove(model)
    kit.export([*light, *rigs], options.out, options.name)
    found.notes.append(f"look at the pictures in {options.out}, the normal map first")
    return verdict.report("bake", f"{len(pictures)} maps of {options.size} pixels", found,
                          options.report)


if __name__ == "__main__":
    kit.run(main)
