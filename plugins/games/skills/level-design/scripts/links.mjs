// Checks one link of a level: can this body jump, walk, climb or drop from one floor to the other,
// and is the way free? Every box of the file counts as a wall.
//
// Start:  not started alone; reach.mjs uses it.
// Needs:  the level as reach.mjs has read it. Reads and writes no files.
//
// Every check returns `found`, a list of { kind, text }, `joins`, the parts of the two floors the
// link connects, and `open`, what could not be decided.

import { flies } from "./flight.mjs";
import { distance, groundOf, namesOf, nearestOn, obstacles, partAt } from "./floors.mjs";
import { clearance, corners, crossing, edges, gapBetween, isOver, onEdge, spots }
  from "./geometry.mjs";
import { fail, n } from "./level-fields.mjs";
import { apexUnder, fallTime, lateReach, reach } from "./movement.mjs";

const SLIM = 0.5; // of the body: what is narrower lets nobody through, what is wider may
const STEPS = 4; // per body width along a ramp, so that no thin wall lies between two of them
const TOUCH = 0.01; // floors this close count as touching

// `used` is the share of the limit; `kind` is null when the jump is fine.
function judgeJump(move, limits, { gap, rise, headroom }) {
  const plain = reach(move, rise, headroom);
  const late = lateReach(move, rise, headroom);
  const apex = apexUnder(move, headroom);
  if (headroom <= move.bodyHeight) {
    const text = "no room to jump: something is right above the take-off";
    return { used: Infinity, kind: "impossible", text };
  }
  const roof = apex < move.apex ? ` under a ceiling ${n(headroom)} above` : "";
  if (plain === null) {
    const text = `rise ${n(rise)}, but a jump gets ${n(Math.max(apex, 0))} high${roof}`;
    return { used: Infinity, kind: "impossible", text };
  }
  if (gap > late) {
    const text = `gap ${n(gap)} at rise ${n(rise)}, but the reach is ${n(late)}${roof}`;
    return { used: Infinity, kind: "impossible", text };
  }
  const used = Math.max(gap / plain, rise / apex);
  const share = `gap ${n(gap)} of ${n(plain)}, rise ${n(rise)} of ${n(apex)}${roof}`;
  if (gap > plain) return { used, kind: "tight", text: `${share}: works only with coyote time` };
  const fine = used <= limits.tight && used >= limits.easy;
  const kind = used > limits.tight ? "tight" : "easy";
  return { used, kind: fine ? null : kind, text: `${share}: ${n(used * 100)} % of the limit` };
}

// ---- What lies between two floors

// Boxes close enough to matter for this link, as obstacles for a body `wide`.
function between(level, { from, to }, wide) {
  const { move } = level;
  const room = 2 * move.bodyWidth + reach(move, -move.apex);
  const range = (points, k) => [Math.min(...points.map((p) => p[k])),
    Math.max(...points.map((p) => p[k]))];
  const field = [0, 1].map((k) => range([from, to].flatMap(corners), k));
  return obstacles(level, wide).filter(({ box, shape }) => box !== from && box !== to
    && field.every(([low, high], k) => {
      const [first, last] = range(shape, k);
      return first <= high + room && last >= low - room;
    }));
}

// Lines from one floor to the other worth trying: from the rim, from all over the floor, and past
// the ends of everything that stands around.
function linesOf(level, { from, to }) {
  const walls = [1, SLIM].flatMap((share) =>
    between(level, { from, to }, share * level.move.bodyWidth));
  const [start, goal] = [corners(from), corners(to)];
  const near = edges(start).flatMap((edge) => goal.map((corner) => onEdge(corner, edge)));
  const ends = walls.flatMap((wall) => wall.ends);
  const marks = [...ends, ...(walls.length ? spots(to) : [])].map((mark) => nearestOn(goal, mark));
  const straight = [...near, ...spots(from), ...ends.map((end) => nearestOn(start, end))]
    .map((spot) => [spot, nearestOn(goal, spot)]);
  return [...straight, ...marks.map((mark) => [nearestOn(start, mark), mark])]
    .map(([p, q]) => ({ p, q, gap: distance(p, q) })).sort((a, b) => a.gap - b.gap);
}

