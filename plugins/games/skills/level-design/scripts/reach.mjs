// Works out what a character can jump and checks a level description against it: gaps, ledges,
// doors, slopes, travel time, sight lines, keys and whether the goal can be reached at all.
//
// Start:  node reach.mjs table <roblox|godot|godot2d|level.json>   (prints the jump table)
//         node reach.mjs check <level.json> [--built <built.json>] [--out <folder>]
// Needs:  Node 22 or later. Reads only the files named. Writes check-result.json and check.log,
//         and only with --out. Exit 0 when clean, 1 on findings, 2 on bad input. The file format
//         stands in references/sizes.md.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { applyBuilt } from "./built.mjs";
import { checkCamera } from "./camera.mjs";
import { groundOf, namesOf } from "./floors.mjs";
import { clearance, corners, crossing, gapBetween, spots } from "./geometry.mjs";
import { checkLeaks } from "./leaks.mjs";
import { checkFields, fail, HARD, n } from "./level-fields.mjs";
import { checkLink, dividedFloor } from "./links.mjs";
import { ENGINES, lateReach, movementOf, reach } from "./movement.mjs";
import { checkPacing } from "./pacing.mjs";
import { clearResult, readFlags, report } from "./result.mjs";

export { gapBetween, lateReach, movementOf, reach };

// Starting values, not laws: a level overrides them under "limits".
const LIMITS = { tight: 0.9, easy: 0.3, chain: 6, emptySeconds: 15, comfortSlope: 35,
  landmarkDegrees: 3, cameraShare: 0.6, peak: 4, calm: 1 };
const KINDS = new Set(["jump", "walk", "door", "corridor", "ramp", "stairs", "drop", "other"]);
const ONE_WAY = new Set(["jump", "drop", "other"]);
const MAX_KEYS = 10;
const LOST_SHARE = 0.1; // starting value: how much of an open area may see no landmark
const GRID = 40; // most steps per side when an open area is sampled
const CLOSE = 1e-6; // keeps a division away from zero

// The height at which a line from the eye past an edge arrives at the goal. Below the line of an
// obstacle's top edge the goal is hidden, for a beam only above the line of its lower edge.
export const lineAtGoal = (eyeHeight, edgeHeight, edgeDistance, goalDistance) =>
  eyeHeight + ((edgeHeight - eyeHeight) * goalDistance) / edgeDistance;

// Which part of the goal a box hides, as heights above the goal's foot, or null.
function hiddenPart(eye, look, height, box) {
  const [x, foot, z] = look.at;
  const span = crossing(eye, [x, eye[1], z], box, [0, 2]);
  if (!span) return null;
  const [enter, leave] = span;
  const line = (edge, share) => lineAtGoal(eye[1], edge, Math.max(share, CLOSE), 1) - foot;
  const [top, under] = [box.at[1], box.at[1] - box.size[1]];
  const from = Math.max(0, Math.min(line(under, enter), line(under, leave)));
  const to = Math.min(height, Math.max(line(top, enter), line(top, leave)));
  return to > from && n(from) !== n(to) ? { where: box.where, from, to } : null;
}

// ---- Reading the file

const pointsDown = (level) => level.yDown ?? ENGINES[level.engine].yDown ?? false;

// A position as the file has it, turned into x, up, z.
function toInner(level, [x, y, z = 0]) {
  if (ENGINES[level.engine].zUp) return [x, z, y];
  return [x, pointsDown(level) ? -y : y, z];
}

function readBox(raw, group, where, level) {
  checkFields(raw, group, where);
  const at = raw.at ?? fail(`${where} needs "at"`);
  const size = raw.size ?? fail(`${where} needs "size"`);
  const least = ["roblox", "godot", "unreal"].includes(level.engine) ? 3 : 2;
  if ([at, size].some((list) => list.length < least || list.length > 3)) {
    fail(`${where}: "at" and "size" need ${least === 3 ? "3" : "2 or 3"} numbers each`);
  }
  if (size.some((s) => s <= 0)) fail(`${where}: every "size" must be above 0`);
  const [width, height, depth = 1] = size;
  const yaw = raw.yaw ?? 0;
  if (ENGINES[level.engine].zUp) { // Unreal turns the other way round
    return { ...raw, where, at: toInner(level, at), size: [width, depth, height], yaw: -yaw };
  }
  return { ...raw, where, at: toInner(level, at), size: [width, height, depth], yaw };
}

