// Looks for ways to places that are meant to stay out of reach: behind a wall, on a roof, past a
// locked region. It ignores the planned links and tries every surface with the strongest character.
//
// Start:  not started alone; reach.mjs check uses it when a node has "offLimits": true.
// Needs:  the level as reach.mjs has read it. Reads and writes no files.
//
// How:    spots on every floor, platform and block top are joined where the character can walk or
//         jump between them, around the ends of walls as well. Walls too high to climb are closed.

import { clear, distance, grow, inset, nearestOn } from "./floors.mjs";
import { clearance, corners, edges, gapBetween, isOver, onEdge } from "./geometry.mjs";
import { n } from "./level-fields.mjs";
import { leapHeight, leapReach, strongestOf } from "./movement.mjs";

const STRUCTURES = new Set(["door", "corridor", "ramp", "stairs", "other"]);
const SQUEEZE = 0.25; // judgment: a passage half a body wide still lets the character through
const MOST_SPOTS = 6000; // above this the search would take minutes

// A box as an obstacle: wider by what a body needs to squeeze past.
function obstacle(level, box, move) {
  const more = 2 * SQUEEZE * move.bodyWidth;
  const grown = grow(level, box, more);
  const around = { ...grown, size: grown.size.map((side) => side * 1.001 + 1e-3) };
  return { box, grown, around, shape: corners(grown), ends: level.flat ? [] : corners(around),
    top: box.at[1], under: box.at[1] - box.size[1] };
}

function grid(shape) { // five by five, the rim included
  const [a, b, , d] = shape;
  const share = [0, 0.25, 0.5, 0.75, 1];
  return share.flatMap((u) => share.map((v) => [0, 1]
    .map((k) => a[k] + u * (b[k] - a[k]) + v * (d[k] - a[k]))));
}

// Spots on one box: a grid, what is nearest to the things around it, and the feet of the walls.
function spotsOn(box, { near, standing, body }) {
  const shape = corners(box);
  const marks = [box, ...near.map((wall) => wall.box)]
    .flatMap((other) => [[other.at[0], other.at[2]], ...corners(other)]);
  const feet = standing.flatMap((wall) => edges(corners(wall.around))
    .flatMap((edge) => marks.map((mark) => onEdge(mark, edge))))
    .filter((spot) => isOver(spot, shape, 0));
  const beside = [...marks, ...near.flatMap((wall) => wall.ends)]
    .map((mark) => nearestOn(shape, mark));
  const name = (spot) => spot.map((v) => Math.round((v / body) * 20)).join();
  return [...new Map([...beside, ...feet, ...grid(shape)].map((spot) => inset(spot, box.at))
    .map((spot) => [name(spot), spot])).values()]
    .filter((spot) => !standing.some((wall) => isOver(spot, wall.shape, 0)));
}

// Everything one can stand on, with the spots that matter for getting on, off and around things.
function surfacesOf(level, move) {
  const boxes = [...level.nodes.values(), ...level.blocks];
  const walls = boxes.map((box) => obstacle(level, box, move));
  const wide = leapReach(move, -leapHeight(move)) + 2 * move.bodyWidth;
  const room = { ...level, move };
  const surfaces = boxes.map((box, i) => {
    const height = box.at[1];
    const near = walls.filter((wall, k) => k !== i && gapBetween(wall.box, box) <= wide);
    const standing = near.filter((wall) => !wall.box.through
      && wall.top > height + move.step + 0.01 && wall.under < height + move.bodyHeight);
    const places = spotsOn(box, { near, standing, body: move.bodyWidth });
    const headroom = Math.max(0, ...places.map((spot) => clearance(room, box, spot, null)));
    return { box, height, headroom, spots: headroom ? places : [] };
  });
  return { surfaces, walls };
}

const shuts = (wall, from, to, height, move) => !wall.box.through
  && wall.box !== from.box && wall.box !== to.box && wall.top > from.height + height
  && wall.under < Math.min(from.height, to.height) + move.bodyHeight;

// A way from p to q no longer than `limit`, straight or past one or two ends of walls.
function joins(p, q, walls, limit, turns = 2) {
  if (distance(p, q) > limit) return false;
  if (clear(p, q, walls)) return true;
  return turns > 0 && walls.flatMap((wall) => wall.ends).some((end) => {
    const rest = limit - distance(p, end);
    return rest >= distance(end, q) && clear(p, end, walls)
      && joins(end, q, walls, rest, turns - 1);
  });
}

