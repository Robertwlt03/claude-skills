// The free ground on each floor: what stands on it, and into which parts walls divide it.
//
// Start:  not started alone; links.mjs, leaks.mjs and reach.mjs use it.
// Needs:  the level as reach.mjs has read it. Reads and writes no files.
//
// How:    the body shrinks to a point and every box grows by half a body instead. Two spots belong
//         together when a line, or a chain of lines past the corners of boxes, joins them.

import { corners, crossing, edges, isOver, onEdge, spots } from "./geometry.mjs";

const HAIR = 1e-3; // of the body: an opening exactly as wide as the body lets it through
const ENDLESS = 1e7; // in 2D nobody walks around a wall

export const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** A spot moved a hair toward the middle of its box. */
export const inset = ([x, z], [cx, , cz]) => [x + (cx - x) * 1e-4, z + (cz - z) * 1e-4];

/** The spot of a shape that is nearest to a point; the point itself when it is inside. */
export function nearestOn(shape, point) {
  if (isOver(point, shape, 0)) return point;
  return edges(shape).map((edge) => onEdge(point, edge))
    .reduce((a, b) => (distance(b, point) < distance(a, point) ? b : a));
}

/** A box made wider on both sides together by `more`; endlessly deep in 2D. */
export function grow(level, box, more) {
  const [width, height, depth] = box.size;
  return { ...box, size: [width + more, height, level.flat ? ENDLESS : depth + more] };
}

/** A box as an obstacle for a body `wide`: `grown`, and `ends`, the spots just past its corners. */
export function obstacle(level, box, wide) {
  const around = grow(level, box, wide * (1 - HAIR / 2));
  const grown = grow(level, box, wide * (1 - HAIR));
  const [x, , z] = box.at;
  const ends = level.flat ? [-1, 1].map((side) => [x + (side * around.size[0]) / 2, z])
    : corners(around);
  return { box, grown, ends, shape: corners(grown), around: corners(around),
    top: box.at[1], under: box.at[1] - box.size[1] };
}

/** The first two of the named boxes, for a message. */
export const namesOf = (walls) => [...new Set(walls.map(({ box }) => box.where))]
  .slice(0, 2).join(" and ");

const stored = new WeakMap(); // per level, so that every link finds the floors already divided
function once(level, name, make) {
  if (!stored.has(level)) stored.set(level, new Map());
  const known = stored.get(level);
  if (!known.has(name)) known.set(name, make());
  return known.get(name);
}

export const obstacles = (level, wide) => once(level, `all ${wide}`, () =>
  [...level.nodes.values(), ...level.blocks].filter((box) => !box.through)
    .map((box) => obstacle(level, box, wide)));

/** True when nothing of `walls` cuts the line from p to q, seen from above. */
export const clear = (p, q, walls) => !walls.some(({ grown }) =>
  crossing([p[0], 0, p[1]], [q[0], 0, q[1]], grown, [0, 2]));

const covers = (wall, spot) => isOver(spot, wall.shape, 0);

// Two shapes lie apart when the circles around them do: a quick first look.
const beside = (a, b) => Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2])
  > (Math.hypot(a.size[0], a.size[2]) + Math.hypot(b.size[0], b.size[2])) / 2;

/** The parts of a floor for a body `wide`: spots in `parts`, the one around its middle first. */
export function groundOf(level, node, wide) {
  return once(level, `${node.id} ${wide}`, () => {
    const { move } = level;
    const height = node.at[1];
    const walls = obstacles(level, wide).filter((wall) => wall.box !== node
      && wall.top > height + move.step + 0.01 && wall.under < height + move.bodyHeight - 1e-6
      && (level.flat || !beside(wall.grown, node)));
    const middle = [node.at[0], node.at[2]];
    const shape = corners(node);
    const all = [middle, ...spots(node).map((spot) => inset(spot, node.at)),
      ...walls.flatMap((wall) => wall.ends).filter((end) => isOver(end, shape, 0))];
    const left = new Set((walls.length ? all : [middle])
      .filter((spot) => !walls.some((wall) => covers(wall, spot)))
      .sort((a, b) => distance(a, middle) - distance(b, middle)));
    const parts = [];
    while (left.size) {
      const part = [left.values().next().value];
      left.delete(part[0]);
      for (const spot of part) { // grows while it is read
        const next = [...left].filter((other) => clear(spot, other, walls));
        next.forEach((other) => left.delete(other));
        part.push(...next);
      }
      parts.push(part);
    }
    return { walls, parts };
  });
}

/** In which part of a floor a spot lies, or -1. `except` is the box one is about to step onto. */
export function partAt(level, node, spot, { wide, except }) {
  const { walls, parts } = groundOf(level, node, wide);
  if (!walls.length) return 0;
  const over = walls.filter((wall) => covers(wall, spot));
  if (over.some((wall) => wall.box !== except)) return -1;
  const shape = corners(node);
  const out = over.length ? edges(over[0].around).map((edge) => onEdge(spot, edge))
    .filter((aside) => isOver(aside, shape, 0) && !walls.some((wall) => covers(wall, aside)))
    .sort((a, b) => distance(a, spot) - distance(b, spot))[0] : spot;
  const rest = out ? walls : walls.filter((wall) => wall.box !== except);
  const near = parts.flatMap((part, i) => part.map((other) => [distance(other, spot), i, other]))
    .sort((a, b) => a[0] - b[0]);
  return near.find(([, , other]) => clear(out ?? spot, other, rest))?.[1] ?? -1;
}