function readLink(raw, where, nodes) {
  checkFields(raw, "link", where);
  const kind = raw.kind ?? "walk";
  if (!KINDS.has(kind)) fail(`${where}: kind must be ${[...KINDS].join(", ")}`);
  if (!["meet", "single"].includes(raw.traffic ?? "meet")) {
    fail(`${where}: traffic must be meet or single`);
  }
  const [from, to] = [raw.from, raw.to]
    .map((id) => nodes.get(id) ?? fail(`${where}: no node ${id}`));
  return { ...raw, kind, where, from, to, twoWay: raw.twoWay ?? !ONE_WAY.has(kind) };
}

function readLevel(level) {
  checkFields(level, "level", "the level file");
  checkFields(level.limits ?? {}, "limits", "limits");
  const move = movementOf(level);
  if (level.yDown !== undefined && level.engine !== "browser") {
    fail(`"yDown" is for browser games; ${level.engine} has fixed axes`);
  }
  const box = (list, name) => (list ?? []).map((raw, i) => readBox(raw, name.slice(0, -1),
    `${name}[${i}] ${raw?.id ?? ""}`.trim(), level));
  const nodes = new Map();
  for (const node of box(level.nodes, "nodes")) {
    if (!node.id || nodes.has(node.id)) fail(`${node.where} needs an id of its own`);
    nodes.set(node.id, node);
  }
  for (const end of ["start", "goal"]) {
    if (!nodes.has(level[end])) fail(`"${end}" must be the id of a node`);
    if (nodes.get(level[end]).offLimits) fail(`the ${end} cannot be off limits`);
  }
  const links = (level.links ?? [])
    .map((raw, i) => readLink(raw, `links[${i}] ${raw?.from} -> ${raw?.to}`, nodes));
  const places = (level.places ?? []).map((raw, i) => {
    checkFields(raw, "place", `places[${i}]`);
    const least = ENGINES[level.engine].zUp ? 3 : 2;
    if (!raw.what || !(raw.at?.length >= least && raw.at.length <= 3)) {
      fail(`places[${i}] needs "what" and "at" with ${least === 3 ? "3" : "2 or 3"} numbers`);
    }
    return { what: raw.what, at: toInner(level, raw.at) };
  });
  const limits = { ...LIMITS, ...level.limits };
  limits.meet ??= 2 * move.bodyWidth; // two bodies pass each other
  limits.single ??= move.minWalkway ?? 1.25 * move.bodyWidth;
  limits.doorHeight ??= move.doorHeight ?? 1.25 * move.bodyHeight;
  return { ...level, move, limits, nodes, links, places,
    blocks: box(level.blocks, "blocks") };
}

function checkRoom(level) { // a node nobody can stand on, because something lies right on top
  return [...level.nodes.values()].filter((node) => !node.offLimits)
    .filter((node) => spots(node).every((spot) => clearance(level, node, spot, null) === 0))
    .map(({ where }) => ({ kind: "impossible", where,
      text: `no spot with ${n(level.move.bodyHeight)} of free height to stand on` }));
}

function checkLinks(level) {
  const findings = checkRoom(level);
  const moves = []; // every direction of every link that can really be used, per part of a floor
  const undecided = [];
  for (const link of level.links) {
    const directions = [[link.from, link.to], ...(link.twoWay ? [[link.to, link.from]] : [])];
    const texts = new Set(); // a door is as narrow on the way back: say it once
    for (const [from, to] of directions) {
      const { found, joins, open } = checkLink(level, link, from, to);
      for (const { kind, text } of found.filter((f) => !texts.has(f.text))) {
        texts.add(text);
        const back = from === link.to ? " (way back)" : "";
        findings.push({ kind, where: link.where + back, text, accepted: link.accept?.[kind] });
      }
      const distance = Math.hypot(...to.at.map((v, i) => v - from.at[i]));
      const seconds = link.seconds ?? distance / level.move.speed;
      if (found.some((f) => f.kind === "impossible")) continue;
      undecided.push(...open);
      moves.push(...joins.map((parts) => ({ link, from, to, seconds, parts })));
    }
  }
  return { findings, moves, undecided: [...new Set(undecided)] };
}

// ---- The route: a search over (part of a node, keys held), so a key behind its own lock is
// noticed, and a wall across a floor as well. Whatever a node holds lies around its middle.

