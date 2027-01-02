"""Vectors as (x, y, z) and rotations as quaternions (w, x, y, z), in plain Python.

Start:  imported by every script here, not started itself
Needs:  Python 3.10 or newer, nothing else
Runs in Blender's own Python too. Angles are degrees, turns are right-handed.
"""

import math

IDENTITY = (1.0, 0.0, 0.0, 0.0)


def add(a, b):
    return a[0] + b[0], a[1] + b[1], a[2] + b[2]


def sub(a, b):
    return a[0] - b[0], a[1] - b[1], a[2] - b[2]


def scale(a, factor):
    return a[0] * factor, a[1] * factor, a[2] * factor


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]


def length(a):
    return math.sqrt(dot(a, a))


def unit(a):
    size = length(a)
    if size < 1e-9:
        raise ValueError("a direction of length 0 has no unit vector")
    return scale(a, 1 / size)


def across(a, axis):
    """The part of `a` that stands square on the unit vector `axis`."""
    return sub(a, scale(axis, dot(a, axis)))


def clamp(value, low, high):
    return max(low, min(high, value))


def angle_between(a, b):
    return math.degrees(math.atan2(length(cross(a, b)), dot(a, b)))


def signed_angle(start, end, axis):
    """Turn from `start` to `end` around the unit vector `axis`, -180 to 180."""
    first, second = across(start, axis), across(end, axis)
    return math.degrees(math.atan2(dot(cross(first, second), axis), dot(first, second)))


def multiply(p, q):
    """First q, then p, as with matrices."""
    return (p[0] * q[0] - p[1] * q[1] - p[2] * q[2] - p[3] * q[3],
            p[0] * q[1] + p[1] * q[0] + p[2] * q[3] - p[3] * q[2],
            p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1],
            p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0])


def chain(*rotations):
    result = IDENTITY
    for rotation in rotations:
        result = multiply(result, rotation)
    return result


def inverse(q):
    return q[0], -q[1], -q[2], -q[3]


def normalized(q):
    size = math.sqrt(sum(part * part for part in q))
    return tuple(part / size for part in q)


def rotate(q, v):
    pull = scale(cross(q[1:], v), 2)
    return add(add(v, scale(pull, q[0])), cross(q[1:], pull))


def turn(axis, degrees):
    half = math.radians(degrees) / 2
    return (math.cos(half), *scale(unit(axis), math.sin(half)))


def euler(pitch=0.0, yaw=0.0, roll=0.0):
    """Yaw around Y first, then pitch around X, then roll around Z, each on the turned axes."""
    return chain(turn((0, 1, 0), yaw), turn((1, 0, 0), pitch), turn((0, 0, 1), roll))


def to_vector(q):
    """Axis times angle in degrees, the short way round."""
    if q[0] < 0:
        q = tuple(-part for part in q)
    size = length(q[1:])
    if size < 1e-9:
        return 0.0, 0.0, 0.0
    return scale(q[1:], math.degrees(2 * math.atan2(size, q[0])) / size)


def from_vector(v):
    return turn(v, length(v)) if length(v) > 1e-9 else IDENTITY


def angle(q):
    return length(to_vector(q))


def between(p, q):
    """The turn that leads from p to q, seen in p's own axes."""
    return multiply(inverse(p), q)


def part_way(p, q, share):
    return multiply(p, from_vector(scale(to_vector(between(p, q)), share)))


def shortest(start, end):
    """The smallest turn that brings one direction onto another."""
    axis = cross(start, end)
    if length(axis) < 1e-9:
        side = cross(start, (1, 0, 0) if abs(start[0]) < 0.9 * length(start) else (0, 1, 0))
        return IDENTITY if dot(start, end) > 0 else turn(side, 180)
    return turn(axis, angle_between(start, end))


def frame(first, second):
    """Rotation whose X axis is `first` and whose Y axis lies toward `second`."""
    x = unit(first)
    y = unit(across(second, x))
    z = cross(x, y)
    return from_columns(x, y, z)


def from_columns(x, y, z):
    """Quaternion of a rotation matrix given by its three columns."""
    trace = x[0] + y[1] + z[2]
    options = [(trace, (1 + trace, y[2] - z[1], z[0] - x[2], x[1] - y[0])),
               (x[0], (y[2] - z[1], 1 + 2 * x[0] - trace, y[0] + x[1], z[0] + x[2])),
               (y[1], (z[0] - x[2], y[0] + x[1], 1 + 2 * y[1] - trace, z[1] + y[2])),
               (z[2], (x[1] - y[0], z[0] + x[2], z[1] + y[2], 1 + 2 * z[2] - trace))]
    return normalized(max(options)[1])


def split_twist(q, axis):
    """q = twist * swing: the turn around `axis` in degrees and the rest, which has none of it."""
    along = dot(q[1:], axis)
    degrees = math.degrees(2 * math.atan2(along, q[0]))
    degrees = (degrees + 180) % 360 - 180
    return degrees, multiply(turn(axis, -degrees), q)
