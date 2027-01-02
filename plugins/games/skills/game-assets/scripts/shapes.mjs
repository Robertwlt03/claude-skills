// Icons as shapes on a field of 100 by 100: each part is a function that gives the distance to its
// edge, below zero inside. So one drawing fits every size, smooth or with hard pixels.
import { blank, setPixel } from "./pixel-maps.mjs";
import { hexOf, rgbOf } from "./pictures.mjs";

const circle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
/** A straight line with round ends and the given half width. */
const bar = (ax, ay, bx, by, r) => (x, y) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) - r;
};
/** A polygon from corner points; `round` softens its corners and makes it that much larger. */
const poly = (points, round = 0) => (x, y) => {
  let [away, inside] = [Infinity, false];
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    away = Math.min(away, bar(ax, ay, bx, by, 0)(x, y));
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  });
  return (inside ? -away : away) - round;
};
const box = (x1, y1, x2, y2, r) =>
  poly([[x1 + r, y1 + r], [x2 - r, y1 + r], [x2 - r, y2 - r], [x1 + r, y2 - r]], r);
const any = (...parts) => (x, y) => Math.min(...parts.map((part) => part(x, y)));
const both = (...parts) => (x, y) => Math.max(...parts.map((part) => part(x, y)));
const without = (part, hole) => (x, y) => Math.max(part(x, y), -hole(x, y));
const moved = (part, dx, dy) => (x, y) => part(x - dx, y - dy);

const heart = any(circle(32, 38, 20), circle(68, 38, 20),
  poly([[17.93, 52.21], [50, 84], [82.07, 52.21], [68, 38], [32, 38]]));
const flask = any(circle(50, 62, 28), box(40, 16, 60, 50, 2));
const gem = poly([[30, 20], [70, 20], [88, 42], [50, 84], [12, 42]], 1);
const blade = poly([[85, 15], [83, 29], [44, 68], [32, 56], [71, 17]], 1);
const chest = box(12, 24, 88, 82, 7);

/** Parts from back to front: [color role, distance function, "ink" when it gets its own line]. */
export const SHAPES = {
  coin: [["y", circle(50, 50, 38), "ink"], ["p", without(circle(50, 50, 38), circle(45, 45, 37))],
    ["p", without(circle(50, 50, 26), circle(50, 50, 21))],
    ["p", poly([[50, 36], [61, 50], [50, 64], [39, 50]], 1)],
    ["w", both(without(circle(50, 50, 34), circle(51.5, 51.5, 32)),
      poly([[8, 42], [42, 8], [52, 20], [20, 52]]))]],
  heart: [["r", heart, "ink"], ["d", both(without(heart, moved(heart, -5, -5)),
    any(box(56, 0, 100, 100, 0), box(0, 60, 100, 100, 0)))],
    ["w", bar(25, 38, 33, 28, 4)]],
  key: [["y", any(without(circle(30, 50, 20), circle(30, 50, 8)), bar(50, 50, 86, 50, 5),
    box(66, 50, 74, 68, 1.5), box(80, 50, 88, 72, 1.5)), "ink"],
  ["p", any(without(circle(30, 50, 20), any(circle(28, 46, 20), circle(30, 50, 8))),
    box(50, 51, 89, 55, 1), box(71, 52, 74, 68, 1), box(85, 52, 88, 72, 1))],
  ["w", both(without(circle(30, 50, 17), circle(30, 50, 13)), box(8, 28, 29, 46, 1))]],
  potion: [["g", flask, "ink"], ["s", both(circle(50, 62, 23), box(0, 0, 100, 54, 0))],
    ["r", both(circle(50, 62, 23), box(0, 54, 100, 100, 0))],
    ["d", both(without(circle(50, 62, 23), circle(44, 56, 24)), box(0, 54, 100, 100, 0))],
    ["w", any(bar(33, 50, 31, 62, 3), circle(46, 66, 3.2), circle(57, 72, 2.4))],
    ["t", box(37, 9, 63, 21, 3), "ink"]],
  gem: [["b", gem, "ink"], ["u", both(gem, poly([[62, 42], [99, 42], [50, 99]]))],
    ["w", both(gem, poly([[26, 9], [48, 9], [36, 42], [1, 42]]))],
    ["u", both(gem, poly([[66, 9], [80, 9], [99, 42], [62, 42]]))],
    ["g", both(gem, poly([[1, 42], [36, 42], [50, 99]]))]],
  sword: [["w", blade, "ink"], ["g", both(blade, poly([[88, 12], [92, 40], [38, 78], [36, 62]]))],
    ["t", bar(37, 63, 20, 80, 5), "ink"], ["y", bar(26, 51, 49, 74, 5), "ink"],
    ["y", circle(17, 83, 7), "ink"]],
  chest: [["t", chest, "ink"], ["p", box(17, 29, 83, 36, 3)],
    ["m", both(chest, box(0, 74, 100, 90, 0))],
    ["y", box(10, 46, 90, 55, 1.5), "ink"], ["y", box(40, 40, 60, 66, 4), "ink"],
    ["k", any(circle(50, 51, 3.6), bar(50, 52, 50, 58, 1.8))]],
};

/** The color role at one point, or null. The line has the width `ink`, in units of the field. */
function roleAt(parts, x, y, ink) {
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const [role, distance, own] = parts[i];
    const away = distance(x, y);
    if (away <= 0) return role;
    if (own && away <= ink) return "k";
  }
  return null;
}

/** The most frequent role; with `mix` the mean color of all samples that hit something. */
function colorFrom(hits, colorOf, mix) {
  const colors = hits.map((role) => colorOf(role));
  if (!mix) {
    const counts = Map.groupBy(colors, (hex) => hex);
    return [...counts].reduce((best, next) => (next[1].length > best[1].length ? next : best))[0];
  }
  const sum = [0, 0, 0];
  for (const hex of colors) rgbOf(hex).forEach((value, c) => { sum[c] += value; });
  return hexOf(...sum.map((value) => Math.round(value / colors.length)));
}

/**
 * Draws one icon. `soft` gives smooth edges by 16 samples a pixel, otherwise every pixel is solid
 * or clear; `mix` allows colors between two parts, which an exact palette forbids.
 */
export function drawShape(parts, [width, height], colorOf, { line = 0, soft = true, mix = true }) {
  const picture = blank(width, height);
  const size = Math.min(width, height);
  const [left, top] = [(width - size) / 2, height - size];
  const shrink = 100 / size;
  const ink = line * shrink;
  const steps = soft ? 4 : 1;
  const all = Array.from({ length: steps * steps }, (_, s) => s);
  const corners = [0, steps - 1, all.length - steps, all.length - 1];
  // The outline must stay inside the cell, so a thick one makes the drawing a little smaller.
  const fit = 1 + Math.max(0, ink - 7) / 42;
  const at = (pixel, from, s) => 50 + ((pixel - from + (s + 0.5) / steps) * shrink - 50) * fit;
  for (let i = 0; i < width * height; i += 1) {
    const [x, y] = [i % width, Math.floor(i / width)];
    const sample = (s) => roleAt(parts, at(x, left, s % steps), at(y, top, Math.floor(s / steps)),
      ink * fit);
    // Four equal corners mean one even pixel, and most pixels are.
    const ends = corners.map(sample);
    const even = ends.every((role) => role === ends[0]);
    const hits = (even ? [ends[0]] : all.map(sample)).filter(Boolean);
    if (!hits.length) continue;
    setPixel(picture, x, y, colorFrom(hits, colorOf, mix),
      even ? 255 : Math.round((hits.length / all.length) * 255));
  }
  return picture;
}
