// Measures pictures: colors against a palette, edges, outline, pixel size, lightness, tile seams.
const OPAQUE = 128; // from this alpha on a pixel belongs to the figure
const LINEAR = Float64Array.from({ length: 256 }, (_, i) =>
  (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const rad = Math.PI / 180;

export const hexOf = (r, g, b) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
export function rgbOf(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`"${hex}" is no color like #16130f`);
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
}

const curve = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116);
export function labOf(r, g, b) {
  const [R, G, B] = [LINEAR[r], LINEAR[g], LINEAR[b]];
  const x = curve((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047);
  const y = curve(0.2126729 * R + 0.7151522 * G + 0.072175 * B);
  const z = curve((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Color difference CIEDE2000; about 1 is just visible, 10 is clearly another color. */
export function colorDistance([l1, a1, b1], [l2, a2, b2]) {
  const mean7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7;
  const g = 1.5 - 0.5 * Math.sqrt(mean7 / (mean7 + 25 ** 7));
  const [c1, c2] = [Math.hypot(a1 * g, b1), Math.hypot(a2 * g, b2)];
  const hue = (a, b) => (a || b ? (Math.atan2(b, a) / rad + 360) % 360 : 0);
  const [h1, h2] = [hue(a1 * g, b1), hue(a2 * g, b2)];
  const gray = c1 * c2 === 0;
  let turn = gray ? 0 : h2 - h1;
  if (turn > 180) turn -= 360;
  if (turn < -180) turn += 360;
  let h = gray ? h1 + h2 : (h1 + h2) / 2;
  if (!gray && Math.abs(h1 - h2) > 180) h += h < 180 ? 180 : -180;
  const [l, c] = [(l1 + l2) / 2, (c1 + c2) / 2];
  const t = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad)
    + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad);
  const dl = (l2 - l1) / (1 + (0.015 * (l - 50) ** 2) / Math.sqrt(20 + (l - 50) ** 2));
  const dc = (c2 - c1) / (1 + 0.045 * c);
  const dh = (2 * Math.sqrt(c1 * c2) * Math.sin((turn / 2) * rad)) / (1 + 0.015 * c * t);
  const twist = -2 * Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7))
    * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
  return Math.sqrt(dl ** 2 + dc ** 2 + dh ** 2 + twist * dc * dh);
}

