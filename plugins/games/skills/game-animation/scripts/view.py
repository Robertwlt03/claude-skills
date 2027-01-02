"""What the camera behind a player sees of the weapon.

Start:  imported by check_clip.py, not started itself
Needs:  Python 3.10 or newer, nothing else
A ray runs from the camera to points along the weapon; a box of the body in between hides the point.
The camera stands 12.5 studs behind the head and looks at it, level and tilted down by 10 and 20
degrees. Distance and tilts are my choice for an ordinary third-person view, not a rule of an
engine.
"""

import math

import rotation as rot
from rigs import Part, Rig, on_part, place_parts

AWAY = 12.5
TILTS = (0, 10, 20)
STRIKING = (0.67, 0.72, 0.77, 0.82, 0.87, 0.92, 0.97, 1)  # the outer third, which does the work


def eye_of(tilt: float, height: float) -> tuple:
    down = math.radians(tilt)
    return 0, height + AWAY * math.sin(down), AWAY * math.cos(down)


def hides(placed: dict, part: Part, eye, point) -> bool:
    """Whether the box of a part lies between the eye and a point."""
    back = rot.inverse(placed[part.name][0])
    middle = on_part(placed, part.name, part.middle)
    start, end = (rot.rotate(back, rot.sub(spot, middle)) for spot in (eye, point))
    enters, leaves = 0.0, 0.99  # what touches the point itself does not hide it
    for one, two, size in zip(start, end, part.size):
        way, half = two - one or 1e-9, size / 2
        near, far = sorted(((-half - one) / way, (half - one) / way))
        enters, leaves = max(enters, near), min(leaves, far)
    return enters < leaves


def striking_part_seen(rig: Rig, placed: dict, held: dict, tilt: float) -> float:
    """Share of the outer third of the weapon that the camera sees, from 0 to 1."""
    eye = eye_of(tilt, on_part(place_parts(rig, {}), rig.head, rig.parts[rig.head].middle)[1])
    points = [on_part(placed, held["part"], rot.add(held["grip"], rot.scale(
        held["blade"], held["length"] * share))) for share in STRIKING]
    return sum(not any(hides(placed, part, eye, point) for part in rig.order())
               for point in points) / len(points)