// What lies between two surfaces for this character, or null when the jump is too high.
function passage(from, to, walls, move, luck) {
  const height = leapHeight(move, from.headroom) + luck.height;
  const rise = to.height - from.height;
  if (from !== to && rise > height + 1e-9) return null;
  const reached = leapReach(move, Math.min(rise, height - luck.height), from.headroom) ?? 0;
  return { limit: reached + luck.width, walks: from === to,
    walls: walls.filter((wall) => shuts(wall, from, to, height, move)) };
}

// Ramps, doors and lifts are no boxes: whoever gets to one end gets to the other.
function carried(level, from, to) {
  if (!to.spots.length) return [];
  const links = level.links.filter((link) => STRUCTURES.has(link.kind)
    && ((link.from === from.box && link.to === to.box)
      || (link.twoWay && link.to === from.box && link.from === to.box)));
  if (!links.length) return [];
  const [x, , z] = from.box.at;
  const aim = nearestOn(corners(to.box), [x, z]);
  return [to.spots.reduce((a, b) => (distance(b, aim) < distance(a, aim) ? b : a))];
}

function spread(level, { surfaces, walls }, move, luck) {
  const start = surfaces.find(({ box }) => box.id === level.start && level.nodes.has(box.id));
  const open = new Map(surfaces.map((surface) => [surface, new Set(surface.spots)]));
  const passages = new Map();
  const between = (from, to) => {
    const name = surfaces.indexOf(from) * surfaces.length + surfaces.indexOf(to);
    if (!passages.has(name)) passages.set(name, passage(from, to, walls, move, luck));
    return passages.get(name);
  };
  const first = start.spots[Math.floor(start.spots.length / 2)];
  const queue = first ? [{ surface: start, spot: first, back: null }] : [];
  open.get(start).delete(first);
  const found = new Map();
  for (const step of queue) { // grows while it is read
    const { surface, spot } = step;
    if (!found.has(surface)) found.set(surface, step);
    const fresh = found.get(surface) === step;
    for (const to of surfaces.filter((other) => open.get(other).size)) {
      const way = between(surface, to);
      const left = open.get(to);
      const next = way ? [...left].filter((q) => (way.walks && clear(spot, q, way.walls))
        || joins(spot, q, way.walls, way.limit)) : [];
      const lifted = fresh ? carried(level, surface, to).filter((q) => left.has(q)) : [];
      for (const q of new Set([...next, ...lifted])) {
        left.delete(q);
        queue.push({ surface: to, spot: q, back: step });
      }
    }
  }
  return found;
}

function routeTo(step) {
  const names = [];
  for (let at = step; at; at = at.back) {
    const name = at.surface.box.id ?? at.surface.box.where;
    if (names[0] !== name) names.unshift(name);
  }
  return names.join(" -> ");
}

/** Findings of kind "leak", reasons why it could not be checked, and notes for the output. */
export function checkLeaks(level) {
  const closed = [...level.nodes.values()].filter((node) => node.offLimits);
  if (!closed.length) {
    const notes = level.strongest ? ['"strongest" is not used: no node has "offLimits".'] : [];
    return { findings: [], notRun: [], notes };
  }
  const move = strongestOf(level, level.move);
  const world = surfacesOf(level, move);
  const total = world.surfaces.reduce((sum, { spots }) => sum + spots.length, 0);
  if (total > MOST_SPOTS) {
    const text = `off-limits places: ${total} spots, at most ${MOST_SPOTS}; `
      + "check a part of the level";
    return { findings: [], notRun: [text], notes: [] };
  }
  const sure = spread(level, world, move, { height: 0, width: 0 });
  const isIn = (found, node) => [...found.keys()].find(({ box }) => box === node);
  const lucky = closed.every((node) => isIn(sure, node)) ? sure
    : spread(level, world, move, { height: move.step, width: move.bodyWidth / 2 });
  const findings = closed.filter((node) => isIn(lucky, node)).map((node) => {
    const certain = isIn(sure, node);
    const route = routeTo((certain ? sure : lucky).get(isIn(lucky, node)));
    const how = certain ? "" : ", only by catching an edge with the rim of the body";
    return { kind: "leak", where: node.where, accepted: node.accept?.leak,
      text: `off limits, but within reach: ${route}${how}` };
  });
  const who = level.strongest ? "the strongest character"
    : 'the normal character, because no "strongest" is given';
  const notes = [`Off-limits places were tried with ${who}: ${n(leapHeight(move))} high, `
    + `${n(leapReach(move, 0))} far; only nodes and blocks of this file count as walls.`];
  return { findings, notRun: [], notes };
}
