// Reads a .glb or .gltf file into plain numbers: parts in world space, materials, bones, clips.
// Needs nothing but Node. Compressed geometry is refused, so check before you compress.
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";

const GLTF = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;
const TRIANGLES = 4;
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const KIND = { // bytes, method, and the divisor that turns a normalized integer into a share
  5120: [1, "getInt8", 127], 5121: [1, "getUint8", 255], 5122: [2, "getInt16", 32767],
  5123: [2, "getUint16", 65535], 5125: [4, "getUint32", 1], 5126: [4, "getFloat32", 1],
};
const COMPRESSED = ["KHR_draco_mesh_compression", "EXT_meshopt_compression",
  "KHR_meshopt_compression"];
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function openFile(file) {
  const bytes = readFileSync(file);
  if (!/\.glb$/i.test(file)) {
    return { json: JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/, "")), binary: null };
  }
  if (bytes.length < 20 || bytes.readUInt32LE(0) !== GLTF) throw new Error(`${file} is no GLB`);
  if (bytes.readUInt32LE(8) > bytes.length) throw new Error(`${file} is cut off`);
  let json = null;
  let binary = null;
  for (let at = 12; at + 8 <= bytes.length;) {
    const length = bytes.readUInt32LE(at);
    const kind = bytes.readUInt32LE(at + 4);
    const content = bytes.subarray(at + 8, at + 8 + length);
    if (kind === JSON_CHUNK) json = JSON.parse(content.toString("utf8"));
    if (kind === BINARY_CHUNK) binary ??= content;
    at += 8 + length;
  }
  if (!json) throw new Error(`${file} holds no description`);
  return { json, binary };
}

/** Bytes behind a URI: inside the text, or a file beside the model, never one further up. */
function bytesOf(uri, folder) {
  const inline = /^data:[^,]*;base64,/.exec(uri);
  if (inline) return Buffer.from(uri.slice(inline[0].length), "base64");
  const file = join(folder, decodeURIComponent(uri));
  const inside = relative(folder, file);
  if (/^[a-z]+:/i.test(uri) || isAbsolute(inside) || inside.startsWith("..")) {
    throw new Error(`the model points to ${uri}, outside its own folder`);
  }
  return readFileSync(file);
}

class Source {
  constructor(file) {
    Object.assign(this, openFile(file), { folder: dirname(file), buffers: new Map() });
    const used = (this.json.extensionsUsed ?? []).filter((name) => COMPRESSED.includes(name));
    if (used.length) throw new Error(`compressed with ${used}; check it before you compress`);
  }

  list(name) {
    return this.json[name] ?? [];
  }

  view(number) {
    const { buffer, byteOffset = 0, byteLength, byteStride } = this.json.bufferViews[number];
    if (!this.buffers.has(buffer)) {
      const { uri } = this.json.buffers[buffer];
      this.buffers.set(buffer, uri === undefined ? this.binary : bytesOf(uri, this.folder));
    }
    const bytes = this.buffers.get(buffer)?.subarray(byteOffset, byteOffset + byteLength);
    if (bytes?.length !== byteLength) throw new Error("the model's data is cut off");
    return { bytes, byteStride };
  }

  /** Rows of numbers, one per point. */
  rows(number) {
    const { bufferView, byteOffset = 0, componentType, normalized, count, type, sparse }
      = this.json.accessors[number];
    if (sparse || bufferView === undefined) throw new Error("sparse data is not supported");
    const { bytes, byteStride } = this.view(bufferView);
    const [size, method, full] = KIND[componentType];
    const width = WIDTH[type];
    const stride = byteStride ?? size * width;
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return Array.from({ length: count }, (_, row) => Array.from({ length: width }, (__, i) => {
      const value = data[method](byteOffset + row * stride + i * size, true);
      if (!Number.isFinite(value)) throw new Error("a value in the model is not a number");
      return normalized ? Math.max(value / full, -1) : value;
    }));
  }
}

function multiply(a, b) {
  return IDENTITY.map((_, i) => [0, 1, 2, 3].reduce((sum, k) =>
    sum + a[i % 4 + k * 4] * b[Math.floor(i / 4) * 4 + k], 0));
}

function matrixOf({ matrix, translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1] }) {
  if (matrix) return matrix;
  const [x, y, z, w] = rotation;
  const turned = [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ];
  return [...turned.flatMap((row, i) => [...row.map((value) => value * scale[i]), 0]),
    ...translation, 1];
}

const move = (m, [x, y, z], w = 1) => [0, 1, 2].map((i) =>
  m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12] * w);

/** World matrix of every node that the scene shows. */
function placeNodes(source) {
  const nodes = source.list("nodes");
  const places = new Map();
  const scene = source.list("scenes")[source.json.scene ?? 0];
  const waiting = (scene?.nodes ?? []).map((number) => [number, IDENTITY]);
  while (waiting.length) {
    const [number, above] = waiting.pop();
    if (places.has(number)) throw new Error("the model's node tree is broken");
    const place = multiply(above, matrixOf(nodes[number]));
    places.set(number, place);
    waiting.push(...(nodes[number].children ?? []).map((child) => [child, place]));
  }
  return places;
}