const stateName = (node, part, keys) => `${node.id}|${part}|${[...keys].sort().join(",")}`;

function explore(level, moves) {
  const enter = (node, part, keys) => new Set([...keys, ...(part ? [] : node.gives ?? [])]);
  const start = level.nodes.get(level.start);
  const first = { node: start, part: 0, keys: enter(start, 0, []), seconds: 0, back: null };
  const states = new Map([[stateName(start, 0, first.keys), first]]);
  const queue = [first];
  const steps = [];
  while (queue.length) {
    const state = queue.shift();
    const open = moves.filter((m) => m.from === state.node && m.parts[0] === state.part
      && (m.link.needs ?? []).every((key) => state.keys.has(key)));
    for (const move of open) {
      const part = move.parts[1];
      const keys = enter(move.to, part, state.keys);
      const name = stateName(move.to, part, keys);
      const seconds = state.seconds + move.seconds;
      const known = states.get(name);
      const next = known ?? { node: move.to, part, keys, seconds: Infinity };
      steps.push([state, next]);
      if (seconds >= next.seconds) continue;
      Object.assign(next, { seconds, back: state, move });
      states.set(name, next);
      queue.push(next);
    }
  }
  return { states: [...states.values()], steps };
}

const reached = (states) => new Set(states.filter((s) => !s.part).map((s) => s.node.id));
const wanted = (level, seen) => [...level.nodes.values()]
  .filter((node) => !seen.has(node.id) && !node.offLimits);

// Searches the route. What only a slim body could squeeze through on a divided floor is used when
// nothing else helps, and then it is a finding.
function search(level, moves) {
  const divided = [...level.nodes.values()].filter((node) => !node.offLimits)
    .map((node) => ({ node, ...dividedFloor(level, node) }));
  const inner = (key) => divided.flatMap((floor) => floor[key].map((parts) => ({ link: {},
    from: floor.node, to: floor.node, seconds: 0, parts, inner: true })));
  const usual = [...moves, ...inner("hops")];
  const result = explore(level, usual);
  const pinches = inner("pinches");
  if (!pinches.length || !wanted(level, reached(result.states)).length) {
    return { ...result, divided, findings: [] };
  }
  const findings = divided.filter((floor) => floor.pinches.length).map(({ node, walls }) => ({
    kind: "width", where: node.where, accepted: node.accept?.width,
    text: `${namesOf(walls)} leaves a passage narrower than the body, `
      + `${n(level.move.bodyWidth)}` }));
  return { ...explore(level, [...usual, ...pinches]), divided, findings };
}

// Why a node counts as not reached although a link leads to it.
function cutOff(states, divided, node) {
  const near = states.some((state) => state.node === node);
  const { walls } = divided.find((floor) => floor.node === node);
  return near ? `; the way in ends beside its middle, cut off by ${namesOf(walls)}` : "";
}

function checkRoute(level, moves) {
  const { states, steps, divided, findings: squeezed } = search(level, moves);
  const ends = states.filter((s) => s.node.id === level.goal && !s.part);
  const seen = reached(states);
  if (!ends.length) { // one line: what lies behind the broken spot is out of reach as well
    const split = divided.filter(({ node, walls }) => walls.length && seen.has(node.id)
      && groundOf(level, node, level.move.bodyWidth).parts.length > 1);
    const text = `not reachable from ${level.start}; the route gets to ${[...seen].join(", ")}`
      + cutOff(states, divided, level.nodes.get(level.goal))
      + split.map(({ node, walls }) => `; ${namesOf(walls)} divides ${node.id}`).join("");
    return { route: [],
      findings: [...squeezed, { kind: "unreachable", where: `goal ${level.goal}`, text }] };
  }
  const findings = [...squeezed, ...wanted(level, seen).map((node) => ({ kind: "unreachable",
    where: node.where,
    text: `no way leads here from the start${cutOff(states, divided, node)}` }))];
  const saved = new Set(ends); // states from which the goal can still be reached
  for (let grown = -1; grown !== saved.size;) {
    grown = saved.size;
    for (const [from, to] of steps) if (saved.has(to)) saved.add(from);
  }
  const trapped = new Map(states
    .filter((s) => !saved.has(s) && !s.node.offLimits).map((s) => [s.node.id, s]));
  for (const { node, keys } of trapped.values()) {
    const holding = keys.size ? ` holding ${[...keys].join(", ")}` : "";
    const text = `once here${holding}, the goal is out of reach`;
    findings.push({ kind: "trap", where: node.where, text });
  }
  const route = [];
  const best = ends.reduce((a, b) => (b.seconds < a.seconds ? b : a));
  for (let state = best; state.back; state = state.back) {
    if (!state.move.inner) route.unshift(state.move);
  }
  findings.push(...checkPace(level, route), ...checkOrder(level, route));
  return { findings, route, seconds: best.seconds };
}