// The parts of both floors a line connects, or null when a box stands on one of its ends.
function partsOf(level, { from, to }, { p, q }, wide) {
  const first = partAt(level, from, p, { wide, except: to });
  const last = first < 0 ? -1 : partAt(level, to, q, { wide, except: from });
  return last < 0 ? null : [first, last];
}

// Every pair of floor parts that one of the lines connects, with the first line that does it.
function connected(level, link, { lines, wide, passes }) {
  const most = groundOf(level, link.from, wide).parts.length
    * groundOf(level, link.to, wide).parts.length;
  const found = new Map();
  for (const line of lines) {
    if (found.size === most) break;
    const pair = partsOf(level, link, line, wide);
    if (pair && !found.has(pair.join()) && passes(line)) found.set(pair.join(), { ...line, pair });
  }
  return [...found.values()];
}

// Parts for the full body that lie nearest to the ends of a line only a slim one can use.
const nearby = (level, { from, to }, { p, q }) => [[from, p], [to, q]].map(([node, spot]) => {
  const { parts } = groundOf(level, node, level.move.bodyWidth);
  const gaps = parts.map((part) => Math.min(...part.map((other) => distance(other, spot))));
  return Math.max(0, gaps.indexOf(Math.min(...gaps)));
});

// The boxes across the shortest of the lines, for the message.
function across(walls, [line], height) {
  const hit = walls.filter(({ grown, top }) => top > height
    && crossing([line.p[0], 0, line.p[1]], [line.q[0], 0, line.q[1]], grown, [0, 2]));
  return namesOf(hit.length ? hit : walls) || "what stands on the floor";
}

const good = (joined, found = []) => ({ found, joins: joined.map(({ pair }) => pair), open: [] });
const bad = (text, kind = "impossible") => ({ found: [{ kind, text }], joins: [], open: [] });
// The slim way exists only for a body half as wide: the link counts, but not without a finding.
const narrow = (level, link, line, who) => ({ open: [], joins: [nearby(level, link, line)],
  found: [{ kind: "width",
    text: `${who} leaves less room than the body is wide, ${n(level.move.bodyWidth)}` }] });

// ---- Through the air

const weaker = (move, share) => ({ ...move, speed: move.speed * share,
  jumpSpeed: move.jumpSpeed * Math.sqrt(share) });

// Ways around one or two corners of a box.
const bends = ({ ends }) => ends.flatMap((a) => [[a], ...ends.filter((b) => b !== a)
  .map((b) => [a, b])]);

// Tries the lines with the full body, then curves around what is in the way, then a slim body.
function throughAir(level, link, lines, { move, jumps = true }) {
  const { from, to } = link;
  const [rise, full] = [to.at[1] - from.at[1], move.bodyWidth];
  const attempt = (wide, tried, speed = move) => {
    const boxes = between(level, link, wide);
    return connected(level, link, { lines: tried, wide, passes: ({ p, q, way = [] }) =>
      flies([p, ...way, q], { boxes, move: speed, height: move.bodyHeight, rise, jumps }) });
  };
  const joined = attempt(full, lines);
  const walls = between(level, link, full);
  if (joined.length) return { ...good(joined), joined, walls, attempt };
  const who = across(walls, lines, Math.min(from.at[1], to.at[1]));
  const round = attempt(full, walls.flatMap(bends).map((way) => ({ way,
    p: nearestOn(corners(from), way[0]), q: nearestOn(corners(to), way.at(-1)) })));
  if (round.length) {
    return { ...good(round), open: [`${link.where}: ${who} is in the way, and only a curve in the `
      + "air gets around it. Try it in play, or move one of them"] };
  }
  const slim = attempt(SLIM * full, lines);
  return slim.length ? narrow(level, link, slim[0], who)
    : bad(`${who} is in the way, over it, under it and beside it`);
}

