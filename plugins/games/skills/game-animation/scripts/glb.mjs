// Reads the skeleton and the clips of a GLB or glTF file and poses them at any time.
//
// Start:  imported by glb-check.mjs and motion.mjs, not started itself
// Needs:  Node 22 or newer, no packages. Packed data (Draco, Meshopt) and sparse values are
//         refused with a reason: check the file before it is packed.

import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = { // bytes, reader, divisor of a normalized value
  5120: [1, "readInt8", 127], 5121: [1, "readUInt8", 255], 5122: [2, "readInt16LE", 32767],
  5123: [2, "readUInt16LE", 65535], 5125: [4, "readUInt32LE", 1], 5126: [4, "readFloatLE", 1],
};
const REST = { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] };
const PATHS = Object.keys(REST);

// ---- Turns as [x, y, z, w] and places -------------------------------------------------------

export const minus = (one, two) => one.map((value, index) => value - two[index]);
export const size = (vector) => Math.hypot(...vector);
export const unit = (vector) => vector.map((value) => value / (size(vector) || 1));
export const dot = (one, two) => one.reduce((sum, value, index) => sum + value * two[index], 0);
export const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];

export const inverse = ([x, y, z, w]) => [-x, -y, -z, w];

export const product = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];

export function rotated([x, y, z, w], vector) {
  const first = cross([x, y, z], vector).map((value) => value * 2);
  const second = cross([x, y, z], first);
  return vector.map((value, index) => value + w * first[index] + second[index]);
}

// Degrees between two turns; the same turn with the other sign is no difference.
export const angle = (one, two) => (360 / Math.PI)
  * Math.acos(Math.min(1, Math.abs(dot(unit(one), unit(two)))));

export function towards(one, two, share, turning) {
  const straight = (to) => one.map((value, index) => value + (to[index] - value) * share);
  if (!turning) return straight(two);
  const cosine = dot(one, two);
  const near = cosine < 0 ? two.map((value) => -value) : two;
  const wide = Math.acos(Math.min(1, Math.abs(cosine)));
  if (wide < 1e-4) return unit(straight(near));
  return one.map((value, index) => (Math.sin((1 - share) * wide) * value
    + Math.sin(share * wide) * near[index]) / Math.sin(wide));
}

// ---- The file -----------------------------------------------------------------------------

function opened(path) {
  const data = readFileSync(path);
  if (data.toString("latin1", 0, 4) !== "glTF") return { json: JSON.parse(data.toString("utf8")) };
  const length = data.readUInt32LE(12);
  const json = JSON.parse(data.toString("utf8", 20, 20 + length));
  const at = 20 + length;
  return { json, binary: at + 8 <= data.length
    ? data.subarray(at + 8, at + 8 + data.readUInt32LE(at)) : undefined };
}

function bytesOf({ uri }, binary, folder) {
  if (uri === undefined) {
    if (!binary) throw new Error("the file has no binary part");
    return binary;
  }
  const inside = /^data:[^,]*;base64,(.*)$/s.exec(uri);
  return inside ? Buffer.from(inside[1], "base64")
    : readFileSync(resolve(folder, decodeURIComponent(uri)));
}

function reader(json, binary, folder) {
  const buffers = (json.buffers ?? []).map((buffer) => () => bytesOf(buffer, binary, folder));
  const opening = new Map();
  return (index) => {
    const accessor = json.accessors?.[index];
    const view = json.bufferViews?.[accessor?.bufferView];
    if (!view || accessor.sparse) throw new Error(`the values ${index} are missing or sparse`);
    if (Object.keys(view.extensions ?? {}).length > 0) {
      throw new Error("the animation is packed; check the file before it is compressed");
    }
    if (!opening.has(view.buffer)) opening.set(view.buffer, buffers[view.buffer]());
    const data = opening.get(view.buffer);
    const [bytes, read, divisor] = TYPES[accessor.componentType];
    const width = WIDTH[accessor.type];
    const stride = view.byteStride ?? bytes * width;
    const from = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return Array.from({ length: accessor.count }, (_, row) => Array.from({ length: width },
      (__, part) => {
        const value = data[read](from + row * stride + part * bytes);
        return accessor.normalized ? Math.max(value / divisor, -1) : value;
      }));
  };
}

function restOf(node) {
  if (!node.matrix) {
    return Object.fromEntries(PATHS.map((path) => [path, node[path] ?? REST[path]]));
  }
  const columns = [0, 4, 8].map((at) => node.matrix.slice(at, at + 3));
  const scale = columns.map(size);
  const [a, b, c] = columns.map(unit);
  // The turn that carries the axes there, found from its largest part
  const w = Math.sqrt(Math.max(0, 1 + a[0] + b[1] + c[2])) / 2;
  const [x, y, z] = [[a[0], -b[1], -c[2]], [-a[0], b[1], -c[2]], [-a[0], -b[1], c[2]]]
    .map((signs) => Math.sqrt(Math.max(0, 1 + signs[0] + signs[1] + signs[2])) / 2);
  const rotation = [b[2] < c[1] ? -x : x, c[0] < a[2] ? -y : y, a[1] < b[0] ? -z : z, w];
  return { translation: node.matrix.slice(12, 15), rotation: unit(rotation), scale };
}

