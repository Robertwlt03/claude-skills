// Draws what repeats or fills a surface: tiles, joining tiles, a far background, textures, effect
// shapes and a palette picture. Everything wraps around, so that it has no seam.
import { NUMBERS } from "./joins.mjs";
import { blank, setPixel } from "./pixel-maps.mjs";
import { rgbOf } from "./pictures.mjs";

/** Random numbers from 0 to 1 that a seed repeats exactly. */
export function randomOf(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
const wrap = (value, size) => ((value % size) + size) % size;

/** Paints every pixel; `paint(x, y)` gives a color, [r, g, b, a] or null for clear. */
function fill(width, height, paint) {
  const picture = blank(width, height);
  for (let i = 0; i < width * height; i += 1) {
    const color = paint(i % width, Math.floor(i / width));
    if (Array.isArray(color)) picture.rgba.set(color, i * 4);
    else if (color) setPixel(picture, i % width, Math.floor(i / width), color);
  }
  return picture;
}

// Small marks on a ground: offsets with a color role.
const TUFTS = [[[0, 0, "f"], [1, 1, "f"], [2, 0, "f"]], [[0, 1, "f"], [1, 0, "f"]],
  [[0, 0, "e"], [0, 1, "f"]], [[0, 0, "f"], [1, 0, "f"]]];
const STONES = [[[0, 0, "p"], [1, 0, "p"], [0, 1, "m"], [1, 1, "m"]], [[0, 0, "m"], [1, 0, "m"]],
  [[0, 0, "p"], [0, 1, "m"]]];

/** One mark per field of 8 by 8 or so, moved at random: never a row, never a clump. */
function scatter(size, marks, random, { keep = 0, chance = 1 } = {}) {
  const spots = new Map();
  const fields = Math.max(2, Math.round(size / 8));
  const field = size / fields;
  for (let i = 0; i < fields * fields; i += 1) {
    const mark = marks[Math.floor(random() * marks.length)];
    const shift = (i % (2 * fields) >= fields ? field / 2 : 0) + random() * (field - 3);
    const [left, top] = [(i % fields) * field + shift,
      Math.floor(i / fields) * field + random() * (field - 2)];
    if (random() > chance) continue;
    for (const [dx, dy, role] of mark) {
      const [x, y] = [wrap(Math.floor(left) + dx, size), wrap(Math.floor(top) + dy, size)];
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      if (edge >= keep) spots.set(y * size + x, role);
    }
  }
  return spots;
}

export function grassTile(size, colorOf, seed) {
  const spots = scatter(size, TUFTS, randomOf(seed), { keep: 1 });
  return fill(size, size, (x, y) => colorOf(spots.get(y * size + x) ?? "l"));
}

/** Flagstones in two rows, the second one shifted, each with a light top and a dark joint. */
export function stoneTile(size, colorOf, seed) {
  const random = randomOf(seed);
  const spots = scatter(size, [[[0, 0, "g"]], [[0, 0, "n"]], [[0, 0, "n"], [1, 0, "n"]]], random,
    { chance: 0.5 });
  const half = size / 2;
  const cuts = [[0, Math.round(size * 0.56)], [Math.round(size * 0.25), Math.round(size * 0.87)]];
  return fill(size, size, (x, y) => {
    const row = y < half ? 0 : 1;
    const depth = y - row * half;
    if (depth === half - 1 || cuts[row].includes(x)) return colorOf("n");
    if (depth === 0) return colorOf("g");
    return colorOf(spots.get(y * size + x) ?? "s");
  });
}

/** How far inside the upper ground a point lies, -0.5 to 0.5; it meets the sides squarely. */
const FIELDS = {
  corners(number, u, v) {
    const on = [1, 2, 4, 8].map((part) => Boolean(number & part));
    const away = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => 0.5 - Math.hypot(u - x, v - y));
    const count = on.filter(Boolean).length;
    if (count === 0 || count === 4) return count ? 0.5 : -0.5;
    if (count === 1) return away[on.indexOf(true)];
    if (count === 3) return -away[on.indexOf(false)];
    if (on[0] === on[2]) return Math.max(...away.filter((_, i) => on[i]));
    if (on[0] === on[1]) return on[0] ? 0.5 - v : v - 0.5;
    return on[0] ? 0.5 - u : u - 0.5;
  },
  edges(number, u, v) {
    const arms = [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]].filter((_, i) => number & (2 ** i));
    const far = arms.map(([x, y]) => (x === 0.5
      ? Math.hypot(u - 0.5, Math.max(0, y ? 0.5 - v : v - 0.5))
      : Math.hypot(v - 0.5, Math.max(0, x ? 0.5 - u : u - 0.5))));
    return 0.27 - Math.min(Math.hypot(u - 0.5, v - 0.5) - (arms.length ? 0 : 0.06), ...far);
  },
  blob(number, u, v) {
    const [rim, round] = [0.25, 0.2];
    // How deep the point lies behind the rim of each side that has no neighbor.
    const [up, right, down, left] = [[1, v], [4, 1 - u], [16, 1 - v], [64, u]].map(([part, far]) =>
      (number & part ? 1 : far - rim));
    const outer = [[up, left], [up, right], [down, right], [down, left]].map(([one, two]) =>
      (one < round && two < round ? round - Math.hypot(round - one, round - two) : 1));
    const inner = [[2, 5, 1, 0], [8, 20, 1, 1], [32, 80, 0, 1], [128, 65, 0, 0]]
      .filter(([part, sides]) => (number & sides) === sides && !(number & part))
      .map(([, , x, y]) => Math.hypot(u - x, v - y) - rim);
    return Math.min(up, right, down, left, ...outer, ...inner);
  },
};

