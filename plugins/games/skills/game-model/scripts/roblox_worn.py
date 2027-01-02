"""Roblox's limits for avatar bodies, rigid accessories and layered clothes, as extra checks.

Start:  check_model.py <model> --engine roblox --profile roblox-avatar
        check_model.py <model> --engine roblox --profile roblox-rigid --worn hat:normal
        check_model.py <model> --engine roblox --profile roblox-layered
Needs:  Blender 5.0 or newer. Reads the open scene, writes nothing
Read on 2027-01-02 on create.roblox.com/docs/avatar: character-bodies/specifications and
rigid-accessories/specifications (both changed 2026-12-08), layered-accessories/specifications
(2026-10-13). Roblox changes these numbers; when a page is newer, trust the page.
Sizes are in studs, with 1 Blender unit = 1 stud: wide (X), high (Z), deep (Y). Not seen here: an
arm or leg held at a slant is measured as it stands, where Roblox turns it upright first; how much
of its box a part fills; whether the cages wrap well; the rules for what a thing may show.
"""

import bpy
import numpy as np

HELPER = r"_(InnerCage|OuterCage|Att)$"  # wraps and attachment points, seen by nobody
PICTURE_SIDE = 2048

SIDES = ("Left", "Right")
ARM, LEG = ("UpperArm", "LowerArm", "Hand"), ("UpperLeg", "LowerLeg", "Foot")
# Assets of a body: its parts, its triangles, smallest and largest size
ASSETS = {
    "Head": (("Head",), 4000, (0.5, 0.5, 0.5), (3, 3, 3)),
    "Torso": (("UpperTorso", "LowerTorso"), 1750, (0.4, 0.65, 0.4), (4, 4, 4)),
    **{f"{side}Arm": (tuple(side + part for part in ARM), 1248, (0.15, 0.5, 0.15), (2, 4.5, 2))
       for side in SIDES},
    **{f"{side}Leg": (tuple(side + part for part in LEG), 1248, (0.15, 0.5, 0.15), (2, 4.5, 2))
       for side in SIDES},
}
PARTS = tuple(part for parts, *_ in ASSETS.values() for part in parts)
WHOLE = (1, 4, 0.5), (8, 10, 4)
# Attachment: the part it belongs to, and the half of that part's box it must lie in
ATTACHMENTS = {
    "FaceCenter": ("Head", ""), "FaceFront": ("Head", "front"), "Hat": ("Head", "top"),
    "Hair": ("Head", "top"), "Neck": ("UpperTorso", "top"),
    "LeftCollar": ("UpperTorso", "left top"), "RightCollar": ("UpperTorso", "right top"),
    "BodyBack": ("UpperTorso", "back"), "BodyFront": ("UpperTorso", "front"),
    "Root": ("LowerTorso", "origin"), "WaistFront": ("LowerTorso", "front"),
    "WaistBack": ("LowerTorso", "back"), "WaistCenter": ("LowerTorso", ""),
    "LeftShoulder": ("LeftUpperArm", "top"), "RightShoulder": ("RightUpperArm", "top"),
    "LeftGrip": ("LeftHand", ""), "RightGrip": ("RightHand", ""),
    "LeftFoot": ("LeftFoot", ""), "RightFoot": ("RightFoot", ""),
}
# The model looks toward -Y, so its own left hand lies at +X: axis, and which half of it
HALVES = {"top": (2, 1), "front": (1, -1), "back": (1, 1), "left": (0, 1), "right": (0, -1)}
BONES = {"Root": None, "HumanoidRootNode": "Root", "LowerTorso": "HumanoidRootNode",
         "UpperTorso": "LowerTorso", "Head": "UpperTorso"}
for side_name in SIDES:
    for first, limb in (("UpperTorso", ARM), ("LowerTorso", LEG)):
        above = first
        for part_name in limb:
            BONES[side_name + part_name] = above
            above = side_name + part_name
MORE_BONES = {"Spine", "Chest", "HeadBase"} | {
    side + name for side in SIDES for name in (
        "Clavicle", "ToeBase", *(f"Hand{finger}{number}" for number in (1, 2, 3)
                                 for finger in ("Thumb", "Index", "Middle", "Ring", "Pinky")))}
