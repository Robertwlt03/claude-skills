// The pictures of an effect as formulas: for every point of a cell how solid and how light it is.
//
// Start:  imported by make-textures.mjs, preview.mjs and the tests, not started itself
// Needs:  Node 22 or newer, no packages
//
// A cell runs from -1 to 1 in both directions, y upward. Shapes with a direction point up. White
// carries no color: the engine tints it. Everything beyond EDGE is empty, so neighbors in a sheet
// do not bleed into each other when the engine draws it small. The same seed gives the same bytes.

import { Buffer } from "node:buffer";

const EDGE = 0.86; // the rim of a 256 cell is then 18 pixels wide
const CELL = 256;
const FRAMES = 16;

const clamp = (value) => Math.min(1, Math.max(0, value));
const mix = (from, to, part) => from + (to - from) * part;
function step(low, high, value) {
  const part = clamp((value - low) / (high - low));
  return part * part * (3 - 2 * part);
}

// ---- Chance with a seed -------------------------------------------------------------------

function chance(x, y, seed) {
  let bits = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 2 ** 32;
}

// Smooth hills between 0 and 1, about one per unit.
function hills(x, y, seed) {
  const [left, low] = [Math.floor(x), Math.floor(y)];
  const [partX, partY] = [step(0, 1, x - left), step(0, 1, y - low)];
  return mix(mix(chance(left, low, seed), chance(left + 1, low, seed), partX),
    mix(chance(left, low + 1, seed), chance(left + 1, low + 1, seed), partX), partY);
}

// Hills on hills, which reads as cloud.
function cloud(x, y, seed) {
  return hills(x, y, seed) * 0.55 + hills(x * 2.1, y * 2.1, seed + 1) * 0.3
    + hills(x * 4.3, y * 4.3, seed + 2) * 0.15;
}

// ---- The shapes ---------------------------------------------------------------------------
// Each takes the point, the time from 0 to 1 and the seed, and gives [solid, light].

function dot(x, y) {
  return [Math.exp(-((Math.hypot(x, y) / 0.36) ** 2)), 1];
}

// A wave front: hard outside, fading inward.
function ring(x, y) {
  const far = Math.hypot(x, y);
  return [step(0.8, 0.775, far) * step(0.5, 0.79, far) ** 2, mix(0.8, 1, step(0.66, 0.76, far))];
}

// A flying spark: round head on top, long thin tail.
function streak(x, y) {
  const along = clamp((y + 0.8) / 1.45);
  const wide = y > 0.65 ? Math.sqrt(Math.max(0, 0.0169 - (y - 0.65) ** 2)) : 0.13 * along ** 0.8;
  const near = step(0.79, 0.765, y);
  return [step(wide + 0.012, wide - 0.012, Math.abs(x)) * step(0, 0.35, along) * near, 1];
}

// A drawn star of impact: uneven points, so it does not look like a symbol.
function spark(x, y, _time, seed) {
  const points = 9;
  const turn = (Math.atan2(y, x) / (2 * Math.PI) + 1) * points;
  const index = Math.round(turn) % points;
  const long = index % 2 === 0 ? mix(0.66, 0.84, chance(index, 7, seed))
    : mix(0.36, 0.52, chance(index, 8, seed));
  const off = Math.abs(turn - Math.round(turn)) * 2;
  const reach = mix(0.2, long, (1 - off) ** 1.9);
  const far = Math.hypot(x, y);
  return [step(reach + 0.012, reach - 0.012, far), mix(1, 0.82, step(0.2, 0.7, far))];
}

