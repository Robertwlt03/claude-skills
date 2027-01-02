// What an effect looks like at a given moment, worked out from its description alone.
//
// Start:  imported by effect-canvas.mjs, effect-check.mjs and the preview; part of a browser game
// Needs:  any current browser or Node 22, nothing else. No clock and no Math.random in here: the
//         same description, seed and time always give the same picture, so it can be frozen.
//
// Axes: x along the blow, y up, z away from the viewer. Lengths are units; 1 unit is 1 stud.
// references/description.md explains every field.

export const FLASH_GAP = 0.35; // seconds between two flashes, so never more than three a second
const SAME_MOMENT = 0.03; // three gaps less this moment are still longer than a second
const CALM_TRAVEL = 0.5; // with reduced motion, particles fly half as far

const pair = (value, otherwise = 0) => value ?? [otherwise, otherwise];
const between = ([low, high], part) => low + (high - low) * part;

// A small generator with a seed (Mulberry32).
function chances(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
  };
}

// The value between two keys of [[0, a], [0.5, b], [1, c]]; `blend` mixes two values.
function keyed(keys, part, blend) {
  const next = keys.findIndex(([at]) => at >= part);
  if (next <= 0) return keys.at(next)[1];
  const [[fromAt, from], [toAt, to]] = [keys[next - 1], keys[next]];
  return blend(from, to, (part - fromAt) / (toAt - fromAt));
}

export const numberAt = (keys, part) =>
  keyed(keys, part, (from, to, share) => from + (to - from) * share);

export const hexToRgb = (hex) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

export const colorKeys = (color) => (Array.isArray(color) ? color : [[0, color]]);

export const colorAt = (layer, palette, part) => keyed(
  colorKeys(layer.color).map(([at, name]) => [at, hexToRgb(palette[name])]), part,
  (from, to, share) => from.map((value, index) => value + (to[index] - value) * share));

// The layers that are played. `low` is the small version for weak devices, `calm` the one for
// reduced motion, and `flash: false` leaves the flash out because another was just seen.
export function layersFor(effect, { low = false, calm = false, flash = true } = {}) {
  return effect.layers
    .map((layer, index) => ({ ...layer, index, count: low ? layer.low : layer.count,
      speed: pair(layer.speed).map((value) => value * (calm ? CALM_TRAVEL : 1)) }))
    .filter((layer) => layer.count > 0 && !(layer.flash && (calm || !flash)));
}

// Seconds until the last particle is gone.
export const endOf = (layers) => Math.max(0,
  ...layers.map(({ at = 0, over = 0, life }) => at + over + life[1]));

// A random direction at most `spread` degrees away from `aim`, evenly over the cone.
function inCone([x, y], spread, random) {
  const rise = 1 - random() * (1 - Math.cos((spread * Math.PI) / 180));
  const side = Math.sqrt(1 - rise * rise);
  const turn = random() * 2 * Math.PI;
  const [a, b] = [side * Math.cos(turn), side * Math.sin(turn)];
  // `aim` lies in the x-y plane, so (-y, x, 0) and (0, 0, 1) stand at right angles to it.
  return [x * rise - y * a, y * rise + x * a, b];
}

// Where a layer flies: along the blow, against it, or up; `lift` raises the first two by degrees.
function aimOf({ direction = "up", lift = 0 }, angle) {
  if (direction === "up") return [0, 1];
  const way = direction === "back" ? -1 : 1;
  const raised = (lift * Math.PI) / 180;
  const aim = [way * Math.cos(angle) * Math.cos(raised),
    way * Math.sin(angle) * Math.cos(raised) + Math.sin(raised)];
  const long = Math.hypot(...aim) || 1;
  return aim.map((value) => value / long);
}

function particle(layer, number, angle, random) {
  const life = between(layer.life, random());
  const way = inCone(aimOf(layer, angle), layer.spread ?? 0, random);
  return {
    born: (layer.at ?? 0) + (layer.over ? (layer.over * number) / layer.count : 0),
    life,
    way,
    fast: between(pair(layer.speed), random()),
    turn: between(pair(layer.turn), random()),
    spin: between(pair(layer.spin), random()),
  };
}

// Every particle that is alive `time` seconds after the start, in the order it is drawn.
// `angle` is the direction of the blow on the screen in radians, 0 to the right, upward positive.
export function spritesAt(effect, time, { seed = 1, angle = 0, ...options } = {}) {
  const sprites = [];
  for (const layer of layersFor(effect, options)) {
    const random = chances(seed * 7919 + layer.index * 104729);
    for (let number = 0; number < layer.count; number += 1) {
      const one = particle(layer, number, angle, random);
      const age = time - one.born;
      if (age < 0 || age >= one.life) continue;
      const part = age / one.life;
      // Drag halves the speed `drag` times a second.
      const drag = (layer.drag ?? 0) * Math.LN2;
      const far = one.fast * (drag > 0 ? (1 - Math.exp(-drag * age)) / drag : age);
      const pace = one.fast * Math.exp(-drag * age);
      const [x, y, z] = one.way.map((value) => value * far);
      const fall = layer.gravity ?? 0;
      sprites.push({
        layer, part, x, y: y - (fall * age * age) / 2, z,
        motion: [one.way[0] * pace, one.way[1] * pace - fall * age, one.way[2] * pace],
        size: numberAt(layer.size, part), alpha: numberAt(layer.alpha, part),
        color: colorAt(layer, effect.palette, part), turn: one.turn + one.spin * age,
      });
    }
  }
  return sprites;
}

// Lets one flash through and holds back the next for FLASH_GAP. What lights up in the same moment
// is one flash for the eye. One gate for the whole screen, not one per effect.
export class FlashGate {
  #last = -Infinity;

  allow(now) {
    const since = now - this.#last;
    if (since >= 0 && since < SAME_MOMENT) return true;
    if (since >= 0 && since < FLASH_GAP) return false;
    this.#last = now;
    return true;
  }
}
