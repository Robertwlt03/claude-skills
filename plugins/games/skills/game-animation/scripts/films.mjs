// Turns a clip of a GLB, or the poses that an engine wrote down, into films for motion.mjs.
//
// Start:  imported by glb-check.mjs, not started itself
// Needs:  Node 22 or newer, no packages.
// An engine's list holds rows { clip, time, bones: { role or bone: [x, y, z, qx, qy, qz, qw] } };
// the four numbers of the turn may be left out. One row { rest: true, bones } shows the rest pose,
// standing on the same floor.

import { endOf, placedPoint, poseAt, size, startOf, towards, worldOf } from "./glb.mjs";
import { bonesOf, PARENTS, RATE, rootTrack, tracksOf } from "./motion.mjs";

const SLOWEST = 1 / 50; // seconds between two rows of an engine; more hides what lies between
const BOTTOM = 0.02; // of the figure's size: corners this close to the lowest one are the sole
const FEET = ["leftFoot", "rightFoot"];

const extent = (spots) => size([0, 1, 2].map((axis) => {
  const values = spots.map((spot) => spot[axis]);
  return Math.max(...values) - Math.min(...values);
}));

const countOf = (seconds) => Math.max(2, Math.round(seconds * RATE));

// ---- From a file --------------------------------------------------------------------------

function inside(nodes, index, above) {
  for (let node = index; node !== null; node = nodes[node].parent) {
    if (node === above) return true;
  }
  return false;
}

// The corners a foot stands on, from the mesh: [[bone, place in the bone's axes]]. Without a mesh
// the joints of ankle and toes stand in for them.
function soleOf(file, rest, foot, toes, figure) {
  const corners = [...file.skin()].filter(([bone]) => inside(file.nodes, bone, foot))
    .flatMap(([bone, points]) => points.map((point) => [bone, point]));
  if (corners.length === 0) {
    return toes === undefined ? null : [foot, toes].map((bone) => {
      const { spot } = rest[bone];
      return [bone, [0, 0, 0], spot[1]];
    });
  }
  const placed = corners.map(([bone, point]) => ({ bone, point,
    spot: placedPoint(rest[bone], point) }));
  const low = Math.min(...placed.map(({ spot }) => spot[1])) + BOTTOM * figure;
  const flat = placed.filter(({ spot }) => spot[1] <= low);
  const ends = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const chosen = new Set(ends.map(([x, z]) => flat.reduce((best, one) => (
    one.spot[0] * x + one.spot[2] * z > best.spot[0] * x + best.spot[2] * z ? one : best))));
  return [...chosen].map(({ bone, point }) => [bone, point, 0]);
}

export function fileFigure(file, map, figure) {
  const names = file.joints.map((index) => file.nodes[index].name);
  const known = bonesOf(names, map);
  if (!known) return null;
  const nodes = Object.fromEntries(Object.entries(known.bones).map(([role, name]) => [role,
    file.joints[names.indexOf(name)]]));
  const placed = worldOf(file, poseAt(file));
  const rest = { spots: {}, turns: {} };
  for (const [role, node] of Object.entries(nodes)) {
    rest.spots[role] = placed[node].spot;
    rest.turns[role] = placed[node].turn;
  }
  const soles = {};
  for (const role of FEET.filter((foot) => nodes[foot] !== undefined)) {
    const sole = soleOf(file, placed, nodes[role], nodes[role.replace("Foot", "Toes")], figure);
    if (sole) soles[role] = sole;
  }
  const spots = Object.values(soles).flat().map(([bone, point, lift]) => placedPoint(placed[bone],
    point)[1] - lift);
  const floor = spots.length > 0 ? Math.min(...spots) : 0;
  return { kind: known.kind, nodes, rest, soles, floor };
}

export function fileFilm(file, clip, options) {
  const { figure, size: whole, root, loop, declared, strike, travels } = options;
  const [from, to] = [startOf(clip), endOf(clip)];
  const count = countOf(to - from);
  const step = (to - from) / count;
  const poses = Array.from({ length: count + 1 }, (_, index) => poseAt(file, clip,
    from + index * step));
  const world = poses.map((pose) => worldOf(file, pose));
  const film = { loop, declared, strike, travels, step, count, size: whole };
  const quiet = (index) => {
    const legsAndHead = figure ? ["head", "leftUpperLeg", "rightUpperLeg"] : [];
    return legsAndHead.some((role) => figure.nodes[role] !== undefined
      && inside(file.nodes, index, figure.nodes[role]));
  };
  film.tracks = [rootTrack(`the root ${file.nodes[root].name}`,
    world.map((placed) => placed[root].spot), whole),
  ...file.joints.map((index) => ({ name: file.nodes[index].name, whips: !quiet(index),
    rows: [poses.map((pose) => pose[index].rotation),
      world.map((placed) => placed[index].turn)] }))];
  if (!figure) return film;
  film.rest = figure.rest;
  const over = (read) => Object.fromEntries(Object.entries(figure.nodes)
    .map(([role, node]) => [role, world.map((placed) => placed[node][read])]));
  [film.spots, film.turns] = [over("spot"), over("turn")];
  film.noSoles = "no mesh on the feet and no toe bones in the map: nothing tells where a sole is";
  if (Object.keys(figure.soles).length === 2) {
    film.soles = Object.fromEntries(Object.entries(figure.soles).map(([role, sole]) => [role,
      sole.map(([bone, point, lift]) => world.map((placed) => {
        const [x, y, z] = placedPoint(placed[bone], point);
        return [x, y - lift - figure.floor, z];
      }))]));
  }
  return film;
}