PLACE_ERROR = 0.01  # studs

WORN_TRIANGLES = 4000
CLOTHES = (8, 8, 8)
# Largest size of a rigid accessory around its attachment. A pair is the room above and below it,
# or in front of and behind it; one number is split evenly.
RIGID = {
    "normal": {
        "hat": (1.87, 2.5, 1.87), "hair": (1.87, (1.25, 1.875), (0.9375, 1.25)),
        "face": (1.87, 1.25, 1.25), "eyebrow": (1.5, 0.5, 0.5), "eyelash": (1.5, 0.5, 0.5),
        "neck": (2.95, 3.68, 2.16), "shoulder-neck": (6.90, 3.68, 3.24),
        "shoulder-collar": (2.95, 3.68, 3.24), "shoulder": (2.67, 4.40, 3.09),
        "front": (2.95, 3.68, 3.24), "back": (9.86, 8.59, (1.623, 3.246)),
        "waist": (3.94, (1.842, 2.457), 7.57)},
    "slender": {  # hair: the page gives 2.08 in all, but 1.892 in front; the total is used here
        "hat": (1.78, 2.5, 1.78), "hair": (1.78, (1.25, 1.875), (0.891, 1.189)),
        "face": (1.78, 1.25, 1.18), "eyebrow": (1.5, 0.5, 0.5), "eyelash": (1.5, 0.5, 0.5),
        "neck": (2.59, 3.39, 1.92), "shoulder-neck": (6.05, 3.39, 2.88),
        "shoulder-collar": (2.59, 3.39, 2.88), "shoulder": (2.37, 3.96, 2.75),
        "front": (2.59, 3.39, 2.88), "back": (8.64, 7.91, (1.443, 2.886)),
        "waist": (3.76, (1.414, 1.885), 6.73)},
    "classic": {
        "hat": (3, 4, 3), "hair": (3, (2, 3), (1.5, 2)), "face": (3, 2, 2),
        "eyebrow": (1.5, 0.5, 0.5), "eyelash": (1.5, 0.5, 0.5), "neck": (3, 3, 2),
        "shoulder-neck": (7, 3, 3), "shoulder-collar": (3, 3, 3), "shoulder": (3, 3, 3),
        "front": (3, 3, 3), "back": (10, 7, (1.5, 3)), "waist": (4, (1.5, 2), 7)},
}


# What the scene holds


def triangles(parts) -> int:
    return sum(len(face.verts) - 2 for part in parts for face in part.bm.faces)


def box_of(parts) -> tuple[np.ndarray, np.ndarray]:
    points = np.array([vert.co for part in parts for vert in part.bm.verts])
    return points.min(axis=0), points.max(axis=0)


def body_parts(context) -> dict:
    """The parts of a body by their name without the ending."""
    return {part.name.removesuffix("_Geo"): part for part in context.parts
            if part.name.endswith("_Geo")}


def helpers(ending: str) -> dict:
    """Cages or attachment points by the name in front of the ending."""
    return {one.name.removesuffix(ending): one for one in bpy.context.scene.objects
            if one.name.endswith(ending)}


def as_text(numbers) -> str:
    return " x ".join(f"{number:g}" for number in numbers)


def size_faults(name: str, size, low, high) -> list[str]:
    """Sizes as Roblox writes them: wide, high, deep."""
    if all(one - PLACE_ERROR <= now <= other + PLACE_ERROR
           for one, now, other in zip(low, size, high, strict=True)):
        return []
    return [f"{name}: {as_text(round(float(one), 2) for one in size)} studs wide, high and deep, "
            f"allowed {as_text(low)} to {as_text(high)}"]


# A body


def check_parts(context) -> list[str]:
    here = body_parts(context)
    return [*(f"{name}_Geo: this part is missing" for name in PARTS if name not in here),
            *(f"{part.name}: not one of the 15 names of a body" for part in context.parts
              if part.name.removesuffix("_Geo") not in PARTS or not part.name.endswith("_Geo"))]


