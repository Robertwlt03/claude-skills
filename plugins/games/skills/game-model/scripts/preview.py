"""Draws a model from eight sides into one picture, on the processor, without a render engine.

Start:  blender -b --factory-startup --python-exit-code 1 --python preview.py --
        <model.blend|.glb|.fbx> --out <folder> [--side 320] [--replace]
Needs:  Blender 5.0 or newer; check_model.py and modelkit.py beside it. No graphics card; a few
        seconds, longer for dense meshes
Writes views.png (flat colors, one lamp) and outlines.png (black on white, for a reviewer who
should name the object). Rows from the top: front, right, back, left; then the high front corner,
the high back corner, top and below. It shows shape, seating and colors. It does not show
metal, glow, shadows or smooth shading; those need the engine or a real render.
"""

import argparse
import sys
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_model
import modelkit as kit

VIEWS = {  # from the model toward the viewer; the front of a model is -Y
    "front": (0, -1, 0), "right": (1, 0, 0), "back": (0, 1, 0), "left": (-1, 0, 0),
    "high-front": (0.7, -1, 0.7), "high-back": (-0.7, 1, 0.7), "top": (0, -0.001, 1),
    "below": (0, -0.001, -1),
}
COLUMNS = 4
MARGIN = 0.06  # of the picture's side
LAMP = np.array((-0.4, -0.5, 0.77))  # beside the viewer of the front, from above
PAPER = 0.93


@dataclass
class Triangles:
    points: np.ndarray  # n x 3 corners x 3
    colors: np.ndarray  # n x 3

    @property
    def normals(self) -> np.ndarray:
        across = np.cross(self.points[:, 1] - self.points[:, 0],
                          self.points[:, 2] - self.points[:, 0])
        return across / np.maximum(np.linalg.norm(across, axis=1, keepdims=True), 1e-12)


def read_triangles(path: Path) -> Triangles:
    check_model.open_model(path)
    check_model.drop_helpers()
    return triangles_of(one for one in bpy.context.scene.objects if one.type == "MESH")


def triangles_of(models) -> Triangles:
    """What is open in Blender now, in its present pose, with modifiers applied."""
    graph, points, colors = bpy.context.evaluated_depsgraph_get(), [], []
    for model in models:
        mesh = model.evaluated_get(graph).to_mesh()
        world = np.array(model.matrix_world)
        places = np.array([vertex.co[:] for vertex in mesh.vertices])
        places = places @ world[:3, :3].T + world[:3, 3]
        corners = [triangle.vertices[:] for triangle in mesh.loop_triangles]
        points.append(places[np.array(corners)])
        colors.append(triangle_colors(mesh))
    return Triangles(np.concatenate(points), np.concatenate(colors))


def triangle_colors(mesh) -> np.ndarray:
    """The picture's color in the middle of each triangle, or the plain color of the material."""
    painters = [painter(material) for material in mesh.materials] or [lambda _: (0.7, 0.7, 0.7)]
    uv = mesh.uv_layers.active
    result = []
    for triangle in mesh.loop_triangles:
        middle = (np.mean([uv.uv[corner].vector[:] for corner in triangle.loops], axis=0)
                  if uv else (0, 0))
        result.append(painters[min(triangle.material_index, len(painters) - 1)](middle))
    return np.array(result)


def painter(material):
    """A function from a UV place to a color as a screen shows it."""
    image = check_model.color_picture(material)
    if image and image.size[0]:
        width, height = image.size
        pixels = np.array(image.pixels[:]).reshape(height, width, image.channels)
        return lambda uv: pixels[int(uv[1] % 1 * height), int(uv[0] % 1 * width), :3]
    linear = material.diffuse_color[:3] if material else (0.4, 0.4, 0.4)
    surface = material and material.node_tree and material.node_tree.nodes.get("Principled BSDF")
    if surface:
        linear = surface.inputs["Base Color"].default_value[:3]
    return lambda _: [value ** (1 / 2.2) for value in linear]


