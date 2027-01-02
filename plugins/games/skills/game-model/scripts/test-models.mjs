// Writes small .glb files for the tests, so that no Blender and no stored model is needed.
import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";

const SQUARE = [[0, 1, 2], [0, 2, 3]];

/** Width and height are all that a PNG's head tells; the checks read no more than that. */
export function pngHead(width, height) {
  const bytes = Buffer.alloc(32);
  bytes.writeUInt32BE(0x89504e47, 0);
  bytes.writeUInt32BE(0x0d0a1a0a, 4);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12, "latin1");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

/** A box with four points of its own per side, as an exporter writes flat shading. `uvOf` gets the
 *  side (0 to 5) and the corner as shares of the side. */
export function box(low, high, { uvOf, smooth = false, skip = [] } = {}) {
  const points = [];
  const normals = [];
  const uvs = [];
  const triangles = [];
  const middle = low.map((value, i) => (value + high[i]) / 2);
  for (let side = 0; side < 6; side += 1) {
    if (skip.includes(side)) continue;
    const axis = side % 3;
    const isHigh = side > 2;
    const [u, v] = isHigh ? [(axis + 1) % 3, (axis + 2) % 3] : [(axis + 2) % 3, (axis + 1) % 3];
    const first = points.length;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const point = [];
      point[axis] = isHigh ? high[axis] : low[axis];
      point[u] = a ? high[u] : low[u];
      point[v] = b ? high[v] : low[v];
      points.push(point);
      const flat = [0, 1, 2].map((i) => (i === axis ? (isHigh ? 1 : -1) : 0));
      const outward = point.map((value, i) => value - middle[i]);
      const length = Math.hypot(...outward);
      normals.push(smooth ? outward.map((value) => value / length) : flat);
      if (uvOf) uvs.push(uvOf(side, a, b));
    }
    triangles.push(...SQUARE.map((corners) => corners.map((i) => i + first)));
  }
  return { points, normals, uvs: uvOf ? uvs : null, triangles };
}

/**
 * @param {string} file
 * @param {{parts: {name: string, mesh: object, material?: number, node?: object}[],
 *   materials?: object[], pictures?: Buffer[], more?: (add: Function) => object}} model
 */
export function writeGlb(file, { parts, materials = [{ name: "Paint" }], pictures = [], more }) {
  const chunks = [];
  const json = { asset: { version: "2.0" }, scene: 0, bufferViews: [], accessors: [], meshes: [],
    materials };
  let length = 0;
  const addView = (bytes) => {
    const padded = Buffer.concat([bytes, Buffer.alloc(-bytes.length & 3)]);
    json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
    chunks.push(padded);
    length += padded.length;
    return json.bufferViews.length - 1;
  };
  const add = (rows, type, componentType = 5126) => {
    const values = rows.flat();
    const numbers = componentType === 5126 ? new Float32Array(values) : new Uint16Array(values);
    json.accessors.push({ bufferView: addView(Buffer.from(numbers.buffer)), componentType, type,
      count: rows.length });
    return json.accessors.length - 1;
  };
  json.nodes = parts.map(({ name, mesh, material = 0, node = {} }) => {
    const { points, normals, uvs, triangles, joints, weights } = mesh;
    const attributes = { POSITION: add(points, "VEC3"), NORMAL: add(normals, "VEC3"),
      ...(uvs ? { TEXCOORD_0: add(uvs, "VEC2") } : {}),
      ...(joints ? { JOINTS_0: add(joints, "VEC4", 5123), WEIGHTS_0: add(weights, "VEC4") } : {}) };
    json.meshes.push({ name, primitives: [{ attributes, material,
      indices: add(triangles.flat(), "SCALAR", 5123) }] });
    return { name, mesh: json.meshes.length - 1, ...node };
  });
  json.images = pictures.map((bytes) => ({ bufferView: addView(bytes), mimeType: "image/png" }));
  json.textures = pictures.map((_, source) => ({ source }));
  const { nodes = [], ...extra } = more?.(add) ?? {};
  json.nodes.push(...nodes);
  Object.assign(json, extra, { scenes: [{ nodes: json.nodes.map((_, i) => i) }],
    buffers: [{ byteLength: length }] });
  const text = Buffer.from(JSON.stringify(json));
  const padded = Buffer.concat([text, Buffer.alloc(-text.length & 3, " ")]);
  const head = Buffer.alloc(20);
  const between = Buffer.alloc(8);
  [0x46546c67, 2, 28 + padded.length + length, padded.length, 0x4e4f534a]
    .forEach((value, i) => head.writeUInt32LE(value, i * 4));
  between.writeUInt32LE(length, 0);
  between.writeUInt32LE(0x004e4942, 4);
  writeFileSync(file, Buffer.concat([head, padded, between, ...chunks]));
  return file;
}