/** The tiles of one scheme: grass on earth, for edges an earth way in grass. */
export function joiningTiles(scheme, size, colorOf, seed) {
  const [over, under] = scheme === "edges" ? ["t", "l"] : ["l", "t"];
  return NUMBERS[scheme].map((number) => {
    const random = randomOf(seed + number);
    const tufts = scatter(size, TUFTS, random, { keep: 2, chance: 0.7 });
    const stones = scatter(size, STONES, random, { keep: 2, chance: 0.6 });
    const turn = random() * 6.3;
    return fill(size, size, (x, y) => {
      const [u, v] = [(x + 0.5) / size, (y + 0.5) / size];
      // The border wanders inside the tile and is exact at its sides, where the neighbor begins.
      const calm = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      const wander = 0.07 * calm * Math.sin(u * 9 + v * 7 + turn);
      const inside = (FIELDS[scheme](number, u, v) + wander) * size;
      const grass = over === "l" ? inside : -inside;
      if (grass > 0 && grass <= 1) return colorOf("e");
      if (grass <= 0 && grass > -1.5) return colorOf("m");
      const mark = (grass > 2.5 ? tufts : grass < -3 ? stones : null)?.get(y * size + x);
      return colorOf(mark ?? (inside > 0 ? over : under));
    });
  });
}

/** Three ranges of hills under a flat sky, paler with distance, calm behind the action. */
export function hills(width, height, colorOf, seed) {
  const random = randomOf(seed);
  const ranges = [[0.5, 0.08, "g"], [0.68, 0.06, "s"], [0.85, 0.05, "n"]]
    .map(([at, tall, role]) => ({ at, tall, role,
      turns: [0, 1, 2].map(() => random() * 2 * Math.PI) }));
  const line = ({ at, tall, turns }, x) => at + tall * turns.reduce((sum, turn, i) =>
    sum + Math.sin((x / width) * 2 * Math.PI * (i * 2 + 1) + turn) / (i * 2 + 1.5), 0);
  const [sunX, sunY, sunR] = [width * (0.25 + random() / 2), height * 0.24, height * 0.085];
  return fill(width, height, (x, y) => {
    const front = ranges.findLast((range) => y / height > line(range, x));
    if (front) return colorOf(front.role);
    return colorOf(Math.hypot(x + 0.5 - sunX, y + 0.5 - sunY) < sunR ? "w" : "b");
  });
}

/** Every palette color as one even field, four to a row, for models that share one texture. */
export function paletteTexture(width, height, palette) {
  const rows = Math.ceil(palette.length / 4);
  return fill(width, height, (x, y) => palette[(Math.floor((y * rows) / height) * 4
    + Math.floor((x * 4) / width)) % palette.length]);
}

/** Smooth noise that wraps: `cells` waves across the picture, values about -1 to 1. */
function noiseOf(random, cells) {
  const grid = Float64Array.from({ length: cells * cells }, () => random() * 2 - 1);
  const ease = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const [x, y] = [wrap(u, 1) * cells, wrap(v, 1) * cells];
    const [left, top] = [Math.floor(x), Math.floor(y)];
    const [a, b] = [ease(x - left), ease(y - top)];
    const at = (dx, dy) => grid[((top + dy) % cells) * cells + ((left + dx) % cells)];
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
  };
}

/** Lighter or darker by `amount` of 255, clipped. */
const shade = (rgb, amount) => [...rgb.map((value) =>
  Math.max(0, Math.min(255, Math.round(value + amount)))), 255];