// ---- From an engine -----------------------------------------------------------------------

// Into right-handed axes with Y up, as in a GLB. Both of these engines are left-handed.
const AXES = {
  "y-up": { spot: (spot) => spot, turn: (turn) => turn }, // Godot, three.js, Roblox
  unity: { spot: ([x, y, z]) => [-x, y, z], turn: ([x, y, z, w]) => [x, -y, -z, w] },
  unreal: { spot: ([x, y, z]) => [y, z, -x], turn: ([x, y, z, w]) => [-y, -z, x, w] },
};
export const AXES_KNOWN = Object.keys(AXES).join(", ");

function readRow({ bones, ...row }, names, { spot, turn }) {
  const spots = {};
  const turns = {};
  for (const [role, name] of Object.entries(names)) {
    const value = bones[name];
    if (!value) throw new Error(`a row at ${row.time ?? "rest"} lacks the bone ${name}`);
    spots[role] = spot(value.slice(0, 3));
    if (value.length === 7) turns[role] = turn(value.slice(3));
  }
  const whole = Object.keys(turns).length === Object.keys(spots).length;
  return { ...row, spots, turns: whole ? turns : null };
}

function floorPoints(rows, rest, role) {
  const bones = [role, role.replace("Foot", "Toes")];
  return bones.map((bone) => rows.map(({ spots }) => {
    const [x, y, z] = spots[bone];
    return [x, y - rest.spots[bone][1], z];
  }));
}

// Engines step unevenly: the rows are read again at even times.
function evened(rows) {
  const from = rows[0].time;
  const whole = rows.at(-1).time - from;
  const count = countOf(whole);
  let next = 1;
  return Array.from({ length: count + 1 }, (_, index) => {
    const time = from + (whole * index) / count;
    while (next < rows.length - 1 && rows[next].time < time) next += 1;
    const [one, two] = [rows[next - 1], rows[next]];
    const share = Math.min(1, (time - one.time) / (two.time - one.time));
    const mixed = (read, turning) => Object.fromEntries(Object.keys(one[read])
      .map((role) => [role, towards(one[read][role], two[read][role], share, turning)]));
    return { spots: mixed("spots", false), turns: one.turns && two.turns && mixed("turns", true) };
  });
}

// [{ name, film } or { name, reason }], one per clip of the list
export function engineFilms(list, { map, axes, loops, once, strikes, travel }) {
  if (!AXES[axes]) throw new Error(`no axes ${axes}; known: ${AXES_KNOWN}`);
  const names = [...new Set(list.flatMap(({ bones }) => Object.keys(bones)))];
  const byRole = names.every((name) => name in PARENTS);
  const known = byRole ? { bones: Object.fromEntries(names.map((name) => [name, name])) }
    : bonesOf(names, map);
  if (!known) throw new Error("the bones of the list have unknown names; name them with --bones");
  const rows = list.map((row) => readRow(row, known.bones, AXES[axes]));
  const rest = rows.find((row) => row.rest);
  const shots = Map.groupBy(rows.filter((row) => !row.rest), ({ clip }) => clip);
  return [...shots].map(([name, found]) => {
    const sorted = found.toSorted((one, two) => one.time - two.time);
    const gap = Math.max(...sorted.slice(1).map(({ time }, index) => time - sorted[index].time));
    if (sorted.length < 4 || gap > SLOWEST) {
      const found = Number.isFinite(gap) ? `${(gap * 1000).toFixed(0)} ms between two rows`
        : "one row";
      return { name, reason: `${found}; write down every frame, at least 50 a second` };
    }
    return { name, film: engineFilm(sorted, rest, { loop: loops.includes(name),
      declared: [...loops, ...once, ...travel].includes(name),
      strike: strikes.get(name), travels: travel.includes(name) }) };
  });
}

function engineFilm(sorted, rest, kind) {
  const even = evened(sorted);
  const roles = Object.keys(even[0].spots);
  const over = (read) => Object.fromEntries(roles.map((role) => [role,
    even.map((row) => row[read][role])]));
  const spots = over("spots");
  const turns = even.every((row) => row.turns) ? over("turns") : null;
  const whole = extent(Object.values((rest ?? even[0]).spots));
  const film = { ...kind, step: (sorted.at(-1).time - sorted[0].time) / (even.length - 1),
    count: even.length - 1, size: whole, spots, turns,
    rest: turns && rest?.turns ? { spots: rest.spots, turns: rest.turns } : null,
    tracks: [rootTrack("the hips", spots.hips, whole), ...tracksOf(spots, turns)],
    noSoles: "needs a row with rest: true and the toes of both feet, or a point at their tips" };
  if (rest && FEET.every((role) => spots[role] && spots[role.replace("Foot", "Toes")])) {
    film.soles = Object.fromEntries(FEET.map((role) => [role, floorPoints(even, rest, role)]));
  }
  return film;
}