function checkJump(level, link) {
  const { move, limits } = level;
  const { from, to } = link;
  const rise = to.at[1] - from.at[1];
  const judged = linesOf(level, link).map((line) => {
    const headroom = Math.min(link.headroom ?? Infinity, clearance(level, from, line.p, to));
    return { ...line, ...judgeJump(move, limits, { gap: line.gap, rise, headroom }) };
  }).sort((a, b) => a.used - b.used || a.gap - b.gap);
  const lines = judged.filter(({ kind }) => kind !== "impossible");
  if (!lines.length) return bad(judged[0].text);
  const result = throughAir(level, link, lines, { move });
  const { joined = [], walls, attempt } = result;
  const found = [...result.found, ...joined.filter(({ kind }) => kind)
    .map(({ kind, text }) => ({ kind, text }))];
  // Less speed and height would still do without the boxes, but not past them: a close shave.
  const less = weaker(move, limits.tight);
  const alone = ({ p, q }) =>
    flies([p, q], { boxes: [], move: less, height: move.bodyHeight, rise });
  if (joined.length && walls.length && !found.length && joined.some(alone)
    && !attempt(move.bodyWidth, lines, less).length) {
    const who = across(walls, joined, from.at[1]);
    found.push({ kind: "tight", text: `gets past ${who} only with more than `
      + `${n(limits.tight * 100)} % of the jump` });
  }
  const landing = Math.min(to.size[0], level.flat ? Infinity : to.size[2]);
  if (landing < move.bodyWidth / 2) {
    const text = `landing ${n(landing)} wide, half a body is ${n(move.bodyWidth / 2)}`;
    found.push({ kind: "landing", text });
  }
  return { ...result, found };
}

function checkDrop(level, link) {
  const { limits, move } = level;
  const { from, to } = link;
  const depth = from.at[1] - to.at[1];
  if (depth <= 0) return bad(`a drop that goes up by ${n(-depth)}`);
  // A jump measured shorter than calculated means less speed in the air, here as well.
  const slow = { ...move, airShare: Math.min(1, move.airShare) };
  const [gap, carry] = [gapBetween(from, to), move.speed * slow.airShare * fallTime(move, depth)];
  if (gap > carry) return bad(`gap ${n(gap)}, walking off carries ${n(carry)}`);
  const lines = linesOf(level, link);
  const stepped = throughAir(level, link, lines.filter((line) => line.gap <= carry),
    { move: slow, jumps: false });
  const hopped = stepped.joins.length ? stepped : throughAir(level, link, lines, { move: slow });
  const { found } = hopped;
  if (depth <= (limits.maxDrop ?? Infinity)) return hopped;
  const text = `falls ${n(depth)}, allowed are ${n(limits.maxDrop)}`;
  return { ...hopped, found: [...found, { kind: "drop", text }] };
}

// ---- On foot

// The part of `shape` that lies over the other one: cut along each of its edges.
function overlap(shape, other) {
  const [[ax, az], [bx, bz], [cx, cz]] = other;
  const turn = Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
  return edges(other).reduce((left, [[px, pz], [qx, qz]]) => {
    const side = ([x, z]) => turn * ((qx - px) * (z - pz) - (qz - pz) * (x - px));
    return edges(left).flatMap(([a, b]) => {
      const [one, two] = [side(a), side(b)];
      const cut = a.map((v, k) => v + ((b[k] - v) * one) / (one - two));
      return [...(one >= 0 ? [a] : []), ...(one * two < 0 ? [cut] : [])];
    });
  }, shape);
}