const isThing = (node) => !node.offLimits && Boolean(node.has || node.gives?.length);

// A lock should be seen before its key is found: otherwise nobody knows what the key is for.
function checkOrder(level, route) {
  const walked = [level.nodes.get(level.start), ...route.map((move) => move.to)];
  const shown = (node, last) => (level.views ?? []).some((view) => view.look === node.id
    && walked.slice(0, last + 1).some((stop) => stop.id === view.from));
  return route.flatMap(({ link, from, to }) => (link.needs ?? []).flatMap((key) => {
    const found = walked.findIndex((node) => node.gives?.includes(key));
    const seen = walked.indexOf(from) <= found || shown(from, found) || shown(to, found);
    if (seen || found < 0) return [];
    const text = `${key} is found at ${walked[found].id}, before its lock was seen`;
    return [{ kind: "order", where: link.where, text, accepted: link.accept?.order }];
  }));
}

function checkPace({ limits }, route) {
  const findings = [];
  let [empty, since, chain] = [0, null, 0];
  for (const { link, from, to, seconds } of route) {
    const accepted = (kind) => link.accept?.[kind];
    chain = link.kind === "jump" ? chain + 1 : 0;
    if (chain === limits.chain + 1) {
      findings.push({ kind: "chain", where: link.where, accepted: accepted("chain"),
        text: `jump ${chain} in a row without a rest; at 90 % each, `
          + `${n(0.9 ** chain * 100)} % get through` });
    }
    if (to.rest) chain = 0;
    since ??= from.id;
    empty = link.kind === "jump" ? 0 : empty + seconds;
    if (empty > limits.emptySeconds) {
      findings.push({ kind: "empty", where: link.where, accepted: accepted("empty"),
        text: `${n(empty)} s since ${since} with nothing on the way, `
          + `limit ${n(limits.emptySeconds)}` });
    }
    const fresh = link.kind === "jump" || isThing(to) || empty > limits.emptySeconds;
    if (fresh) [empty, since] = [0, to.id];
  }
  return findings;
}

function readView(level, view, i) {
  const where = `views[${i}] ${view?.from} -> ${view?.look}`;
  checkFields(view, "view", where);
  const [from, look] = [view.from, view.look]
    .map((id) => level.nodes.get(id) ?? fail(`${where}: no node ${id}`));
  if (!(view.height > 0)) fail(`${where} needs the landmark's "height"`);
  const least = ENGINES[level.engine].zUp ? 3 : 2;
  if (view.eye && !(view.eye.length >= least && view.eye.length <= 3)) {
    fail(`${where}: "eye" needs ${least === 3 ? "3" : "2 or 3"} numbers`);
  }
  const eye = view.eye ? toInner(level, view.eye)
    : [from.at[0], from.at[1] + 0.9 * level.move.bodyHeight, from.at[2]];
  return { where, from, look, eye, height: view.height, accepted: view.accept?.sight };
}

// How much of a landmark shows from `eye`, and how large that looks.
function sightOf(level, { from, look, height }, eye) {
  const hidden = [...level.blocks, ...level.nodes.values()]
    .filter((box) => box !== from && box !== look)
    .map((box) => hiddenPart(eye, look, height, box)).filter(Boolean)
    .sort((a, b) => a.from - b.from);
  let [free, seenTo] = [0, 0]; // walk up the goal and add what lies between the hidden parts
  for (const part of [...hidden, { from: height, to: height }]) {
    free += Math.max(0, part.from - seenTo);
    seenTo = Math.max(seenTo, part.to);
  }
  const visible = free / height;
  const distance = Math.hypot(look.at[0] - eye[0], look.at[2] - eye[2]);
  const degrees = (2 * Math.atan2(height / 2, distance) * 180) / Math.PI * visible;
  return { visible, degrees, hidden };
}

