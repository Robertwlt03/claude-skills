"""Compares the outline of a model with the outline in a reference picture, in 12 bands.

Start:  blender -b --factory-startup --python-exit-code 1 --python compare_outline.py --
        <model.glb> <picture.png> --view front|right|back|left|top [--limit 0.06]
Needs:  Blender 5.0 or newer; preview.py, check_model.py and modelkit.py beside it; no render
The picture must show one object, whole, straight from that side, before a plain or transparent
background. Both outlines are cut to their edges and brought to one height; for each band from the
top the left and right end are compared. Exit code 0: all bands within the limit. 1: some are not.
2: the picture or the model could not be read. The limit is a share of the height; 0.06 is a
starting value from one maker's projects.
"""

import argparse
import sys
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True  # no cache folder beside the scripts
sys.path.insert(0, str(Path(__file__).resolve().parent))
import modelkit as kit
import preview

BANDS = 12
FOREIGN = 0.12  # color distance from the corners that counts as the object
SIDE = 600  # pixels of the model's own outline


def picture_mask(path: Path) -> np.ndarray:
    """True where the object is; row 0 is the bottom, as Blender stores pictures."""
    if not path.is_file():
        kit.stop(f"no such picture: {path}")
    image = bpy.data.images.load(str(path))
    width, height = image.size
    if not width:
        kit.stop(f"cannot read {path}")
    pixels = np.array(image.pixels[:]).reshape(height, width, image.channels)
    if image.channels == 4 and pixels[:, :, 3].min() < 0.5:
        return pixels[:, :, 3] >= 0.5
    corners = pixels[[0, 0, -1, -1], [0, -1, 0, -1], :3]
    if np.ptp(corners, axis=0).max() > FOREIGN:
        kit.stop("the corners of the picture differ, cut the object out first")
    return np.abs(pixels[:, :, :3] - corners.mean(axis=0)).max(axis=2) > FOREIGN


def bands(filled: np.ndarray) -> np.ndarray:
    """Left and right end per band from the top, as shares of the height from the middle."""
    rows, columns = np.where(filled.any(axis=1))[0], np.where(filled.any(axis=0))[0]
    if not len(rows):
        kit.stop("nothing stands out from the background")
    shape = filled[rows[0]:rows[-1] + 1, columns[0]:columns[-1] + 1][::-1]
    height, width = shape.shape
    ends = []
    for band in np.array_split(shape, BANDS):
        inside = np.where(band.any(axis=0))[0]
        left, right = (inside[0], inside[-1] + 1) if len(inside) else (width / 2, width / 2)
        ends.append(((left - width / 2) / height, (right - width / 2) / height))
    return np.array(ends)


def main(arguments: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="compare_outline.py", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("picture", type=Path)
    parser.add_argument("--view", choices=preview.VIEWS, required=True)
    parser.add_argument("--limit", type=float, default=0.06)
    options = parser.parse_args(arguments)
    if not 0 < options.limit < 1:
        parser.error("--limit is a share of the height, between 0 and 1")
    _, filled = preview.draw(preview.read_triangles(options.model), options.view, SIDE)
    model, wanted = bands(filled), bands(picture_mask(options.picture))
    print(f"compare_outline: {options.view}, shares of the height, bands from the top")
    findings = 0
    for number, (now, should) in enumerate(zip(model, wanted, strict=True), start=1):
        off = now - should
        bad = np.abs(off).max() > options.limit
        findings += bad
        print(f"  {'differs' if bad else 'fits':<8} band {number:>2}: left {now[0]:+.2f} "
              f"(picture {should[0]:+.2f}), right {now[1]:+.2f} (picture {should[1]:+.2f})")
    print(f"  {findings} of {BANDS} bands differ by more than {options.limit}")
    return int(findings > 0)


if __name__ == "__main__":
    kit.run(main)