// Where two floors touch: the longest line on it, and spots on it that could be walked over.
function seamOf(level, { from, to }, walls) {
  const wider = { ...from, size: from.size.map((side) => side + 2 * TOUCH) };
  const shape = overlap(corners(wider), corners(to));
  const pairs = shape.flatMap((a) => shape.map((b) => [a, b]));
  const [a, b] = pairs.reduce((one, two) => (distance(...two) > distance(...one) ? two : one));
  const along = (u) => a.map((v, k) => v + u * (b[k] - v));
  const middle = [0, 1].map((k) => shape.reduce((sum, p) => sum + p[k], 0) / shape.length);
  const inward = shape.flatMap((p) => [0.5, 0.95].map((u) => middle
    .map((v, k) => v + u * (p[k] - v))));
  const line = [a, b];
  const all = [middle, ...Array.from({ length: 9 }, (_, i) => along(i / 8)), ...inward,
    ...walls.flatMap((wall) => wall.ends).flatMap((end) => [nearestOn(shape, end),
      onEdge(end, line)])];
  return { line, length: level.flat ? Infinity : distance(a, b), spots: all };
}

function checkWalk(level, link) {
  const { move } = level;
  const { from, to } = link;
  const [gap, rise] = [gapBetween(from, to), Math.abs(to.at[1] - from.at[1])];
  if (gap > TOUCH) return bad(`walkway has a hole of ${n(gap)}`);
  if (rise > move.step + 0.01) {
    return bad(`ledge of ${n(rise)}, the character steps up ${n(move.step)}: add a ramp`);
  }
  const attempt = (wide) => {
    const walls = between(level, link, wide);
    const seam = seamOf(level, link, walls);
    const room = level.flat ? 0 : (wide * (1 - TOUCH)) / 2;
    const lines = seam.spots.filter((spot) => seam.line.every((end) => distance(end, spot) >= room))
      .map((spot) => ({ p: spot, q: spot }));
    return { walls, seam, joined: connected(level, link, { lines, wide, passes: () => true }) };
  };
  const { walls, seam, joined } = attempt(move.bodyWidth);
  if (joined.length) return good(joined);
  const touching = seam.length < move.bodyWidth * (1 - TOUCH);
  const slim = attempt(SLIM * move.bodyWidth).joined;
  const who = touching ? `the edge both floors share, ${n(seam.length)} long,`
    : across(walls, [{ p: seam.line[0], q: seam.line[1] }], from.at[1] + move.step);
  if (slim.length) return narrow(level, link, slim[0], who);
  if (touching && seam.length < SLIM * move.bodyWidth) {
    const shared = seam.length > 2 * TOUCH ? `share only ${n(seam.length)} of an edge`
      : "touch only at a corner";
    return bad(`the floors ${shared}, the body is ${n(move.bodyWidth)} wide`);
  }
  const jumped = throughAir(level, link, linesOf(level, link), { move }).joins.length;
  const hint = jumped ? ": only a jump gets past it, so make it one or open the way" : "";
  return bad(`${who} stands across the way${hint}`);
}

// Is there a spot on the seam where the stated opening is really free, one body before and behind?
function isOpen(level, link, room) {
  const { from, to, width, height } = link;
  const floor = Math.max(from.at[1], to.at[1]);
  const walls = between(level, link, width).filter(({ top, under }) =>
    top > floor + level.move.step + 0.01 && under < floor + height - 1e-6);
  const { line: [a, b], spots: seam } = seamOf(level, link, walls);
  const long = distance(a, b) || 1;
  const way = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
  const ways = level.flat ? [[1, 0]] : [way, [way[1], -way[0]]];
  return ways.some((to2) => seam.some((spot) => {
    const [p, q] = [-room, room].map((far) => spot.map((v, k) => v + far * to2[k]));
    return !walls.some(({ grown }) => crossing([p[0], 0, p[1]], [q[0], 0, q[1]], grown, [0, 2]));
  }));
}