def project(triangles: Triangles, view: str) -> np.ndarray:
    """Corners as (right, up, toward the viewer), without perspective."""
    toward = np.array(VIEWS[view], dtype=float)
    toward /= np.linalg.norm(toward)
    right = np.cross(-toward, (0, 0, 1))
    right /= np.linalg.norm(right)
    return triangles.points @ np.array([right, np.cross(toward, right), toward]).T


def draw(triangles: Triangles, view: str, side: int, framed=None, lit=True) \
        -> tuple[np.ndarray, np.ndarray]:
    """One view as (colors, filled?), row 0 at the bottom; the largest side fills the square. With
    `framed` the place and size come from that model, so that two can be laid on each other."""
    flat = project(triangles, view)
    frame = flat if framed is None else project(framed, view)
    low, high = frame.min(axis=(0, 1)), frame.max(axis=(0, 1))
    zoom = side * (1 - 2 * MARGIN) / (high - low)[:2].max()
    flat[:, :, :2] = (flat[:, :, :2] - (low + high)[:2] / 2) * zoom + side / 2
    return paint(triangles, flat, (side, side), lit)


def paint(triangles: Triangles, flat: np.ndarray, shape: tuple, lit=True) \
        -> tuple[np.ndarray, np.ndarray]:
    """Corners given in pixels, drawn into a picture of (height, width)."""
    colors = np.full((*shape, 3), PAPER)
    depth = np.full(shape, -np.inf)
    light = 0.5 + 0.5 * np.clip(triangles.normals @ LAMP, 0, 1) if lit \
        else np.ones(len(triangles.points))
    for corners, color in zip(flat, triangles.colors * light[:, None], strict=True):
        fill(corners, color, colors, depth)
    return colors, np.isfinite(depth)


def fill(corners: np.ndarray, color, colors: np.ndarray, depth: np.ndarray):
    """Fills one triangle where it is nearer than what is there already."""
    low = np.maximum(np.floor(corners.min(axis=0)[:2]).astype(int), 0)
    high = np.minimum(np.ceil(corners.max(axis=0)[:2]).astype(int) + 1, depth.shape[::-1])
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = corners
    area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if abs(area) < 1e-9 or (high <= low).any():
        return
    x, y = np.meshgrid(np.arange(low[0], high[0]) + 0.5, np.arange(low[1], high[1]) + 0.5)
    b = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area
    c = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area
    a = 1 - b - c
    near = a * az + b * bz + c * cz
    window = np.s_[low[1]:high[1], low[0]:high[0]]
    seen = (a >= 0) & (b >= 0) & (c >= 0) & (near > depth[window])
    depth[window][seen] = near[seen]
    colors[window][seen] = color


def sheet(pictures: list[np.ndarray]) -> np.ndarray:
    """The pictures in rows of four, first row on top; row 0 of the result is the bottom."""
    rows = [np.concatenate(pictures[first:first + COLUMNS], axis=1)
            for first in range(0, len(pictures), COLUMNS)]
    return np.concatenate(rows[::-1], axis=0)


def save(pixels: np.ndarray, path: Path):
    height, width, _ = pixels.shape
    image = bpy.data.images.new(path.stem, width, height)
    opaque = np.concatenate([pixels, np.ones((height, width, 1))], axis=2)
    image.pixels.foreach_set(opaque.astype(np.float32).ravel())
    image.filepath_raw, image.file_format = str(path), "PNG"
    image.save()


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="preview.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--side", type=int, default=320, help="pixels of one view")
    parser.add_argument("--replace", action="store_true", help="write over older pictures")
    options = parser.parse_args(arguments)
    files = [options.out / name for name in ("views.png", "outlines.png")]
    kit.keep_files(files, options.replace)
    triangles = read_triangles(options.model)
    drawn = [draw(triangles, view, options.side) for view in VIEWS]
    options.out.mkdir(parents=True, exist_ok=True)
    save(sheet([colors for colors, _ in drawn]), files[0])
    outlines = [np.repeat(~filled[:, :, None], 3, axis=2).astype(float) for _, filled in drawn]
    save(sheet(outlines), files[1])
    print(f"preview: {len(triangles.points)} triangles, {len(VIEWS)} views in {options.out}")
    return 0


if __name__ == "__main__":
    kit.run(main)
