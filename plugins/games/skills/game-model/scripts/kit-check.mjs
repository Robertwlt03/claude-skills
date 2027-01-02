// Puts the pieces of a modular kit together on their grid, as numbers: does every piece stay in
// its footprint, do the ends meet, does a ring of pieces close, do two floors stack?
//
// Start:  node kit-check.mjs <layout.json> [--report <folder>]
// Needs:  Node 22 or later, no packages, no network. Files beside it: glb.mjs, report.mjs.
//         Format of layout.json: references/kits.md. Axes as in Blender: X right, Y back, Z up.
// Writes: check-result.json and check.log into --report (default: checks/kit).
//         Exit 0 clean, 1 findings, 2 not run or incomplete.
import { dirname, join } from "node:path";

import { boundsOf, pointsOf, readModel } from "./glb.mjs";
import { clearResult, Findings, parseArguments, readJson, report, startIf } from "./report.mjs";

const ERROR = 1e-3; // share of the smallest grid step
const SIDES = ["-X", "-Y", "+X", "+Y"]; // a quarter turn to the left moves each one on by one
const HELPER = /^(UBX|UCP|USP|UCX)_|_LOD[1-9]\d*$|[-_$](convcolonly|colonly)$/i;
const isCount = (value) => Number.isInteger(value) && value > 0;
const isTriple = (value, test) => Array.isArray(value) && value.length === 3 && value.every(test);

/** Points of a piece with the low corner of its footprint at zero. */
function readPiece(name, { file, cells = [1, 1, 1], origin = "center", ends = [] }, grid, folder) {
  if (!file || !isTriple(cells, isCount) || !["center", "corner"].includes(origin)) {
    throw new Error(`piece ${name} needs a file, whole cells and the origin center or corner`);
  }
  const wrong = ends.filter((end) => !/^[+-][XYZ]$/.test(end));
  if (wrong.length) throw new Error(`piece ${name}: no such end: ${wrong.join(", ")}`);
  const footprint = grid.map((step, axis) => step * cells[axis]);
  const shift = origin === "center" ? [footprint[0] / 2, footprint[1] / 2, 0] : [0, 0, 0];
  const seen = readModel(join(folder, file)).parts.filter((part) => !HELPER.test(part.name));
  const points = seen.flatMap(pointsOf).map(([x, y, z]) => [x + shift[0], shift[1] - z, y]);
  if (!points.length) throw new Error(`piece ${name}: ${file} shows nothing`);
  return { name, cells, ends, footprint, points };
}

function footprintFaults({ name, footprint, points }, error) {
  const { low, high } = boundsOf(points);
  return ["X", "Y", "Z"].flatMap((axis, i) => {
    const over = Math.max(-low[i], high[i] - footprint[i]);
    return over > error ? [`${name} reaches ${over.toFixed(3)} over its footprint in ${axis}`] : [];
  });
}

/** A piece in the layout: its cells, and for each end the plane and the points on it. */
function place(entry, number, pieces, { grid, error }) {
  const [name, x, y, z, turn = 0] = Array.isArray(entry) ? entry : [];
  const piece = pieces.get(name);
  if (!piece || ![x, y, z].every(Number.isInteger) || ![0, 90, 180, 270].includes(turn)) {
    throw new Error(`place ${number + 1} must be [piece, x, y, z, 0|90|180|270] in whole cells`);
  }
  if (turn % 180 && grid[0] !== grid[1]) throw new Error("a grid that is not square cannot turn");
  const quarters = turn / 90;
  const [wide, deep, high] = piece.footprint;
  const turned = piece.points.map(([px, py, pz]) => [[px, py], [deep - py, px],
    [wide - px, deep - py], [py, wide - px]][quarters].concat(pz)
    .map((value, axis) => value + [x, y, z][axis] * grid[axis]));
  const cells = quarters % 2 ? [piece.cells[1], piece.cells[0], piece.cells[2]] : piece.cells;
  const size = quarters % 2 ? [deep, wide, high] : piece.footprint;
  const label = `${name} at ${x},${y},${z}`;
  const ends = piece.ends.map((end) => {
    const side = SIDES.includes(end) ? SIDES[(SIDES.indexOf(end) + quarters) % 4] : end;
    const axis = "XYZ".indexOf(side[1]);
    const low = [x, y, z][axis] * grid[axis];
    const plane = side[0] === "+" ? low + size[axis] : low;
    return { label, number, side, axis, plane,
      points: turned.filter((point) => Math.abs(point[axis] - plane) <= error) };
  });
  return { label, number, low: [x, y, z], cells, ends };
}