function checkOpening(level, link) {
  const { limits, move } = level;
  if (!(link.width > 0) || !(link.height > 0)) fail(`${link.where} needs "width" and "height"`);
  const need = link.traffic === "single" ? limits.single : limits.meet;
  const result = checkWalk(level, link);
  const found = [...result.found];
  if (link.width < need) {
    const use = link.traffic === "single" ? "single file" : "players meeting";
    found.push({ kind: "width", text: `${n(link.width)} wide, ${use} needs ${n(need)}` });
  }
  if (link.height < limits.doorHeight) {
    found.push({ kind: "height", text: `${n(link.height)} high, needs ${n(limits.doorHeight)}` });
  }
  if (!found.length && !isOpen(level, link, move.bodyWidth)) {
    found.push({ kind: "width", text: "the blocks around it leave less than the stated "
      + `${n(link.width)} x ${n(link.height)}` });
  }
  return { ...result, found };
}

// What the numbers of a ramp say, before looking at what stands around it.
function slopeOf({ move, limits }, { from, to, ...link }) {
  const gap = gapBetween(from, to);
  const run = link.run ?? gap;
  if (run < gap - 0.01) {
    const text = `${n(run)} long, but the gap is ${n(gap)}`;
    return [{ kind: "impossible", text }];
  }
  const lower = from.at[1] < to.at[1] ? from : to; // a long slope starts on the lower floor
  const room = gap + Math.hypot(lower.size[0], lower.size[2]);
  if (run > room + 0.01) {
    const text = `${n(run)} long, but gap and lower floor together give ${n(room)}`;
    return [{ kind: "impossible", text }];
  }
  const angle = (Math.atan2(Math.abs(to.at[1] - from.at[1]), run) * 180) / Math.PI;
  if (angle > move.maxSlope) {
    const text = `slope ${n(angle)} degrees, the character climbs ${n(move.maxSlope)}`;
    return [{ kind: "impossible", text }];
  }
  if (angle <= limits.comfortSlope) return [];
  const text = `slope ${n(angle)} degrees, comfortable up to ${n(limits.comfortSlope)}`;
  return [{ kind: "steep", text }];
}

// Straight ramps from the rim of the upper floor down to the lower one, `run` long.
function rampsOf(level, { from, to, run }, walls) {
  const [upper, lower] = from.at[1] > to.at[1] ? [from, to] : [to, from];
  const [high, low] = [corners(upper), corners(lower)];
  const long = run ?? gapBetween(from, to);
  const ends = walls.flatMap((wall) => wall.ends).map((end) => nearestOn(high, end));
  const rim = [...edges(high).flatMap(([a, b]) => [0.05, 0.25, 0.5, 0.75, 0.95].map((u) =>
    a.map((v, k) => v + u * (b[k] - v)))),
  ...low.map((corner) => nearestOn(high, corner)), ...ends];
  return rim.flatMap((spot) => {
    const first = nearestOn(low, spot);
    const gap = distance(spot, first);
    const [x, , z] = upper.at;
    const outward = edges(high).filter((edge) => distance(onEdge(spot, edge), spot) < 1e-6)
      .map(([a, b]) => [b[1] - a[1], a[0] - b[0]])
      .map(([u, v]) => (u * (spot[0] - x) + v * (spot[1] - z) < 0 ? [-u, -v] : [u, v]));
    const ways = gap > TOUCH ? [[first[0] - spot[0], first[1] - spot[1]]] : outward;
    return ways.map(([u, v]) => long / Math.hypot(u, v)).map((share, i) => {
      const foot = spot.map((value, k) => value + share * ways[i][k]);
      return from === upper ? { p: spot, q: foot } : { p: foot, q: spot };
    });
  }).filter(({ p, q }) => isOver(from === upper ? q : p, low, 2 * TOUCH));
}