function checkViews(level, views) {
  return views.flatMap((view) => {
    const { where, height, accepted } = view;
    const { visible, degrees, hidden } = sightOf(level, view, view.eye);
    if (degrees >= level.limits.landmarkDegrees) return [];
    const covers = hidden.map((part) => `; ${part.where} hides it from ${n(part.from)} to `
      + `${n(part.to)} of ${n(height)}`).join("");
    return [{ kind: "sight", where, accepted,
      text: `${n(visible * 100)} % visible, ${n(degrees)} degrees of view, `
        + `needs ${n(level.limits.landmarkDegrees)}${covers}` }];
  });
}

// ---- Open areas: floors so large that a spot on them can be far from everything.

const isOpen = ({ move, limits }, { size }) =>
  Math.hypot(size[0], size[2]) / 2 / move.speed > limits.emptySeconds;

// Floors that touch on one height and together are wide both ways. A floor split into tiles is not
// judged as an open area, so the output says so.
function splitAreas(level) {
  const rest = new Set([...level.nodes.values()].filter((node) => !isOpen(level, node)));
  const wide = level.move.speed * level.limits.emptySeconds;
  const groups = [];
  while (rest.size) {
    const group = [rest.values().next().value];
    rest.delete(group[0]);
    for (const node of group) { // grows while it is read
      for (const other of rest) {
        const even = Math.abs(other.at[1] - node.at[1]) <= level.move.step + 0.01;
        if (!even || gapBetween(node, other) > 0.01) continue;
        group.push(other);
        rest.delete(other);
      }
    }
    const points = group.flatMap(corners);
    const side = (k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k]));
    if (side(0) > wide && side(1) > wide) groups.push(group.map((node) => node.id));
  }
  return groups;
}

// Spots all over a node where a body can stand, four or more per allowed walking distance.
function field(level, node) {
  const [a, b, , d] = corners(node);
  const pace = (level.move.speed * level.limits.emptySeconds) / 4;
  const shares = (side) => {
    const steps = Math.min(GRID, Math.max(1, Math.ceil(side / pace)));
    return Array.from({ length: steps + 1 }, (_, i) => i / steps);
  };
  return shares(node.size[0]).flatMap((u) => shares(node.size[2]).map((v) => [0, 1]
    .map((k) => a[k] + u * (b[k] - a[k]) + v * (d[k] - a[k]))))
    .filter((spot) => clearance(level, node, spot, null) > 0);
}

function checkVoid(level, node, spotsOfNode) {
  const things = [...level.places, ...[...level.nodes.values()]
    .filter((other) => isThing(other) || other.id === level.goal)
    .map((other) => ({ what: other.has ?? other.id, at: other.at }))];
  const limit = level.limits.emptySeconds;
  const away = spotsOfNode.map(([x, z]) => things
    .map(({ what, at }) => ({ what, seconds: Math.hypot(at[0] - x, at[2] - z) / level.move.speed }))
    .reduce((one, two) => (two.seconds < one.seconds ? two : one)))
    .map((nearest, i) => ({ ...nearest, spot: spotsOfNode[i] }));
  const far = away.filter(({ seconds }) => seconds > limit);
  if (!far.length) return [];
  const { seconds, what, spot } = far.reduce((a, b) => (b.seconds > a.seconds ? b : a));
  const share = n((far.length / away.length) * 100);
  const text = `${share} % of it is over ${n(limit)} s from anything; worst at `
    + `${spot.map(n).join(", ")}: ${n(seconds)} s to ${what}`;
  return [{ kind: "void", where: node.where, text, accepted: node.accept?.void }];
}

function checkLost(level, node, spotsOfNode, views) {
  const own = views.filter((view) => view.from === node);
  const accepted = node.accept?.lost;
  if (!own.length) {
    const text = 'open area with no "views" from it';
    return [{ kind: "lost", where: node.where, accepted, text }];
  }
  const blind = spotsOfNode.filter(([x, z]) => own.every((view) =>
    sightOf(level, view, [x, view.eye[1], z]).degrees < level.limits.landmarkDegrees));
  if (blind.length <= LOST_SHARE * spotsOfNode.length) return [];
  const text = `no landmark shows from ${n((blind.length / spotsOfNode.length) * 100)} % of it, `
    + `for example at ${blind[0].map(n).join(", ")}`;
  return [{ kind: "lost", where: node.where, accepted, text }];
}