// The path of a blade, bulging upward: the head runs ahead, the tail is eaten up behind it.
function slash(x, y, time, seed) {
  const far = Math.hypot(x, y + 0.5);
  const turn = Math.atan2(x, y + 0.5) / 1.4; // -1 at the left end, 1 at the right end
  const head = mix(0.15, 1, step(0, 0.25, time));
  const tail = mix(-1.05, 0.55, step(0.2, 1, time));
  if (Math.abs(turn) >= 1 || turn > head || turn < tail) return [0, 1];
  const along = (turn - tail) / (head - tail);
  const ends = step(0, 0.5, along) * step(0, 0.3, head - turn) * step(1, 0.7, Math.abs(turn));
  const thick = 0.62 * ends * mix(1, 0.3, time);
  const depth = (0.84 - far) / Math.max(thick, 0.001); // 0 on the outer edge, 1 on the inner one
  const grain = hills(far * 26, turn * 3, seed); // thin lines along the path
  const inner = step(1, 0.45, depth + grain * 0.45);
  return [step(0.846, 0.83, far) * inner * step(0, 0.04, thick),
    mix(1, 0.72, step(0.15, 0.5, depth))];
}

function billow(x, y, time, seed) {
  const grown = mix(0.8, 1.14, step(0, 0.3, time));
  let sum = 0;
  for (let index = 0; index < 8; index += 1) {
    const angle = (index + chance(index, 1, seed) * 0.7) * (Math.PI / 3.5);
    const out = index === 7 ? 0.1 : mix(0.28, 0.42, chance(index, 2, seed)) * grown;
    const size = (index === 7 ? 0.4 : mix(0.24, 0.36, chance(index, 3, seed))) * grown;
    const gap = Math.hypot(x - Math.cos(angle) * out, y - Math.sin(angle) * out);
    sum += Math.exp((size - gap) / 0.07);
  }
  return 0.07 * Math.log(sum); // a union with soft seams, or the ball looks like a rock
}

// A ball of smoke that is eaten from within: the limit of the noise rises with the time.
function smoke(x, y, time, seed) {
  const bend = 0.16;
  const bentX = x + (cloud(x * 2.4, y * 2.4 + time, seed + 10) - 0.5) * bend * 2;
  const bentY = y + (cloud(x * 2.4 + 9, y * 2.4 + time, seed + 20) - 0.5) * bend * 2;
  const deep = billow(bentX, bentY, time, seed);
  const grain = cloud(x * 2.6 + 3, y * 2.6 - time * 0.7, seed + 30);
  const limit = mix(-0.1, 0.8, clamp((time - 0.25) / 0.75));
  const left = step(limit - 0.03, limit + 0.09, grain + Math.min(deep, 0.15));
  const lit = deep - billow(bentX - 0.1, bentY + 0.13, time, seed); // light from the upper left
  return [step(-0.01, 0.035, deep) * left, mix(1, 0.66, step(-0.12, 0.12, -lit))];
}

// `cover` is the solid part of a cell, averaged over the pictures; the tests measure it again.
export const SHAPES = {
  dot: { draw: dot, grid: 1, cover: 0.1 },
  ring: { draw: ring, grid: 1, cover: 0.12 },
  streak: { draw: streak, grid: 1, cover: 0.06 },
  spark: { draw: spark, grid: 1, cover: 0.11 },
  slash: { draw: slash, grid: 4, cover: 0.04 },
  smoke: { draw: smoke, grid: 4, cover: 0.28 },
};

export function drawTexture(name, { seed = 1, cell = CELL } = {}) {
  const { draw, grid } = SHAPES[name];
  const size = cell * grid;
  const pixels = Buffer.alloc(size * size * 4, 255);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const frame = Math.floor(row / cell) * grid + Math.floor(column / cell);
      const x = ((column % cell) + 0.5) / (cell / 2) - 1;
      const y = 1 - ((row % cell) + 0.5) / (cell / 2);
      const [solid, light] = draw(x, y, grid > 1 ? frame / (FRAMES - 1) : 0, seed);
      const room = step(EDGE, EDGE - 0.08, Math.max(Math.abs(x), Math.abs(y)));
      const at = (row * size + column) * 4;
      pixels.fill(Math.round(clamp(light) * 255), at, at + 3);
      pixels[at + 3] = Math.round(clamp(solid) * room * 255);
    }
  }
  return { width: size, height: size, pixels };
}
