// Builds small GLB files for the tests: bones, clips, and if wanted a mesh on the soles.
//
// Start:  imported by the tests, not started itself
// Needs:  Node 22 or newer, no packages. Writes only the file it is told to.

import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";

export const turn = (degrees, axis = 0) => {
  const half = (degrees * Math.PI) / 360;
  return [0, 1, 2, 3].map((part) => (part === 3 ? Math.cos(half)
    : part === axis ? Math.sin(half) : 0));
};
export const along = (length, read) => Array.from({ length },
  (_, index) => read(index / (length - 1)));

// A point of the mesh per corner, held by one bone. The bones must not be turned at rest.
function addMesh(json, add, bones, soles) {
  const world = [];
  bones.forEach(([, parent, spot], index) => {
    world[index] = spot.map((value, axis) => value + (parent === null ? 0 : world[parent][axis]));
  });
  const rows = Object.entries(soles).flatMap(([name, points]) => points.map((point) => [
    bones.findIndex(([own]) => own === name), point]));
  const attributes = {
    POSITION: add(rows.map(([bone, point]) => point.map(
      (value, axis) => value + world[bone][axis])), "VEC3"),
    JOINTS_0: add(rows.map(([bone]) => [bone, 0, 0, 0]), "VEC4"),
    WEIGHTS_0: add(rows.map(() => [1, 0, 0, 0]), "VEC4") };
  json.meshes = [{ primitives: [{ attributes }] }];
  json.skins[0].inverseBindMatrices = add(world.map(([x, y, z]) => [1, 0, 0, 0, 0, 1, 0, 0,
    0, 0, 1, 0, -x, -y, -z, 1]), "MAT4");
  json.nodes.push({ name: "Body", mesh: 0, skin: 0 });
}

export function buildGlb(path, { bones, clips, times, way = "LINEAR", skin = true, soles = {},
  change = () => {} }) {
  const [parts, accessors, bufferViews] = [[], [], []];
  let length = 0;
  const add = (rows, type) => {
    const body = Buffer.from(Float32Array.from(rows.flat()).buffer);
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: body.length });
    accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126,
      count: rows.length, type });
    parts.push(body);
    length += body.length;
    return accessors.length - 1;
  };
  const nodes = bones.map(([name, , translation, more]) => ({ name, translation, ...more }));
  bones.forEach(([, parent], index) => {
    if (parent !== null) nodes[parent].children = [...(nodes[parent].children ?? []), index];
  });
  const animations = Object.entries(clips).map(([name, tracks]) => {
    const input = add(times.map((time) => [time]), "SCALAR");
    const rows = Object.entries(tracks);
    return { name: name.trim(), channels: rows.map(([bone, [path]], sampler) => ({ sampler,
      target: { node: bones.findIndex(([own]) => own === bone), path } })),
    samplers: rows.map(([, [path, values]]) => ({ input, interpolation: way,
      output: add(values, path === "rotation" ? "VEC4" : "VEC3") })) };
  });
  const json = { asset: { version: "2.0" }, nodes, animations, accessors, bufferViews,
    skins: skin ? [{ joints: bones.map((_, index) => index) }] : [],
    buffers: [{ byteLength: length }] };
  if (Object.keys(soles).length > 0) addMesh(json, add, bones, soles);
  json.buffers[0].byteLength = length;
  change(json);
  const pad = (body, fill) => Buffer.concat([body,
    Buffer.alloc((4 - (body.length % 4)) % 4, fill)]);
  const chunk = (kind, body) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(body.length);
    head.write(kind, 4, "latin1");
    return Buffer.concat([head, body]);
  };
  const body = Buffer.concat([chunk("JSON", pad(Buffer.from(JSON.stringify(json)), " ")),
    chunk("BIN\0", pad(Buffer.concat(parts), 0))]);
  const head = Buffer.from("glTF\0\0\0\0\0\0\0\0", "latin1");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + body.length, 8);
  writeFileSync(path, Buffer.concat([head, body]));
  return path;
}