function checkAreas(level, views) {
  return [...level.nodes.values()].filter((node) => isOpen(level, node)).flatMap((node) => {
    const spotsOfNode = field(level, node);
    if (!spotsOfNode.length) return []; // checkRoom has said that nobody can stand here
    const lost = level.flat ? [] : checkLost(level, node, spotsOfNode, views);
    return [...checkVoid(level, node, spotsOfNode), ...lost];
  });
}

export function checkLevel(raw) {
  const level = readLevel(raw);
  level.flat = raw.engine === "godot2d" // 2D: no depth to land on
    || raw.nodes.every((node) => node.size.length < 3);
  const keys = new Set([...level.nodes.values()].flatMap((node) => node.gives ?? []));
  if (keys.size > MAX_KEYS) fail(`${keys.size} keys, the search handles ${MAX_KEYS}: split it`);
  const views = (raw.views ?? []).map((view, i) => readView(level, view, i));
  const { findings, moves, undecided } = checkLinks(level);
  for (const link of level.links) {
    const lost = (link.needs ?? []).filter((key) => !keys.has(key));
    if (lost.length) {
      const text = `needs ${lost.join(", ")}, which no node gives`;
      findings.push({ kind: "unreachable", where: link.where, text });
    }
  }
  const { findings: onRoute, route, seconds } = checkRoute(level, moves);
  const camera = checkCamera(level);
  const leaks = checkLeaks(level);
  const all = [...findings, ...onRoute, ...checkViews(level, views),
    ...checkAreas(level, views), ...leaks.findings, ...camera.findings]
    .map((f) => ({ ...f, accepted: HARD.has(f.kind) ? undefined : f.accepted }));
  const [open, accepted] = [all.filter((f) => !f.accepted), all.filter((f) => f.accepted)];
  const notRun = [...undecided, ...leaks.notRun, ...camera.notRun];
  const notes = [...checkPacing(level, route), ...leaks.notes, ...camera.notes];
  return { level, route, seconds, open, accepted, notRun, notes };
}

// ---- Output

function describe(move, source) { // the lines every output begins with
  const jump = `jump ${n(move.apex)} high, starts at ${n(move.jumpSpeed)}`;
  const lines = [`Movement: speed ${n(move.speed)}, gravity ${n(move.gravity)}, ${jump}; body `
    + `${n(move.bodyWidth)} x ${n(move.bodyHeight)}, steps up ${n(move.step)}, climbs `
    + `${n(move.maxSlope)} degrees. Source: ${source ?? "not named"}.`];
  if (move.assumed.length) {
    lines.push(`ASSUMED, not read from the project: ${move.assumed.join(", ")}.`);
  }
  if (move.measured) {
    const { formula } = move;
    lines.push(`MEASURED jump counts: ${n(move.apex)} high, ${n(reach(move, 0))} far on the level; `
      + `the formula says ${n(formula.height)} and ${n(formula.distance)}.`);
    if (!move.measured.with) lines.push('The measured jump does not say "with" which values.');
  }
  return lines;
}

function printTable(level) {
  const move = movementOf(level);
  console.log(describe(move, level.movement?.source).join("\n"));
  console.log("\n| Landing | Widest gap | Main way (70 %) | With coyote time |\n|---|---|---|---|");
  for (const share of [0.9, 0.75, 0.5, 0.25, 0, -0.5, -1, -2]) {
    const rise = share * move.apex;
    const side = rise === 0 ? "level" : `${n(Math.abs(rise))} ${rise > 0 ? "up" : "down"}`;
    const plain = reach(move, rise);
    const main = share > 0.7 ? "too high" : n(0.7 * plain);
    console.log(`| ${side} | ${n(plain)} | ${main} | ${n(lateReach(move, rise))} |`);
  }
}