export function median(list) {
  return percentile(list, 0.5);
}
export function percentile(list, share) {
  if (!list.length) return Number.NaN;
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

const alphaAt = ({ width, height, rgba }, x, y) =>
  (x < 0 || y < 0 || x >= width || y >= height ? -1 : rgba[(y * width + x) * 4 + 3]);
const inFigure = (picture, x, y) => alphaAt(picture, x, y) >= OPAQUE;

/** Share of pixels that are neither clear nor solid, and share that is fully clear. */
export function alphaShares({ rgba }) {
  let [soft, clear] = [0, 0];
  for (let at = 3; at < rgba.length; at += 4) {
    if (rgba[at] === 0) clear += 1;
    else if (rgba[at] < 255) soft += 1;
  }
  return { soft: soft / (rgba.length / 4), clear: clear / (rgba.length / 4) };
}

/** How often each color occurs among the visible pixels. `keep` bits per channel stay. */
export function colorsOf({ rgba }, keep = 8) {
  const mask = (0xff << (8 - keep)) & 0xff;
  const counts = new Map();
  for (let at = 0; at < rgba.length; at += 4) {
    if (rgba[at + 3] < OPAQUE) continue;
    const key = ((rgba[at] & mask) << 16) | ((rgba[at + 1] & mask) << 8) | (rgba[at + 2] & mask);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

const split = (key) => [key >> 16, (key >> 8) & 255, key & 255];

/** Colors that are not in the palette at all: for pixel art, where one is already too many. */
export function foreignColors(picture, palette) {
  const allowed = new Set(palette.map((hex) => hex.toLowerCase()));
  return [...colorsOf(picture)].map(([key, count]) => ({ hex: hexOf(...split(key)), count }))
    .filter(({ hex }) => !allowed.has(hex)).sort((a, b) => b.count - a.count);
}

/** Share of the figure whose nearest palette color is further away than `limit`. */
export function offPalette(picture, palette, limit) {
  const labs = palette.map((hex) => labOf(...rgbOf(hex)));
  let [off, all, worst, worstHex] = [0, 0, 0, ""];
  for (const [key, count] of colorsOf(picture, colorsOf(picture).size > 2e4 ? 5 : 8)) {
    const lab = labOf(...split(key));
    const distance = Math.min(...labs.map((other) => colorDistance(lab, other)));
    all += count;
    if (distance > limit) off += count;
    if (distance > worst) [worst, worstHex] = [distance, hexOf(...split(key))];
  }
  return { share: all ? off / all : 0, worst, worstHex };
}

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Median outline width in pixels, and the share of the edge that has no outline at all. */
export function outlineOf(picture, hex, closeness = 12) {
  const target = labOf(...rgbOf(hex));
  const known = new Map();
  const isLine = (x, y) => {
    if (!inFigure(picture, x, y)) return false;
    const at = (y * picture.width + x) * 4;
    const key = (picture.rgba[at] << 16) | (picture.rgba[at + 1] << 8) | picture.rgba[at + 2];
    if (!known.has(key)) known.set(key, colorDistance(labOf(...split(key)), target) <= closeness);
    return known.get(key);
  };
  const widths = [];
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (!inFigure(picture, x, y)) continue;
      // Walk inward from every side that is clear; the shortest way is the width.
      const walks = WAYS.filter(([dx, dy]) => {
        const before = alphaAt(picture, x - dx, y - dy);
        // A thin line that climbs in steps closes a corner from both sides, so nothing is open.
        const closed = dx && dy && isLine(x - dx, y) && isLine(x, y - dy);
        return before >= 0 && before < OPAQUE && !closed;
      }).map(([dx, dy]) => {
        let n = 0;
        while (isLine(x + dx * n, y + dy * n)) n += 1;
        return n * Math.hypot(dx, dy);
      });
      if (walks.length) widths.push(Math.min(...walks));
    }
  }
  const line = widths.filter((width) => width > 0);
  return { width: median(line), gaps: 1 - line.length / widths.length };
}

/** How many times a pixel picture was enlarged; 1 is original size, 0 means "cannot tell". */
export function pixelSizeOf({ width, height, rgba }) {
  const words = new Uint32Array(rgba.buffer, rgba.byteOffset, width * height);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let [size, changes] = [0, 0];
  const scan = (outer, inner, at) => {
    for (let o = 0; o < outer; o += 1) {
      for (let i = 1; i < inner; i += 1) {
        if (words[at(o, i)] === words[at(o, i - 1)]) continue;
        size = gcd(size, i);
        changes += 1;
      }
    }
  };
  scan(height, width, (y, x) => y * width + x);
  scan(width, height, (x, y) => y * width + x);
  return changes < 8 ? 0 : gcd(gcd(size, width), height);
}

const WINDOW = 24;
/** The step of the grid on which all given places lie, or 1 when chance explains it as well. */
function gridStep(across, down) {
  for (const step of [8, 7, 6, 5, 4, 3, 2]) {
    const lies = (places) => new Set(places.map((place) => place % step)).size < 2;
    const proof = step ** (across.length + down.length - 2);
    if (proof > 1e5 && across.length > 1 && down.length > 1 && lies(across) && lies(down)) {
      return step;
    }
  }
  return 1;
}

/**
 * A part of the picture whose drawn pixels are larger than `wanted`, such as a pasted eye at double
 * size. Looks through windows of 24 pixels; each needs enough edges to rule out chance.
 */
export function coarsePartOf({ width, height, rgba }, wanted = 1) {
  const words = new Uint32Array(rgba.buffer, rgba.byteOffset, width * height);
  const places = (left, top, dx, dy) => {
    const found = new Set();
    for (let i = 0; i < WINDOW * WINDOW; i += 1) {
      const [x, y] = [left + (i % WINDOW), top + Math.floor(i / WINDOW)];
      if (x < 1 || y < 1 || x >= width || y >= height) continue;
      const at = y * width + x;
      if (words[at] !== words[at - dx - dy * width]) found.add(dx ? x : y);
    }
    return [...found];
  };
  const stepBy = WINDOW / 4;
  const [columns, rows] = [width, height].map((side) =>
    Math.max(1, Math.ceil((side - WINDOW) / stepBy) + 1));
  let worst = null;
  for (let i = 0; i < columns * rows; i += 1) {
    const [x, y] = [(i % columns) * stepBy, Math.floor(i / columns) * stepBy];
    const size = gridStep(places(x, y, 1, 0), places(x, y, 0, 1));
    if (size > wanted && size > (worst?.size ?? 1)) worst = { size, x, y };
  }
  return worst;
}

/** Lightness L* of the visible pixels, 0 black to 100 white. */
export function lightnessOf(picture) {
  const list = [];
  const step = Math.max(1, Math.floor(picture.rgba.length / 4 / 2e5)) * 4;
  for (let at = 0; at < picture.rgba.length; at += step) {
    if (picture.rgba[at + 3] >= OPAQUE) list.push(labOf(...picture.rgba.subarray(at, at + 3))[0]);
  }
  return list;
}

/**
 * How far the figure stands out from the range that most of the ground covers: the distance that a
 * third of its pixels reach. The middle value would fail a bright key with a dark outline.
 */
export function lightnessGap(figure, ground) {
  const [low, high] = [percentile(ground, 0.1), percentile(ground, 0.9)];
  const away = lightnessOf(figure).map((light) => Math.max(0, low - light, light - high));
  return { low, high, gap: percentile(away, 2 / 3) };
}

/** Step across the wrapped edge, compared with the largest step between two rows inside. */
export function seamOf({ width, height, rgba }, way) {
  const [along, across] = way === "x" ? [width, height] : [height, width];
  const light = (a, c) => {
    const at = (way === "x" ? c * width + a : a * width + c) * 4;
    return labOf(rgba[at], rgba[at + 1], rgba[at + 2])[0];
  };
  const step = (a, b) => {
    let sum = 0;
    for (let c = 0; c < across; c += 1) sum += Math.abs(light(a, c) - light(b, c));
    return sum / across;
  };
  let inside = 0;
  for (let a = 1; a < along; a += 1) inside = Math.max(inside, step(a - 1, a));
  return { seam: step(along - 1, 0), inside };
}

const GRID = 32;
/** The figure as a black shape on a 32 by 32 grid, same height for all, feet at the bottom. */
export function shapeOf(picture) {
  let [left, top, right, bottom] = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (!inFigure(picture, x, y)) continue;
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
    }
  }
  const scale = Math.max(right - left + 1, bottom - top + 1) / GRID;
  const middle = (left + right + 1) / 2;
  return Uint8Array.from({ length: right < 0 ? 0 : GRID * GRID }, (_, i) => Number(inFigure(picture,
    Math.floor(middle + ((i % GRID) + 0.5 - GRID / 2) * scale),
    Math.floor(bottom + 1 - (GRID - Math.floor(i / GRID) - 0.5) * scale))));
}

/** Shared area of two shapes divided by their joint area: 1 is the same outline. */
export function overlapOf(one, two) {
  let [both, any] = [0, 0];
  one.forEach((value, i) => {
    both += value & two[i];
    any += value | two[i];
  });
  return any ? both / any : 0;
}
