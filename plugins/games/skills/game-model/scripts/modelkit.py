"""Small building blocks for game models, for scripts that run inside Blender.

Start:  imported by a build script: blender -b --factory-startup --python-exit-code 1
        --python build_longsword.py -- --out <folder> [--replace]
Needs:  Blender 5.0 or newer (tested with 5.3.1), nothing else
Shapes are drawn into a bmesh (`bm`) in final size, 1 Blender unit = 1 unit of the engine. Every
shape is a closed shell. Its faces get a palette index, and `finish` turns the bmesh into one
object with one material, one UV set and one small palette picture. Up is +Z, front is -Y.

Parts adapted from the script `build_wolf_v3.py` (ring, loft, fuse, facet, palette picture and its
UVs) and from the notes `Curve-Based Modelling in Blender for Roblox` and
`Clean Stylised Shading - Weighted and Custom Normals` of the `fwjelaa` vault, © 2026 `fwjelaa` (FWJ
STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: split into
functions with parameters, normals and color borders kept right, half and mirror added, checks for
existing files. Not reviewed or endorsed by `fwjelaa`.
"""

import argparse
import math
import sys
import tempfile
import traceback
from itertools import pairwise
from pathlib import Path
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

COLOR = "palette"  # the face layer that holds the palette index
SWATCH = 16  # pixels per palette color; under 8, neighbors bleed in from a distance
FULL_TURN = 2 * math.pi
FILE_ENDINGS = (".blend", ".glb", ".fbx")
HULL_NAMES = {"unreal": "UCX_{name}_{number:02}", "godot": "{name}{number:02}-convcolonly"}
SESSION = SimpleNamespace(replace=False)  # set by --replace


# Scene and command line


def stop(reason: str):
    """Ends the script with exit code 2: it could not do its work."""
    print(f"Stopped: {reason}")
    sys.exit(2)


def run(main):
    """Starts a script that ends with 0 (passed) or 1 (findings). A crash ends with 2, whatever
    Blender was told, so that a broken file never looks like a finding or like a pass."""
    own = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    try:
        code = main(own or ["--help"])
    except Exception:  # an importer may raise anything
        traceback.print_exc()
        code = 2
    sys.exit(code)


def keep_files(paths, replace: bool):
    """Stops when a file is there already. Only --replace lets a script write over it."""
    there = [str(path) for path in paths if path.exists()]
    if there and not replace:
        stop(f"{', '.join(there)} exists already. Choose another place, or give --replace")


def start(description: str, name: str, oldest=(5, 0, 0)) -> Path:
    """An empty scene and the folder given with --out. Stops when files of this name exist."""
    if bpy.app.version < oldest:
        stop(f"Blender {bpy.app.version_string} is too old, this script needs 5.0")
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--out", type=Path, required=True, help="folder for the exported files")
    parser.add_argument("--replace", action="store_true", help="write over files of that name")
    own = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    options = parser.parse_args(own)
    folder = options.out.resolve()  # a saved file keeps the picture's full path
    SESSION.replace = options.replace
    keep_files([folder / f"{name}{ending}" for ending in (*FILE_ENDINGS, "Palette.png")],
               options.replace)
    folder.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)  # only ever in a fresh background Blender
    return folder


def new_bmesh() -> bmesh.types.BMesh:
    bm = bmesh.new()
    bm.faces.layers.int.new(COLOR)
    return bm


def paint(bm, faces, color: int):
    layer = bm.faces.layers.int[COLOR]
    for face in faces:
        face[layer] = color


# Paths


def smooth_path(points, steps=6) -> list[Vector]:
    """A curve through every point that makes no loops where points sit close together."""
    points = [Vector(point) for point in points]
    ends = [2 * points[0] - points[1], *points, 2 * points[-1] - points[-2]]
    path = []
    for first in range(len(points) - 1):
        path += [curve_point(ends[first:first + 4], step / steps) for step in range(steps)]
    return [*path, points[-1]]