const overlap = (one, other, skipped = -1) => [0, 1, 2].every((axis) => axis === skipped
  || (one.low[axis] < other.low[axis] + other.cells[axis]
    && other.low[axis] < one.low[axis] + one.cells[axis]));

/** How far the two sets of points lie apart at the worst place. */
function gapBetween(one, other) {
  const far = (from, to) => Math.max(...from.map((point) =>
    Math.min(...to.map((target) => Math.hypot(...point.map((v, i) => v - target[i]))))));
  return Math.max(far(one, other), far(other, one));
}

/** Joins every end with the one that faces it. Returns the faults and who touches whom. */
function joinEnds(places, error) {
  const faults = [];
  const joined = new Set();
  for (const own of places) {
    for (const end of own.ends) {
      const where = `${end.label}, end ${end.side}`;
      const facing = places.filter((other) => other !== own && overlap(own, other, end.axis))
        .flatMap(({ ends }) => ends).filter((other) => other.axis === end.axis
          && other.side !== end.side && Math.abs(other.plane - end.plane) <= error);
      if (!end.points.length) faults.push(`${where} does not reach the edge of its footprint`);
      else if (!facing.length) faults.push(`${where} meets no other end`);
      for (const { number, label, points } of end.points.length ? facing : []) {
        if (!points.length) continue; // that end has its own finding
        const gap = gapBetween(end.points, points);
        if (gap <= error) {
          joined.add([own.number, number].sort((a, b) => a - b).concat(end.axis).join(" "));
        } else if (own.number < number) {
          faults.push(`${where} and ${label} are ${gap.toFixed(3)} apart`);
        }
      }
    }
  }
  return { faults, joined: [...joined].map((text) => text.split(" ").map(Number)) };
}

/** True when the joins, taken one by one, connect two pieces that hang together already. */
function hasRing(joined) {
  const group = new Map();
  const root = (i) => (group.has(i) ? root(group.get(i)) : i);
  return joined.some(([one, other]) => {
    const [a, b] = [root(one), root(other)];
    if (a !== b) group.set(a, b);
    return a === b;
  });
}

export function checkKit(layout, folder) {
  const { grid, pieces: list, places: entries, without = [] } = layout;
  if (!isTriple(grid, (step) => step > 0) || !list || !Array.isArray(entries) || !entries.length) {
    throw new Error("the layout needs a grid of three steps, pieces, and places");
  }
  const found = new Findings();
  const error = Math.min(...grid) * ERROR;
  const pieces = new Map(Object.entries(list).map(([name, piece]) =>
    [name, readPiece(name, piece, grid, folder)]));
  found.check("footprint", [...pieces.values()].flatMap((piece) =>
    footprintFaults(piece, error)));
  const places = entries.map((entry, number) => place(entry, number, pieces, { grid, error }));
  found.check("cells", places.flatMap((one, i) => places.slice(i + 1)
    .filter((other) => overlap(one, other))
    .map(({ label }) => `${one.label} and ${label} overlap`)));
  const { faults, joined } = joinEnds(places, error);
  if (places.some(({ ends }) => ends.length)) found.check("ends", faults);
  else found.notRun.push("ends: no piece names any");
  const isStacked = joined.some(([, , axis]) => axis === 2);
  const tests = { loop: hasRing(joined.filter(([, , axis]) => axis !== 2)), stack: isStacked };
  for (const [name, isTested] of Object.entries(tests)) {
    if (isTested) found.check(name, []);
    else if (without.includes(name)) found.notes.push(`${name}: left out by the layout`);
    else found.notRun.push(`${name}: the layout holds none that closes`);
  }
  const used = new Set(entries.map(([name]) => name));
  const idle = [...pieces.keys()].filter((name) => !used.has(name));
  if (idle.length) found.notRun.push(`never placed: ${idle.join(", ")}`);
  return found;
}

function main(args) {
  const { values: [file], flags } = parseArguments(args, { withValue: ["report"] });
  if (!file) throw new Error("usage: node kit-check.mjs <layout.json> [--report <folder>]");
  const folder = flags.report ?? join("checks", "kit");
  clearResult(folder);
  return report({ what: "kit", tool: "kit-check", file, found: checkKit(readJson(file),
    dirname(file)) }, folder);
}

startIf(import.meta.url, "kit", main);