// What a reader has to know to trust the result: nothing that weakens a check stays silent.
function remarks(raw, { level, route, seconds, accepted, notes }) {
  const lines = [...notes];
  if (!level.move.measured && level.links.some((link) => link.kind === "jump")) {
    lines.push("Jumps were calculated from these values, not measured in play.");
  }
  if (route.length) {
    const jumps = route.filter((m) => m.link.kind === "jump").length;
    const path = [level.start, ...route.map((m) => m.to.id)].join(" -> ");
    lines.push(`Route: ${path}; ${n(seconds)} s, ${jumps} jumps.`);
  } else if (level.start === level.goal) {
    lines.push("Route: start and goal are the same, so pace, chains and order were NOT checked.");
  }
  for (const ids of splitAreas(level)) {
    lines.push(`NOT CHECKED as an open area, because it is split into ${ids.length} nodes: `
      + `${ids.slice(0, 6).join(", ")}${ids.length > 6 ? ", ..." : ""}. Enter it as one node.`);
  }
  const changed = Object.entries(raw.limits ?? {}).filter(([key]) => key !== "note")
    .map(([key, value]) => `${key} ${LIMITS[key] ?? "by engine"} -> ${value}`);
  if (changed.length) lines.push(`Limits set in the file: ${changed.join(", ")}.`);
  const timed = level.links.filter((link) => link.seconds !== undefined && link.kind !== "other");
  if (timed.length) {
    lines.push(`Times given by hand, not calculated: ${timed.map((l) => l.where).join("; ")}.`);
  }
  if (level.engine === "browser" && level.yDown === undefined) {
    lines.push('Y was read as pointing up. A canvas or Phaser level needs "yDown": true.');
  }
  for (const { kind, where, text, accepted: reason } of accepted) {
    lines.push(`accepted ${kind}  ${where}: ${text} (${reason})`);
  }
  const skipped = level.links.filter((l) => l.kind === "other").map((l) => l.where);
  if (skipped.length) lines.push(`Not checked, kind "other": ${skipped.join("; ")}.`);
  return lines;
}

/** Reads a level file, with the built measures in it if there are any, and checks it. */
export function checkFile(file, builtFile) {
  const plan = JSON.parse(readText(file));
  let [raw, built] = [plan, { findings: [], notes: [], pieces: 0 }];
  if (builtFile) {
    const { bodyWidth } = checkLevel(plan).level.move; // a plan that cannot be read stops here
    built = applyBuilt(plan, JSON.parse(readText(builtFile)), 0.01 * bodyWidth);
    raw = built.level;
  }
  const result = checkLevel(raw);
  return { raw, built, result, open: [...built.findings, ...result.open] };
}

function runCheck(file, builtFile, out) {
  const { raw, built, result, open } = checkFile(file, builtFile);
  const { level } = result;
  const name = basename(builtFile ?? file);
  const broken = new Set(open.map((f) => f.where.replace(" (way back)", "")));
  const total = level.nodes.size + level.links.length + (raw.views?.length ?? 0) + 1 + built.pieces;
  const notHere = `Not checked here: ${builtFile ? "" : "the built level, "}run-up, moving parts, `
    + "anything in the way that is not in the file, and whether it is fun.";
  return report({ engine: level.engine, total, passed: total - broken.size,
    head: describe(level.move, raw.movement?.source),
    failures: open.map((f) => ({ file: name, kind: f.kind,
      message: `${f.kind.toUpperCase()}  ${f.where}: ${f.text}` })),
    notRun: result.notRun, notes: [...built.notes, ...remarks(raw, result), notHere] }, out);
}

// Some editors put an invisible mark at the start of a file, which JSON does not allow.
const readText = (path) => readFileSync(path, "utf8").replace(/^\uFEFF/, "");

const USAGE = "usage: node reach.mjs table <roblox|godot|godot2d|level.json>\n"
  + "       node reach.mjs check <level.json> [--built <built.json>] [--out <folder>]";

function readArguments([command, target, ...rest]) {
  const flags = readFlags(rest);
  const good = command === "check" || (command === "table" && !rest.length);
  return flags && good && target && !target.startsWith("--") ? { command, target, ...flags } : null;
}

function main(given) {
  const options = readArguments(given);
  if (!options) {
    console.error(USAGE);
    return 2;
  }
  const { command, target, built, out } = options;
  try {
    if (command === "check") {
      if (out) clearResult(out);
      return runCheck(target, built, out);
    }
    printTable(Object.hasOwn(ENGINES, target) ? { engine: target } : JSON.parse(readText(target)));
    return 0;
  } catch (error) {
    if (command === "check") return report({ notRun: [error.message] }, out);
    console.error(`reach: ${error.message}`);
    return 2;
  }
}

// Real paths on both sides, so that a start through a linked folder is noticed as well.
const started = process.argv[1];
if (started && existsSync(started)
  && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