def curve_point(four, share: float) -> Vector:
    """The point between the two middle ones of four, by the pyramid of Barry and Goldman."""
    times = [0.0]
    for before, after in pairwise(four):
        times.append(times[-1] + math.sqrt((after - before).length))
    time = times[1] + (times[2] - times[1]) * share
    level = list(four)
    for width in (1, 2, 3):
        level = [
            level[i].lerp(level[i + 1], (time - times[low]) / (times[high] - times[low]))
            for i, (low, high) in enumerate(pyramid_times(width))
        ]
    return level[0]


def pyramid_times(width: int) -> list[tuple[int, int]]:
    return {1: [(0, 1), (1, 2), (2, 3)], 2: [(0, 2), (1, 3)], 3: [(1, 2)]}[width]


def frames(path, side=(1, 0, 0)):
    """For each path point its two cross directions, carried along so that a tube never twists."""
    tangents = [(path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
                for i in range(len(path))]
    across = Vector(side)
    if abs(across.dot(tangents[0])) > 0.9:
        across = Vector((0, 1, 0))
    result, previous = [], tangents[0]
    for tangent in tangents:
        across = previous.rotation_difference(tangent) @ across
        across = (across - tangent * across.dot(tangent)).normalized()
        result.append((across, tangent.cross(across)))
        previous = tangent
    return result


# Closed shells


def ring(center, across, up, width: float, height: float, sides=12, square=2.0) -> list[Vector]:
    """A cross-section with half sizes width and height; square 2 is an ellipse, 4 nearly a box.
    The half step keeps it mirror-symmetric when sides is even."""
    points = []
    for index in range(sides):
        angle = FULL_TURN * (index + 0.5) / sides
        x, y = (math.copysign(abs(value) ** (2 / square), value)
                for value in (math.cos(angle), math.sin(angle)))
        points.append(Vector(center) + across * (width * x) + up * (height * y))
    return points


def loft(bm, rings, color=0, start_tip=None, end_tip=None) -> list:
    """Skins rings of equal length into one closed shell. A tip closes an end on one vertex."""
    loops = [[bm.verts.new(point) for point in points] for points in rings]
    count = len(loops[0])
    faces = [
        bm.faces.new((low[i], low[(i + 1) % count], high[(i + 1) % count], high[i]))
        for low, high in pairwise(loops) for i in range(count)
    ]
    for loop, tip in ((loops[0][::-1], start_tip), (loops[-1], end_tip)):
        middle = sum((vert.co for vert in loop), Vector()) / count
        pole = bm.verts.new(middle if tip is None else tip)
        faces += [bm.faces.new((loop[i], loop[(i + 1) % count], pole)) for i in range(count)]
    return outward(bm, faces, color)


def outward(bm, faces, color: int) -> list:
    """Turns a new closed shell right side out and gives it its color."""
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    volume = sum(face.calc_area() * face.normal.dot(face.calc_center_median()) for face in faces)
    if volume < 0:
        bmesh.ops.reverse_faces(bm, faces=faces)
    paint(bm, faces, color)
    return faces


def tube(bm, path, radii, color=0, sides=8, flat=1.0) -> list:
    """A tube along a path with one radius per point. Radius 0 at an end closes it in a tip."""
    path = [Vector(point) for point in path]
    directions = frames(path)
    tips = [path[i] if radii[i] == 0 else None for i in (0, -1)]
    rings = [
        ring(point, across, up, radius * flat, radius, sides)
        for point, (across, up), radius in zip(path, directions, radii, strict=True) if radius
    ]
    return loft(bm, rings, color, *tips)


def ball(bm, center, radii, color=0, sides=8, bands=5) -> list:
    """An ellipsoid from rings. Unlike Blender's icosphere it is exactly mirror-symmetric."""
    center, (width, depth, height) = Vector(center), radii
    rings = []
    for band in range(1, bands):
        angle = math.pi * band / bands
        middle = center - Vector((0, 0, height * math.cos(angle)))
        share = math.sin(angle)
        rings.append(ring(middle, Vector((1, 0, 0)), Vector((0, 1, 0)),
                          width * share, depth * share, sides))
    pole = Vector((0, 0, height))
    return loft(bm, rings, color, center - pole, center + pole)


def slab(bm, outline, depth: float, frame: Matrix, color=0) -> list:
    """A flat outline (2D points, concave is fine) extruded by depth, centered, placed by frame."""
    sides = [
        [bm.verts.new(frame @ Vector((x, y, z))) for x, y in outline]
        for z in (-depth / 2, depth / 2)
    ]
    count = len(outline)
    faces = [bm.faces.new(sides[0][::-1]), bm.faces.new(sides[1])]
    faces += [
        bm.faces.new((sides[0][i], sides[0][(i + 1) % count], sides[1][(i + 1) % count],
                      sides[1][i]))
        for i in range(count)
    ]
    return outward(bm, faces, color)


def box(bm, low, high, color=0) -> list:
    """An axis-aligned box from its low to its high corner."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    middle = Matrix.Translation((0, 0, (z0 + z1) / 2))
    return slab(bm, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z1 - z0, middle, color)


# Edits on a whole bmesh or on some faces


def bevel(bm, faces, width: float, segments=1, angle=30):
    """Chamfers the edges of the faces that are sharper than the angle. New faces keep the color
    of a neighbor. Faces with five or more corners are cut by ear clipping, which stays inside
    concave outlines."""
    edges = {edge for face in faces for edge in face.edges
             if len(edge.link_faces) == 2 and edge.calc_face_angle() > math.radians(angle)}
    bmesh.ops.bevel(bm, geom=list(edges), offset=width, segments=segments, profile=0.5,
                    affect="EDGES", clamp_overlap=True, material=-1)
    cut_large_faces(bm)


def cut_large_faces(bm):
    large = [face for face in bm.faces if len(face.verts) > 4]
    bmesh.ops.triangulate(bm, faces=large, ngon_method="EAR_CLIP")


def mirror(bm, faces, axis="X"):
    """A mirrored copy of the faces across the plane through the origin, with outward normals."""
    copied = bmesh.ops.duplicate(bm, geom=list(faces))["geom"]
    scale = Vector((1, 1, 1))
    scale["XYZ".index(axis)] = -1
    bmesh.ops.scale(bm, vec=scale, verts=[e for e in copied if isinstance(e, bmesh.types.BMVert)])
    copies = [element for element in copied if isinstance(element, bmesh.types.BMFace)]
    bmesh.ops.reverse_faces(bm, faces=copies)
    return copies


def fuse(bm, cell: float, faces: int, smooth=8):
    """Melts all shells into one skin, then reduces it to about the wanted number of faces.
    Anything thinner than two cells disappears, so small parts are added afterwards."""
    mesh = bpy.data.meshes.new("Fuse")
    bm.to_mesh(mesh)
    model = bpy.data.objects.new("Fuse", mesh)
    bpy.context.scene.collection.objects.link(model)
    melt = model.modifiers.new("Melt", "REMESH")
    melt.mode, melt.voxel_size = "VOXEL", cell
    relax = model.modifiers.new("Smooth", "SMOOTH")
    relax.factor, relax.iterations = 0.6, smooth
    dense = evaluated_mesh(model)
    model.modifiers.clear()
    model.data = dense
    model.modifiers.new("Decimate", "DECIMATE").ratio = min(1.0, faces / len(dense.polygons))
    reduced = evaluated_mesh(model)
    bpy.data.objects.remove(model)
    bm.clear()
    bm.from_mesh(reduced)
    if COLOR not in bm.faces.layers.int:
        bm.faces.layers.int.new(COLOR)


def evaluated_mesh(model):
    """The mesh with its modifiers applied, as a new data block."""
    graph = bpy.context.evaluated_depsgraph_get()
    return bpy.data.meshes.new_from_object(model.evaluated_get(graph), depsgraph=graph)


def halve(bm, weld=1e-4):
    """Keeps the +X half. Shape and paint it, then call mirror_half: both sides agree exactly."""
    everything = [*bm.verts, *bm.edges, *bm.faces]
    bmesh.ops.bisect_plane(bm, geom=everything, dist=weld, plane_co=(0, 0, 0),
                           plane_no=(-1, 0, 0), clear_outer=True)
    for vert in bm.verts:
        if abs(vert.co.x) <= weld * 10:
            vert.co.x = 0.0


def mirror_half(bm, weld=1e-4):
    """Undoes halve. A face that lies in the mirror plane would end up as an inner wall."""
    flat = [face for face in bm.faces if all(vert.co.x == 0 for vert in face.verts)]
    bmesh.ops.delete(bm, geom=flat, context="FACES")
    mirror(bm, bm.faces[:])
    bmesh.ops.remove_doubles(bm, verts=[vert for vert in bm.verts if vert.co.x == 0], dist=weld)


def facet(bm, angle=5):
    """Merges nearly flat neighbors of one color into larger facets, cut into triangles."""
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.normal_update()  # new faces have no normal yet, and merging compares normals
    layer = bm.faces.layers.int[COLOR]
    for edge in bm.edges:
        edge.seam = len({face[layer] for face in edge.link_faces}) > 1
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(angle), verts=bm.verts[:],
                             edges=bm.edges[:], delimit={"SEAM"})
    bmesh.ops.triangulate(bm, faces=bm.faces[:], ngon_method="BEAUTY")  # fewer thin slivers


def voxels(bm, cells: dict, size: float):
    """A skin around filled cells: {(x, y, z): color}. Hidden faces are never made, and flat
    neighbors of one color merge. Shared corners stay shared, so no seam can sparkle."""
    corners = {}
    for cell, color in cells.items():
        for axis, side in ((axis, side) for axis in range(3) for side in (0, 1)):
            voxel_face(bm, cells, corners, (cell, axis, side), size, color)
    facet(bm, angle=0.5)


def voxel_face(bm, cells, corners, place, size: float, color: int):
    cell, axis, side = place
    beside = list(cell)
    beside[axis] += 1 if side else -1
    if tuple(beside) in cells:
        return
    square = []
    for step in ((0, 0), (1, 0), (1, 1), (0, 1))[::1 if side else -1]:
        corner = list(cell)
        corner[axis] += side
        corner[(axis + 1) % 3] += step[0]
        corner[(axis + 2) % 3] += step[1]
        key = tuple(corner)
        corners[key] = corners.get(key) or bm.verts.new(Vector(key) * size)
        square.append(corners[key])
    paint(bm, [bm.faces.new(square)], color)


# From bmesh to a finished object


def finish(bm, name: str, material, smooth_angle=0):
    """One object with palette UVs. Angle 0 keeps every facet flat; above 0, edges flatter than
    the angle are smooth and large faces decide the normals."""
    cut_large_faces(bm)
    put_uvs_on_swatches(bm, material["colors"])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material)
    model = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(model)
    if not smooth_angle:
        mesh.shade_flat()
        return model
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(smooth_angle))
    model.modifiers.new("Weighted", "WEIGHTED_NORMAL").keep_sharp = True
    model.data = evaluated_mesh(model)
    model.data.name = name
    model.modifiers.clear()
    return model


def put_uvs_on_swatches(bm, colors: int):
    """A small real triangle in the middle of the swatch; a single point breaks tangents."""
    uv, layer = bm.loops.layers.uv.new("UVMap"), bm.faces.layers.int[COLOR]
    for face in bm.faces:
        for index, corner in enumerate(face.loops):
            angle = FULL_TURN * index / len(face.loops)
            corner[uv].uv = ((face[layer] + 0.5 + 0.2 * math.cos(angle)) / colors,
                             0.5 + 0.2 * math.sin(angle))


def palette_material(name: str, colors: list[str], folder: Path, roughness=0.8, metallic=0.0):
    """One material with a palette picture, from hex colors. The picture is sRGB, so the colors
    arrive as written; hex values put straight into a shader input would look washed out. The
    file itself appears with `export`."""
    width = SWATCH * len(colors)
    row = []
    for color in colors:
        red_green_blue = [int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        row += [*red_green_blue, 1.0] * SWATCH
    image = bpy.data.images.new(name, width, SWATCH)
    image.pixels = row * SWATCH
    image.filepath_raw = str(folder / f"{name}.png")
    image.file_format = "PNG"
    image["unsaved"] = True  # export writes it together with the model
    material = bpy.data.materials.new(name)
    material["colors"] = len(colors)
    material.use_backface_culling = True  # Godot makes a material two-sided without it
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes["Principled BSDF"]
    picture = nodes.new("ShaderNodeTexImage")
    picture.image, picture.interpolation = image, "Closest"
    links.new(picture.outputs["Color"], surface.inputs["Base Color"])
    surface.inputs["Roughness"].default_value = roughness
    surface.inputs["Metallic"].default_value = metallic
    return material


def hull(model, engine: str, number=1, points=None):
    """A convex collision part around a finished model, or around the points of one of its pieces,
    with the name by which the engine knows it. Give it to `export` beside the model."""
    mesh, bm = bpy.data.meshes.new("Hull"), bmesh.new()
    for point in points or [vert.co for vert in model.data.vertices]:
        bm.verts.new(point)
    made = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    spare = {*made["geom_unused"], *made["geom_interior"]}
    bmesh.ops.delete(bm, geom=[one for one in spare if isinstance(one, bmesh.types.BMVert)],
                     context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    part = bpy.data.objects.new(HULL_NAMES[engine].format(name=model.name, number=number), mesh)
    bpy.context.scene.collection.objects.link(part)
    return part


def center_on_ground(models):
    """Moves all parts by one shared step: the bottom center of the whole becomes the origin."""
    points = [vert.co for model in models for vert in model.data.vertices]
    low = Vector(min(point[axis] for point in points) for axis in range(3))
    high = Vector(max(point[axis] for point in points) for axis in range(3))
    middle = (low + high) / 2
    for model in models:
        model.data.transform(Matrix.Translation((-middle.x, -middle.y, -low.z)))


def export(models, folder: Path, name: str) -> list[Path]:
    """Writes the Blender file, both exchange files and new palette pictures. They are made in a
    temporary folder and take their place only when all are there, so a failed export leaves older
    files alone."""
    files = [folder / f"{name}{ending}" for ending in FILE_ENDINGS]
    pictures = {image: Path(image.filepath_raw) for image in new_pictures(models)}
    targets = [*files, *pictures.values()]
    keep_files(targets, SESSION.replace)
    bpy.ops.object.select_all(action="DESELECT")
    for model in models:
        model.select_set(True)
    bpy.context.view_layer.objects.active = models[0]
    with tempfile.TemporaryDirectory(dir=folder) as place:
        fresh = [Path(place) / file.name for file in targets]
        write_files(*fresh[:3], pictures)
        missing = [file.name for file in fresh if not file.is_file()]
        if missing:
            stop(f"not written: {', '.join(missing)}")
        for new, file in zip(fresh, targets, strict=True):
            new.replace(file)
    for image in pictures:
        del image["unsaved"]
    triangles = sum(len(face.vertices) - 2 for model in models if model.type == "MESH"
                    for face in model.data.polygons)
    print(f"{name}: {triangles} triangles in {len(models)} objects, written to {folder}")
    return files


def new_pictures(models) -> list:
    materials = {slot.material for model in models for slot in model.material_slots}
    return [node.image for material in materials - {None} for node in material.node_tree.nodes
            if node.type == "TEX_IMAGE" and node.image and "unsaved" in node.image]


def write_files(blend: Path, web: Path, exchange: Path, pictures: dict):
    """The settings that the engines need, for what is selected. The exporters read a picture from
    where it is now; the Blender file must name the place where it will be."""
    for image, final in pictures.items():
        image.filepath_raw = str(blend.parent / final.name)
        image.save()
    try:
        export_exchange_files(web, exchange)
    finally:
        for image, final in pictures.items():
            image.filepath_raw = str(final)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), copy=True, relative_remap=False)


def export_exchange_files(web: Path, exchange: Path):
    bpy.ops.export_scene.gltf(filepath=str(web), export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_extras=True)
    bpy.ops.export_scene.fbx(filepath=str(exchange), use_selection=True, path_mode="COPY",
                             embed_textures=True, apply_scale_options="FBX_SCALE_UNITS",
                             add_leaf_bones=False, bake_anim=False,
                             use_custom_props=True)


def turn(axis: str, degrees: float) -> Matrix:
    """A rotation as a 4 by 4 matrix, for placing slabs."""
    return Quaternion([float(axis == name) for name in "XYZ"],
                      math.radians(degrees)).to_matrix().to_4x4()