export function readGlb(path) {
  const { json, binary } = opened(path);
  const values = reader(json, binary, dirname(path));
  const nodes = (json.nodes ?? []).map((node, index) => ({
    name: node.name ?? `node ${index}`, parent: null, rest: restOf(node) }));
  (json.nodes ?? []).forEach((node, index) => {
    for (const child of node.children ?? []) nodes[child].parent = index;
  });
  const joints = [...new Set((json.skins ?? []).flatMap((skin) => skin.joints))];
  const clips = (json.animations ?? []).map(({ name, channels, samplers }, index) => ({
    name: name ?? `animation ${index}`,
    tracks: channels.filter(({ target }) => PATHS.includes(target.path)
      && target.node !== undefined).map(({ sampler, target }) => ({
      node: target.node, path: target.path, way: samplers[sampler].interpolation ?? "LINEAR",
      times: values(samplers[sampler].input).flat(), values: values(samplers[sampler].output) })),
  }));
  return { nodes, joints, clips, skin: () => skinPoints(json, values) };
}

// Corners of the mesh by the bone that moves them most, in that bone's own axes:
// Map(node -> [[x, y, z]]). Reading them costs time, so it happens only when somebody asks.
function skinPoints(json, values) {
  const found = new Map();
  for (const { mesh, skin } of json.nodes ?? []) {
    if (mesh === undefined || skin === undefined) continue;
    const { joints, inverseBindMatrices } = json.skins[skin];
    if (inverseBindMatrices === undefined) continue;
    const binds = values(inverseBindMatrices);
    for (const { attributes } of json.meshes[mesh].primitives) {
      addPoints(found, joints, binds, ...["POSITION", "JOINTS_0", "WEIGHTS_0"]
        .map((name) => values(attributes[name])));
    }
  }
  return found;
}

function addPoints(found, joints, binds, spots, owners, weights) {
  spots.forEach(([x, y, z], index) => {
    const slot = owners[index][weights[index].indexOf(Math.max(...weights[index]))];
    const m = binds[slot];
    const spot = [0, 1, 2].map((row) => m[row] * x + m[row + 4] * y + m[row + 8] * z + m[row + 12]);
    if (!found.has(joints[slot])) found.set(joints[slot], []);
    found.get(joints[slot]).push(spot);
  });
}

export const placedPoint = ({ spot, turn, scale }, point) => rotated(turn,
  point.map((value, axis) => value * scale[axis])).map((value, axis) => value + spot[axis]);

// ---- Posing -------------------------------------------------------------------------------

export const startOf = (clip) => Math.min(...clip.tracks.map(({ times }) => times[0]));
export const endOf = (clip) => Math.max(...clip.tracks.map(({ times }) => times.at(-1)));

function firstAfter(times, time) {
  let [low, high] = [0, times.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle] > time) high = middle;
    else low = middle + 1;
  }
  return low;
}

function valueAt({ times, values, way, path }, time) {
  const turning = path === "rotation";
  const cubic = way === "CUBICSPLINE";
  const key = (index) => values[cubic ? index * 3 + 1 : index];
  const next = firstAfter(times, time);
  if (next === 0) return key(0);
  if (next === times.length) return key(times.length - 1);
  const width = times[next] - times[next - 1];
  const u = (time - times[next - 1]) / width;
  if (way === "STEP") return key(next - 1);
  if (!cubic) return towards(key(next - 1), key(next), u, turning);
  const [leaving, arriving] = [values[(next - 1) * 3 + 2], values[next * 3]];
  const mixed = key(next - 1).map((value, part) => (2 * u ** 3 - 3 * u ** 2 + 1) * value
    + (u ** 3 - 2 * u ** 2 + u) * width * leaving[part]
    + (3 * u ** 2 - 2 * u ** 3) * key(next)[part] + (u ** 3 - u ** 2) * width * arriving[part]);
  return turning ? unit(mixed) : mixed;
}

// The nodes against their parents at a time; without a clip the rest pose.
export function poseAt({ nodes }, clip = null, time = 0) {
  const pose = nodes.map(({ rest }) => ({ ...rest }));
  for (const track of clip?.tracks ?? []) pose[track.node][track.path] = valueAt(track, time);
  return pose;
}

// The same nodes in the world. Scales are taken along their parents' axes, which is exact as long
// as they are even.
export function worldOf({ nodes }, pose) {
  const placed = [];
  const place = (index) => {
    if (placed[index]) return placed[index];
    const { parent } = nodes[index];
    const { translation, rotation, scale } = pose[index];
    if (parent === null) {
      placed[index] = { spot: translation, turn: rotation, scale };
      return placed[index];
    }
    const above = place(parent);
    const moved = rotated(above.turn, translation.map((value, part) => value * above.scale[part]));
    placed[index] = { spot: above.spot.map((value, part) => value + moved[part]),
      turn: product(above.turn, rotation),
      scale: scale.map((value, part) => value * above.scale[part]) };
    return placed[index];
  };
  nodes.forEach((_, index) => place(index));
  return placed;
}