/** Moves the points of a skinned mesh by their bones, as an engine does at rest. */
function skinnedPoints(source, attributes, skin, places) {
  const inverse = skin.inverseBindMatrices === undefined ? null
    : source.rows(skin.inverseBindMatrices);
  const bones = skin.joints.map((joint, i) =>
    multiply(places.get(joint) ?? IDENTITY, inverse?.[i] ?? IDENTITY));
  const joints = source.rows(attributes.JOINTS_0);
  const weights = source.rows(attributes.WEIGHTS_0);
  return source.rows(attributes.POSITION).map((point, row) => joints[row].reduce((sum, bone, i) =>
    move(bones[bone], point).map((value, axis) => sum[axis] + value * weights[row][i]),
  [0, 0, 0]));
}

function readPiece(source, { attributes, indices, material, mode = TRIANGLES }, node, places) {
  if (mode !== TRIANGLES) throw new Error(`${node.name}: only triangles are supported`);
  const place = places.get(node.number);
  const skin = node.skin === undefined ? null : source.list("skins")[node.skin];
  const points = skin && attributes.JOINTS_0 !== undefined
    ? skinnedPoints(source, attributes, skin, places)
    : source.rows(attributes.POSITION).map((point) => move(place, point));
  const order = indices === undefined ? points.map((_, i) => i) : source.rows(indices).flat();
  if (order.some((i) => i >= points.length)) throw new Error("a triangle names a missing point");
  return {
    points, material, positions: attributes.POSITION,
    normals: attributes.NORMAL === undefined ? null : source.rows(attributes.NORMAL),
    uvs: Object.keys(attributes).filter((name) => name.startsWith("TEXCOORD_")).sort()
      .map((name) => source.rows(attributes[name])),
    triangles: Array.from({ length: Math.floor(order.length / 3) },
      (_, i) => order.slice(i * 3, i * 3 + 3)),
  };
}

/** Width and height of a PNG or JPEG, or null for other kinds. */
export function pictureSize(bytes) {
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return null;
  for (let at = 2; at + 9 < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) {
    const mark = bytes[at + 1];
    const isFrame = mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark);
    if (isFrame) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
  }
  return null;
}

function readTexture(source, info) {
  if (!info) return null;
  const { source: image, extensions } = source.list("textures")[info.index];
  const number = image ?? extensions?.EXT_texture_webp?.source
    ?? extensions?.KHR_texture_basisu?.source;
  const { uri, bufferView } = source.list("images")[number] ?? {};
  const bytes = uri !== undefined ? bytesOf(uri, source.folder)
    : bufferView === undefined ? Buffer.alloc(0) : source.view(bufferView).bytes;
  const moved = info.extensions?.KHR_texture_transform;
  return { size: pictureSize(bytes), uvSet: moved?.texCoord ?? info.texCoord ?? 0,
    scale: moved?.scale ?? [1, 1] };
}

function readMaterial(source, { name = "unnamed", pbrMetallicRoughness, normalTexture }) {
  return { name, normal: readTexture(source, normalTexture),
    color: readTexture(source, pbrMetallicRoughness?.baseColorTexture) };
}

function readClip(source, { name = "unnamed", samplers, channels }) {
  const times = [...new Set(channels.map(({ sampler }) => samplers[sampler].input))]
    .map((input) => source.rows(input).flat());
  const longest = times.reduce((a, b) => (b.length > a.length ? b : a), []);
  const gaps = longest.slice(1).map((time, i) => time - longest[i]).sort((a, b) => a - b);
  const usual = gaps.length > 1 ? gaps[Math.floor(gaps.length / 2)] : 0;
  return { name, seconds: Math.max(0, ...times.map((list) => list.at(-1) ?? 0)),
    frameRate: usual > 0 ? Math.round(1 / usual) : null };
}

export function readModel(file) {
  const source = new Source(file);
  const places = placeNodes(source);
  const parts = [...places.keys()].sort((a, b) => a - b).flatMap((number) => {
    const node = { ...source.json.nodes[number], number };
    if (node.mesh === undefined) return [];
    const { name, primitives } = source.json.meshes[node.mesh];
    node.name ??= name ?? `node ${number}`;
    return [{ name: node.name, extras: node.extras,
      pieces: primitives.map((piece) => readPiece(source, piece, node, places)) }];
  });
  const joints = [...new Set(source.list("skins").flatMap((skin) => skin.joints))];
  const children = new Set(joints.flatMap((joint) => source.json.nodes[joint].children ?? []));
  const nameOf = (joint) => source.json.nodes[joint].name ?? `node ${joint}`;
  return {
    parts, materials: source.list("materials").map((material) => readMaterial(source, material)),
    bones: joints.map(nameOf).sort(),
    rootBones: joints.filter((joint) => !children.has(joint)).map(nameOf).sort(),
    clips: source.list("animations").map((clip) => readClip(source, clip)),
  };
}

export function boundsOf(points) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const point of points) {
    for (let axis = 0; axis < 3; axis += 1) {
      low[axis] = Math.min(low[axis], point[axis]);
      high[axis] = Math.max(high[axis], point[axis]);
    }
  }
  return { low, high, size: high.map((value, axis) => value - low[axis]) };
}

export const pointsOf = (part) => part.pieces.flatMap(({ points }) => points);