/** Painted grass: broad calm patches and short blades in the same green, for stylized worlds. */
export function paintedTexture(size, colorOf, seed) {
  const random = randomOf(seed);
  const [broad, middle] = [noiseOf(random, 4), noiseOf(random, 9)];
  const light = new Float32Array(size * size);
  const blades = 900;
  for (let n = 0; n < blades; n += 1) {
    const [x, y, tall] = [random() * size, random() * size, size * (0.018 + random() * 0.02)];
    const [lean, tone] = [(random() - 0.5) * tall * 0.8, 5 + random() * 8];
    for (let t = 0; t < 1; t += 0.5 / tall) {
      const wide = (1 - t) * size * 0.0035;
      for (let dx = -wide; dx <= wide; dx += 0.5) {
        const at = Math.floor(wrap(y - t * tall, size)) * size
          + Math.floor(wrap(x + dx + lean * t * t, size));
        light[at] = tone * (0.4 + 0.6 * t);
      }
    }
  }
  const base = rgbOf(colorOf("f"));
  return fill(size, size, (x, y) => {
    const patch = broad(x / size, y / size) * 7 + middle(x / size, y / size) * 4;
    return shade(base, Math.round(patch / 3) * 3 + light[y * size + x]);
  });
}

/** Dry earth with grain and half sunken pebbles, lit evenly: a stand-in for a scanned ground. */
export function earthTexture(size, colorOf, seed) {
  const random = randomOf(seed);
  const layers = [4, 8, 16, 32, 64, 128, 256].map((cells, i) =>
    [noiseOf(random, cells), 0.72 ** i]);
  const height = (u, v) => layers.reduce((sum, [noise, weight]) => sum + noise(u, v) * weight, 0);
  const [dark, pale, stone] = ["m", "t", "g"].map((role) => rgbOf(colorOf(role)));
  const pebbles = new Map();
  for (let n = 0; n < 420; n += 1) {
    const [x, y] = [random() * size, random() * size];
    const r = size * (0.003 + 0.011 * random() ** 3);
    const [flat, turn, tone] = [0.6 + random() * 0.35, random() * Math.PI, random() * 46 - 34];
    const reach = Math.ceil(r + 2);
    for (let i = 0; i < (2 * reach) ** 2; i += 1) {
      const [dx, dy] = [(i % (2 * reach)) - reach, Math.floor(i / (2 * reach)) - reach];
      const along = dx * Math.cos(turn) + dy * Math.sin(turn);
      const across = (dy * Math.cos(turn) - dx * Math.sin(turn)) / flat;
      const far = Math.hypot(along, across) / r;
      if (far > 1.25) continue;
      const at = Math.floor(wrap(y + dy, size)) * size + Math.floor(wrap(x + dx, size));
      if (far <= 1 || !pebbles.has(at)) pebbles.set(at, [far, tone]);
    }
  }
  return fill(size, size, (x, y) => {
    const [u, v] = [x / size, y / size];
    const rough = height(u, v);
    const mix = Math.max(0, Math.min(1, 0.5 + rough * 0.42));
    const earth = dark.map((value, c) => value + (pale[c] - value) * mix);
    const grain = (layers[6][0](u, v) + layers[5][0](u, v)) * 7;
    const [far, tone] = pebbles.get(y * size + x) ?? [9, 0];
    if (far > 1.25) return shade(earth, grain);
    if (far > 1) return shade(earth, grain - 26 * (1.25 - far) * 4);
    return shade(stone.map((value, c) => value * 0.72 + earth[c] * 0.28),
      tone + grain - 22 * far ** 3);
  });
}

// Effect shapes: how solid a point is, by distance from the middle and place, 1 at the edge.
const EFFECTS = {
  glow: (far) => Math.max(0, 1 - far) ** 2.2,
  ring: (far) => Math.exp(-(((far - 0.72) / 0.085) ** 2)) * (far < 0.97 ? 1 : 0),
  spark: (far, x, y) => Math.min(1, 3.2 * Math.max(0, 0.96 - Math.sqrt(Math.abs(x))
    - Math.sqrt(Math.abs(y)))) + 0.5 * Math.max(0, 1 - far * 1.6) ** 3,
};
/** A white shape on clear ground, to be tinted in the engine. */
export function effect(name, size, colorOf) {
  const white = rgbOf(colorOf("w"));
  return fill(size, size, (x, y) => {
    const [dx, dy] = [(x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1];
    const solid = EFFECTS[name](Math.hypot(dx, dy), dx, dy);
    return [...white, Math.round(255 * Math.min(1, solid))];
  });
}
export const effectNames = Object.keys(EFFECTS);