function checkSlope(level, link) {
  const { move } = level;
  const { from, to } = link;
  const found = slopeOf(level, link);
  if (found.some(({ kind }) => kind === "impossible")) return { found, joins: [], open: [] };
  const walls = between(level, link, move.bodyWidth);
  if (!walls.length) return good([{ pair: [0, 0] }], found);
  const lines = rampsOf(level, link, walls);
  const rise = to.at[1] - from.at[1];
  // The body rises with the ramp and steps onto every box that is low enough: those are stairs.
  const attempt = (wide) => {
    const around = between(level, link, wide);
    const passes = ({ p, q }) => {
      const slope = Math.abs(rise) / Math.max(distance(p, q), TOUCH);
      const ahead = move.step + 0.01 + (slope * wide) / 2;
      let feet = from.at[1];
      const count = Math.ceil((STEPS * distance(p, q)) / wide) + 1;
      return Array.from({ length: count + 1 }, (_, i) => i / count).every((u) => {
        const spot = p.map((v, k) => v + u * (q[k] - v));
        const here = around.filter(({ shape }) => isOver(spot, shape, 0));
        const tops = here.map(({ top }) => top).filter((top) => top <= feet + ahead);
        feet = Math.max(from.at[1] + u * rise, ...tops);
        return !here.some(({ top, under }) => top > feet && under < feet + move.bodyHeight);
      });
    };
    return connected(level, link, { lines, wide, passes });
  };
  const joined = attempt(move.bodyWidth);
  if (joined.length) return good(joined, found);
  if (!lines.length) {
    const text = `${link.where}: where the ${link.kind} lies cannot be told from the two floors, `
      + "so the boxes around it were not compared with it. Put the floors so that it runs straight";
    return { found, joins: [[0, 0]], open: [text] };
  }
  const who = across(walls, lines, Math.min(from.at[1], to.at[1]));
  const slim = attempt(SLIM * move.bodyWidth);
  const result = slim.length ? narrow(level, link, slim[0], who)
    : bad(`${who} is in the way of every straight ${link.kind} between these floors`);
  return { ...result, found: [...found, ...result.found] };
}

// ---- Within one floor

// A floor divided by walls: which parts a jump joins again, and which only a slim body.
export function dividedFloor(level, node) {
  const { move } = level;
  const { parts, walls } = groundOf(level, node, move.bodyWidth);
  if (parts.length < 2) return { hops: [], pinches: [], walls };
  const link = { from: node, to: node };
  const marks = parts.flat();
  const lines = walls.flatMap(({ around }) => marks.flatMap((mark) => {
    const [a, b, c, d] = edges(around).map((edge) => onEdge(mark, edge));
    return [[a, c], [c, a], [b, d], [d, b]].map(([p, q]) => ({ p, q, gap: distance(p, q) }));
  })).filter(({ p, q, gap }) => gap <= reach(move, 0) && [p, q].every((spot) =>
    isOver(spot, corners(node), 0)));
  const hops = connected(level, link, { lines, wide: move.bodyWidth, passes: ({ p, q }) =>
    flies([p, q], { boxes: between(level, link, move.bodyWidth), move, height: move.bodyHeight,
      rise: 0 }) }).map(({ pair }) => pair);
  const slim = parts.map(([spot]) => partAt(level, node, spot, { wide: SLIM * move.bodyWidth }));
  const pinches = slim.flatMap((one, i) => slim.flatMap((two, k) =>
    (i !== k && one >= 0 && one === two ? [[i, k]] : [])));
  return { hops, pinches, walls };
}

const CHECKS = { jump: checkJump, walk: checkWalk, door: checkOpening, corridor: checkOpening,
  ramp: checkSlope, stairs: checkSlope, drop: checkDrop,
  other: () => good([{ pair: [0, 0] }]) };

/** Checks a link in one direction. */
export const checkLink = (level, link, from, to) =>
  CHECKS[link.kind](level, { ...link, from, to });
