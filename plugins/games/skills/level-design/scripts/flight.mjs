// Flies a body along a line between two floors and says whether it gets past everything in between:
// over it, under it, or by landing on it and going on from there.
//
// Start:  not started alone; links.mjs uses it.
// Needs:  nothing. Reads and writes no files.
//
// How:    the height of the feet depends only on time. At every height at which a box begins or
//         ends to be in the way, the places the body can be at are cut or joined again. Between
//         two such heights it moves on as far as its speed allows. Nothing is sampled.

import { crossing } from "./geometry.mjs";
import { fallTime } from "./movement.mjs";

const CLOSE = 1e-6;
const MOST_LANDINGS = 200; // a safety net: each box is landed on once per side

const legsOf = (path) => path.slice(1).map((end, i) => [path[i], end]);
const lengthOf = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// From where to where along the path a box is in the way, seen from above; null when beside it.
function spanOf(path, box) {
  const legs = legsOf(path);
  const total = legs.reduce((sum, leg) => sum + lengthOf(leg), 0);
  let [walked, from, to] = [0, null, null];
  for (const leg of legs) {
    const [[ax, az], [bx, bz]] = leg;
    const hit = crossing([ax, 0, az], [bx, 0, bz], box, [0, 2]);
    from ??= hit && walked + hit[0] * lengthOf(leg);
    if (hit) to = walked + hit[1] * lengthOf(leg);
    walked += lengthOf(leg);
  }
  if (from === null) return null;
  // A box over the first or last spot goes on beyond it.
  return [from <= CLOSE * total ? -1 : from, to >= total * (1 - CLOSE) ? total + 1 : to];
}

const inside = (places, [from, to]) => places
  .map(([a, b]) => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => b > a
    || (a === b && a > from && a < to));
const outside = (places, [from, to]) => places.flatMap(([a, b]) =>
  [[a, Math.min(b, from)], [Math.max(a, to), b]]).filter(([a, b]) => a <= b);

// The feet over time: up to the top, then down. `up` and `down` give the seconds to a height.
function curve(move, height, jumps) {
  const top = height + (jumps ? move.jumpSpeed ** 2 / (2 * move.gravity) : 0);
  const rise = (to) => Math.sqrt(Math.max(0, 2 * (top - to)) / move.gravity);
  return { top, up: (to) => rise(height) - rise(to), down: (to) => fallTime(move, top - to) };
}

/** True when the body gets from the first to the last point of `path`, `rise` higher or lower. */
export function flies(path, { boxes, move, height: body, rise, jumps = true }) {
  const end = legsOf(path).reduce((sum, leg) => sum + lengthOf(leg), 0);
  const things = boxes.map(({ box, grown, top, under }) => ({ top, under,
    span: spanOf(path, grown), real: spanOf(path, box) })).filter(({ span }) => span);
  const speed = move.speed * move.airShare;
  const stood = new Set();
  const near = CLOSE * (body + Math.abs(rise));
  let arrived = false;

  const inTheWay = (feet) => new Set(things.filter(({ top, under }) =>
    top > feet + near && under < feet + body - near));
  const moveOn = (places, seconds, closed) => places.map(([a, b]) => {
    const stops = [...closed].map(({ span }) => span[0]).filter((from) => from >= b - near);
    return [a, Math.max(b, Math.min(b + speed * seconds, end, ...stops))];
  });

  const climb = (height, start) => {
    const { top, up } = curve(move, height, true);
    const closed = inTheWay(height);
    const events = things.flatMap((thing) => [
      { at: thing.under - body, head: true, thing }, { at: thing.top, thing }])
      .filter(({ at }) => at > height + near && at <= top + near).sort((a, b) => a.at - b.at);
    let [places, time] = [start, 0];
    for (const { at, head, thing } of events) {
      const now = up(Math.min(at, top));
      places = moveOn(places, now - time, closed);
      time = now;
      if (!head) closed.delete(thing);
      if (!head || at > top - near) continue; // it may touch a ceiling with the top of its jump
      fall(at, inside(places, thing.span)); // the head hits it: down from here
      places = outside(places, thing.span);
      closed.add(thing);
    }
    fall(top, moveOn(places, up(top) - time, closed));
  };

  const fall = (height, start) => {
    if (!start.length || arrived) return;
    const { down } = curve(move, height, false);
    const closed = inTheWay(height);
    const events = [{ at: rise }, ...things.flatMap((thing) => [
      { at: thing.top, thing }, { at: thing.under - body, free: true, thing }])]
      .filter(({ at }) => at <= height + near).sort((a, b) => b.at - a.at);
    let [places, time] = [start, 0];
    for (const { at, free, thing } of events) {
      const now = down(Math.min(at, height));
      places = moveOn(places, now - time, closed);
      time = now;
      if (!thing) arrived ||= places.some(([, b]) => b >= end - near);
      else if (free) closed.delete(thing);
      else {
        land(thing, inside(places, thing.span));
        places = outside(places, thing.span);
        closed.add(thing);
      }
    }
  };

  // On top of a box one can walk to its far side, jump again or step off.
  const land = (thing, places) => {
    if (!places.length || !thing.real || arrived) return;
    const first = places[0][0];
    const name = `${things.indexOf(thing)} ${first.toFixed(2)}`;
    if (stood.has(name) || stood.size > MOST_LANDINGS) return;
    stood.add(name);
    const closed = inTheWay(thing.top + move.step);
    const last = moveOn([[first, first]], Infinity, closed)[0][1];
    const edge = Math.min(last, thing.span[1]);
    fall(thing.top, [[edge, edge]]);
    climb(thing.top, [[first, Math.max(first, Math.min(last, thing.real[1]))]]);
  };

  if (!jumps) fall(0, [[0, 0]]);
  else {
    climb(0, [[0, 0]]);
    const sunk = 0.5 * move.fallGravity * move.coyote ** 2; // pressed late, already falling
    if (move.coyote) climb(-sunk, moveOn([[0, 0]], move.coyote, inTheWay(-sunk)));
  }
  return arrived;
}
