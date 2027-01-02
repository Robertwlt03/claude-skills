// Sets of joining tiles, named by a number at the end. The number is a sum:
//   corners: top left 1, top right 2, bottom right 4, bottom left 8 belong to the upper ground;
//            16 tiles, <set>_00.png to <set>_15.png
//   edges:   up 1, right 2, down 4, left 8 lead on to the neighbor; 16 tiles, named the same way
//   blob:    the neighbor above 1, above right 2, right 4, below right 8, below 16, below left 32,
//            left 64, above left 128 has the same ground; 47 tiles, <set>_000.png to <set>_255.png.
//            A corner counts only when both sides beside it do, which leaves 47 of 256 sums
// Which tiles may stand side by side, a test map with all of them, and a check of every such pair.
import { colorDistance, labOf } from "./pictures.mjs";

// The parts of the sum on each side, and where the neighbor on that side has the same parts.
export const SCHEMES = {
  corners: { right: [[2, 1], [4, 8]], below: [[8, 1], [4, 2]] },
  edges: { right: [[2, 8]], below: [[4, 1]] },
  blob: { right: [[4, 64], [2, 128], [8, 32]], below: [[16, 1], [8, 2], [32, 128]] },
};
const AROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
/** Corners without both their sides say nothing and are dropped from the sum. */
const withoutLooseCorners = (sum) => [1, 3, 5, 7].reduce((left, corner) => {
  const sides = 2 ** (corner - 1) | 2 ** ((corner + 1) % 8);
  return (left & sides) === sides ? left : left & ~(2 ** corner);
}, sum);
const SIXTEEN = Array.from({ length: 16 }, (_, n) => n);
/** Every number a complete set has; the first one shows no neighbor, the last one all. */
export const NUMBERS = { corners: SIXTEEN, edges: SIXTEEN,
  blob: Array.from({ length: 256 }, (_, n) => n).filter((n) => withoutLooseCorners(n) === n) };
/** How much of a side may differ: the inner corners of a blob tile are small. */
const MAX_SHARE = { corners: 0.25, edges: 0.25, blob: 0.12 };
/** A number as it stands in a file name. */
export const padded = (number, scheme) => String(number).padStart(scheme === "blob" ? 3 : 2, "0");
const MAPS = {
  // One sign per corner of the map, # is the upper ground. Every tile occurs.
  corners: ["............", "..###.#.##..", ".#####.####.", ".####..###..", "..##.#......",
    "....##..##..", ".##....####.", ".####.####..", "..##....#...", "............"],
  // One sign per tile, # is a way. Every tile occurs.
  edges: ["#.#####.#", "....#...#", "#######.#", "#.#.#.###", "###.#.#..", "..#######",
    "#.#...#.."],
  // One sign per tile, # is the ground. Every tile occurs.
  blob: [".#.##...#.##.#", "####..#######.", "##.#####..###.", "##.#.##...#.##", "######.#####.#",
    "##.######.#..#", ".###.#######.#", "#####.########", ".#.#...#.##.#.", "####....#####."],
};

/** May two tiles touch? Beside a blob tile without a neighbor stands no tile of the set. */
export const fits = (scheme, one, two, way) =>
  SCHEMES[scheme][way].every(([here, there]) => !(one & here) === !(two & there))
  && (scheme !== "blob" || Boolean(one & SCHEMES.blob[way][0][0]));

/** The test map as rows of tile numbers, null where nothing stands. */
export function testMap(scheme) {
  const signs = MAPS[scheme];
  const on = (x, y) => signs[y]?.[x] === "#";
  const sum = (...parts) => parts.reduce((all, part, i) => all + (part ? 2 ** i : 0), 0);
  if (scheme === "blob") {
    return signs.map((row, y) => [...row].map((sign, x) => (sign === "#"
      ? withoutLooseCorners(sum(...AROUND.map(([dx, dy]) => on(x + dx, y + dy)))) : null)));
  }
  if (scheme === "edges") {
    return signs.map((row, y) => [...row].map((sign, x) => (sign === "#"
      ? sum(on(x, y - 1), on(x + 1, y), on(x, y + 1), on(x - 1, y)) : null)));
  }
  return signs.slice(1).map((row, y) => [...row].slice(1).map((_, x) =>
    sum(on(x, y), on(x + 1, y), on(x + 1, y + 1), on(x, y + 1))));
}

/** Set name and number of a file, or null when its name ends in no number of the scheme. */
export function partOf(file, scheme) {
  const found = /^(.*)_(\d+)\.[a-z]+$/i.exec(file);
  const number = NUMBERS[scheme].find((n) => padded(n, scheme) === found?.[2]);
  return number === undefined ? null : { set: found[1], number };
}