def check_budgets(context) -> list[str]:
    here = body_parts(context)
    counts = {asset: triangles([here[name] for name in names if name in here])
              for asset, (names, *_) in ASSETS.items()}
    return [f"{asset}: {count} triangles, Roblox takes {ASSETS[asset][1]}"
            for asset, count in counts.items() if count > ASSETS[asset][1]]


def check_body_sizes(context) -> list[str]:
    here, findings = body_parts(context), []
    for asset, (names, _, low, high) in ASSETS.items():
        parts = [here[name] for name in names if name in here]
        if not parts:
            continue
        start, end = box_of(parts)
        wide, deep, tall = end - start
        if asset.endswith("Arm") and wide > tall:  # held out to the side
            wide, tall = tall, wide
        findings += size_faults(asset, (wide, tall, deep), low, high)
    if here:
        start, end = box_of(here.values())
        findings += size_faults("whole body", (end - start)[[0, 2, 1]], *WHOLE)
    return findings


def check_pivots(context) -> list[str]:
    return [f"{part.name}: its pivot is not at 0, 0, 0" for part in context.parts
            if part.model.matrix_world.translation.length > PLACE_ERROR]


def check_body_cages(_) -> list[str]:
    cages = helpers("_OuterCage")
    return [f"{name}_OuterCage: this cage is missing" for name in PARTS
            if name not in cages or cages[name].type != "MESH"]


def check_attachments(context) -> list[str]:
    here, points, findings = body_parts(context), helpers("_Att"), []
    for name, (owner, where) in ATTACHMENTS.items():
        if name not in points:
            findings.append(f"{name}_Att: this attachment is missing")
        elif owner in here and not lies_in(place_of(points[name]), box_of([here[owner]]), where):
            findings.append(f"{name}_Att: must lie {wanted_place(owner, where)}")
    return findings


def wanted_place(owner: str, where: str) -> str:
    if where == "origin":
        return "at 0, 0, 0"
    return f"in the {where} half of {owner}_Geo" if where else f"inside the box of {owner}_Geo"


def place_of(model) -> np.ndarray:
    """An empty stands at its origin; a small mesh at the middle of its corners."""
    if model.type != "MESH":
        return np.array(model.matrix_world.translation)
    return np.mean([model.matrix_world @ vert.co for vert in model.data.vertices], axis=0)


def lies_in(place: np.ndarray, box: tuple, where: str) -> bool:
    if where == "origin":
        return bool(np.linalg.norm(place) <= PLACE_ERROR)
    low, high = box
    if (place < low - PLACE_ERROR).any() or (place > high + PLACE_ERROR).any():
        return False
    middle = (low + high) / 2
    return all((place[axis] - middle[axis]) * side >= -PLACE_ERROR
               for axis, side in (HALVES[half] for half in where.split()))


def check_bones(context) -> list[str]:
    if len(context.rigs) != 1:
        return [f"whole model: {len(context.rigs)} rigs, a body has one"]
    rig = context.rigs[0]
    bones, findings = rig.data.bones, []
    for name, above in BONES.items():
        if name not in bones:
            findings.append(f"{name}: this bone is missing")
        elif (now := required_parent(bones[name])) != above:
            findings.append(f"{name}: hangs on {now}, must hang on {above}")
    findings += [f"{bone.name}: no bone of Roblox's rig" for bone in bones
                 if bone.name not in BONES and bone.name not in MORE_BONES]
    findings += [f"{name}: this bone must start at 0, 0, 0" for name in ("Root", "LowerTorso")
                 if name in bones and (rig.matrix_world @ bones[name].head_local).length
                 > PLACE_ERROR]
    return findings


def required_parent(bone) -> str | None:
    """The next of the 17 bones above; a spine or a collarbone may lie between."""
    return next((one.name for one in bone.parent_recursive if one.name in BONES), None)


def check_opaque(context) -> list[str]:
    """Body parts may not be see-through."""
    materials = {slot.material for part in context.parts for slot in part.model.material_slots}
    clear = []
    for material in materials - {None}:
        alphas = [node.inputs["Alpha"] for node in material.node_tree.nodes
                  if node.type == "BSDF_PRINCIPLED"]
        clear += [material.name for alpha in alphas if alpha.links or alpha.default_value < 1]
    return [f"{name}: see-through, a body must be opaque" for name in sorted(clear)]