const NOTHING = [255, 0, 255]; // stands for a clear pixel, far from every ground

/** One side as a list of colors: two pixels deep, smoothed over an eighth of the tile. */
function sideOf({ width, height, rgba }, side) {
  const upright = side === "left" || side === "right";
  const [long, deep] = upright ? [height, width] : [width, height];
  const line = Array.from({ length: long }, (_, along) => [0, 1].map((depth) => {
    const across = side === "left" || side === "above" ? depth : deep - 1 - depth;
    const at = (upright ? along * width + across : across * width + along) * 4;
    return labOf(...(rgba[at + 3] < 128 ? NOTHING : rgba.subarray(at, at + 3)));
  }));
  const reach = Math.max(1, Math.round(long / 16));
  return line.map((_, i) => {
    const near = line.slice(Math.max(0, i - reach), i + reach + 1).flat();
    return [0, 1, 2].map((c) => near.reduce((sum, lab) => sum + lab[c], 0) / near.length);
  });
}

/** Longest stretch of two touching sides that differs by more than `limit`, as a share. */
function differs(one, two, limit) {
  let [run, longest] = [0, 0];
  one.forEach((lab, i) => {
    run = colorDistance(lab, two[i]) > limit ? run + 1 : 0;
    longest = Math.max(longest, run);
  });
  return longest / one.length;
}

const OTHER = { right: "left", below: "above" };
const pairsOf = (scheme) => Object.keys(OTHER).flatMap((way) =>
  NUMBERS[scheme].flatMap((one) => NUMBERS[scheme].map((two) => ({ way, one, two }))))
  .filter(({ way, one, two }) => fits(scheme, one, two, way));
// A blob tile shows the other ground on every side without a neighbor, as the single tile does.
const OPEN = { above: 1, right: 4, below: 16, left: 64 };

/**
 * Compares the touching sides of every allowed pair. Two sides differ where their colors lie
 * further apart than half the distance between the two grounds. `pictures` maps number to picture.
 * Gives the pairs that do not join and the blob tiles with ground on an open side, or `unclear`
 * when the two grounds look the same.
 */
export function badJoins(pictures, scheme, maxShare = MAX_SHARE[scheme]) {
  const numbers = NUMBERS[scheme];
  const sides = new Map(numbers.map((n) => [n, Object.fromEntries(
    ["left", "right", "above", "below"].map((side) => [side, sideOf(pictures.get(n), side)]))]));
  // Nothing on and everything on show the two grounds in the middle of a side.
  const middle = (n) => sides.get(n).right[sides.get(n).right.length >> 1];
  const limit = colorDistance(middle(0), middle(numbers.at(-1))) / 2;
  if (limit < 3) return { unclear: true, pairs: [], open: [] };
  const pairs = pairsOf(scheme).map(({ way, one, two }) => ({ way, one, two,
    share: differs(sides.get(one)[way], sides.get(two)[OTHER[way]], limit) }))
    .filter(({ share }) => share > maxShare);
  const open = scheme !== "blob" ? [] : Object.entries(OPEN).flatMap(([side, part]) => {
    const all = numbers.filter((number) => number && !(number & part)).map((number) => ({ number,
      side, share: differs(sides.get(number)[side], sides.get(0)[side], limit) }));
    const wrong = all.filter(({ share }) => share > maxShare);
    // When most sides differ from the single tile, that one is the wrong one.
    return wrong.length > all.length / 2 ? [{ ...wrong[0], number: 0 }] : wrong;
  });
  return { unclear: false, pairs, open };
}

/** Puts the blame on the tile that stands in most of the bad pairs, then on the next one. */
export function blame(pairs) {
  const found = [];
  let left = pairs;
  while (left.length) {
    const counts = Map.groupBy(left.flatMap(({ one, two }) => [...new Set([one, two])]), (n) => n);
    const worst = [...counts].reduce((best, next) =>
      (next[1].length > best[1].length ? next : best));
    const own = left.filter(({ one, two }) => one === worst[0] || two === worst[0]);
    for (const side of ["right", "below", "left", "above"]) {
      const there = own.filter(({ way, one }) =>
        (one === worst[0] ? way === side : OTHER[way] === side));
      if (!there.length) continue;
      found.push({ number: worst[0], side, share: Math.max(...there.map(({ share }) => share)),
        others: there.map(({ one, two }) => (one === worst[0] ? two : one)) });
    }
    left = left.filter((pair) => !own.includes(pair));
  }
  return found;
}