# Things that are worn


def check_single(context) -> list[str]:
    count, total = len(context.parts), triangles(context.parts)
    return [*([f"whole model: {count} meshes, an accessory is one"] if count > 1 else []),
            *([f"whole model: {total} triangles, Roblox takes {WORN_TRIANGLES}"]
              if total > WORN_TRIANGLES else [])]


def check_rigid_size(context) -> list[str]:
    """Every side counts from the attachment, so a hat that sits off its point can be too wide."""
    points = helpers("_Att")
    if not points:
        return ["whole model: no attachment; add an empty whose name ends in _Att"]
    kind, body = context.options.worn
    name, point = min(points.items())
    (left, front, low), (right, back, high) = (end - place_of(point)
                                               for end in box_of(context.parts))
    wide, tall, deep = ((limit if isinstance(limit, tuple) else (limit / 2, limit / 2))
                        for limit in RIGID[body][kind])
    reaches = (("left", -left, wide[0]), ("right", right, wide[1]), ("up", high, tall[0]),
               ("down", -low, tall[1]), ("to the front", -front, deep[0]),
               ("to the back", back, deep[1]))
    return [f"whole model: reaches {now:.2f} studs {way} from {name}_Att, allowed {limit:g}"
            for way, now, limit in reaches if now > limit + PLACE_ERROR]


def check_layered_size(context) -> list[str]:
    start, end = box_of(context.parts)
    return size_faults("whole model", (end - start)[[0, 2, 1]], (0, 0, 0), CLOTHES)


def check_both_cages(context) -> list[str]:
    """Roblox matches the cages by their UVs, so no point and no UV may be lost in either."""
    cages = helpers("_InnerCage"), helpers("_OuterCage")
    findings = []
    for name in (part.name for part in context.parts):
        pair = [cage if cage and cage.type == "MESH" else None
                for cage in (named.get(name) for named in cages)]
        findings += [f"{name}{ending}: this cage is missing" for cage, ending
                     in zip(pair, ("_InnerCage", "_OuterCage"), strict=True) if not cage]
        if all(pair) and uvs_of(pair[0]) != uvs_of(pair[1]):
            findings.append(f"{name}: the two cages differ in points or UVs; start again from "
                            "Roblox's template")
    return findings


def uvs_of(cage) -> list:
    layer = cage.data.uv_layers.active
    return sorted({tuple(round(value, 4) for value in corner.vector) for corner in layer.uv}
                  ) if layer else []


def check_skinned(context) -> list[str]:
    return [] if context.rigs else ["whole model: no bones; clothes follow Roblox's rig"]


def check_picture_sides(context) -> list[str]:
    images = {node.image for part in context.parts for slot in part.model.material_slots
              if slot.material for node in slot.material.node_tree.nodes
              if node.type == "TEX_IMAGE" and node.image}
    return [f"{image.name}: {as_text(image.size)} pixels, worn things take {PICTURE_SIDE}"
            for image in images if max(image.size) > PICTURE_SIDE]


PROFILES = {
    "roblox-avatar": {
        "body-parts": check_parts, "body-triangles": check_budgets, "body-size": check_body_sizes,
        "body-pivots": check_pivots, "body-cages": check_body_cages,
        "body-attachments": check_attachments, "body-bones": check_bones,
        "body-opaque": check_opaque, "worn-pictures": check_picture_sides},
    "roblox-rigid": {
        "worn-mesh": check_single, "worn-size": check_rigid_size,
        "worn-pictures": check_picture_sides},
    "roblox-layered": {
        "worn-mesh": check_single, "worn-size": check_layered_size, "worn-cages": check_both_cages,
        "worn-bones": check_skinned, "worn-pictures": check_picture_sides},
}


def worn(text: str) -> tuple[str, str]:
    """hat:slender as ("hat", "slender"); without a body the normal one."""
    kind, _, body = text.partition(":")
    body = body or "normal"
    if body not in RIGID or kind not in RIGID[body]:
        raise ValueError(text)
    return kind, body
