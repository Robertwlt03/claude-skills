// Small things as rows of letters, at most 14 by 14, for a cell of 16 by 16: the outline of the
// style goes around them and fills the last pixel on each side. One letter is one color role.
import { colorDistance, hexOf, labOf, rgbOf } from "./pictures.mjs";

/** What each letter stands for; the nearest color of the palette takes its place. */
export const ROLES = { k: "#16130f", n: "#3b3a4f", s: "#5d6a7d", g: "#9fb0b8", w: "#eceadf",
  m: "#5b3a29", t: "#9a6240", p: "#d8a25e", y: "#ffc53d", f: "#2f5d3a", l: "#6aa84f", e: "#b8d86b",
  u: "#2c5f8a", b: "#57a5d8", d: "#8c2f39", r: "#e4572e" };

/**
 * A function that gives the palette's color for a role letter or for any color. Its map `far`
 * names the colors for which the palette has nothing near.
 */
export function paletteOf(palette) {
  const known = new Map();
  const far = new Map();
  const labs = palette.map((hex) => [hex.toLowerCase(), labOf(...rgbOf(hex))]);
  const nearest = (wanted) => {
    if (!labs.length) return wanted;
    const lab = labOf(...rgbOf(wanted));
    const [distance, hex] = labs.map(([name, other]) => [colorDistance(lab, other), name])
      .reduce((best, next) => (next[0] < best[0] ? next : best));
    if (distance > 20) far.set(wanted, hex);
    return hex;
  };
  const colorOf = (name) => {
    const wanted = ROLES[name] ?? name;
    if (!known.has(wanted)) known.set(wanted, nearest(wanted));
    return known.get(wanted);
  };
  return Object.assign(colorOf, { far });
}

export const MAPS = {
  coin: `
....yyyyyy....
..yywwwwyyyy..
.ywwyyyyyyyyp.
.ywyyyppyyyyp.
ywyyypwyyyyypp
ywyyypwyyyyypp
ywyyypwyyyyypp
ywyyypwyyyyypp
yyyyypwyyyyypp
yyyyypwyyyyypp
.yyyyywwyyypp.
.yyyyyyyyyypp.
..yyyyyyyppp..
....pppppp....`,
  heart: `
..rrr..rrr..
.rwwrrrrrrr.
rwwwwrrrrrrd
rwwrrrrrrrrd
rwrrrrrrrrrd
.rrrrrrrrrd.
..rrrrrrrd..
...rrrrrd...
....rrrd....
.....rd.....`,
  key: `
..............
..............
..yyyy........
.ywwwyp.......
yw...yyp......
yw....ypppppp.
yy....yyyyyyyy
yy...yyppyppyp
.yyyyyp..yp.yp
..pppp...yp.yp
..............
..............
..............
..............`,
  potion: `
.....tttt.....
.....mmmm.....
.....gwwg.....
.....gwsg.....
.....gwsg.....
....gwsssg....
...gwsssssg...
..gwrrrrrrsg..
..gwrrrrrrdg..
.gwrrwrrrrddg.
.grrrrrrwrddg.
.ggrrrrrrdddg.
..ggddddddgg..
....gggggg....`,
  gem: `
..............
...gwwbbbbu...
..gwwbbbbbbu..
.gwwbbbbbbbbu.
gwwbbbbbbbbbbu
wwwwbbbbbbuuuu
.bbbwbbbbuuuu.
..bbbwbbuuuu..
...bbwbbuuu...
....bbwuuu....
.....bbuu.....
......bu......
..............
..............`,
  sword: `
............ww
...........wwg
..........wwgs
.........wwgs.
........wwgs..
.......wwgs...
......wwgs....
.y...wwgs.....
.yy.wwgs......
..yywgs.......
...yys........
..mtyyy.......
.mt..pyy......
yp............`,
  chest: `
..............
..tttttttttt..
.tppppppppptt.
tppttttttttttm
tptttttttttttm
ttttttyyttttmm
yyyyyywwyyyyyy
mmmmmyppymmmmm
tppppyppyttttm
tpttttyyttttmm
tpttttttttttmm
tttttttttttmmm
ymmmmmmmmmmmmy
..............`,
  hero: `
....tttttt....
...tppttttm...
..ttttttttmm..
..ttpppppptm..
..tppppppppm..
..ppkppppkpp..
..ppkppppkpp..
...pppppppp...
..brrrrrrrdu..
.bbbbbrrbbuuu.
.ppbbbrdbuupp.
...bbbbbuuu...
...mmm..mmm...
...mmm..mmm...`,
  slime: `
..............
..............
..............
.....llll.....
...lleeelll...
..leewelllll..
.leewellllllf.
.leellllllllf.
lllkkllllkklff
lllkwllllkwlff
llllllllllllff
lllllkkkklllff
llllllllllffff
.ffffffffffff.`,
};

/** Rows of letters as a list, checked: a short row would shift everything after it. */
export function rowsOf(map, name = "map") {
  const rows = Array.isArray(map) ? map : map.split("\n").filter(Boolean);
  const wide = rows[0]?.length;
  if (!wide || rows.some((row) => row.length !== wide)) {
    throw new Error(`${name}: every row needs the same number of letters`);
  }
  const strange = [...rows.join("")].find((letter) => letter !== "." && !ROLES[letter]);
  if (strange) throw new Error(`${name}: "${strange}" is no color letter, see ROLES`);
  return rows;
}

export function blank(width, height) {
  return { width, height, rgba: new Uint8Array(width * height * 4) };
}
export function setPixel({ width, rgba }, x, y, hex, alpha = 255) {
  rgba.set([...rgbOf(hex), alpha], (y * width + x) * 4);
}
export const hexAt = ({ width, rgba }, x, y) =>
  hexOf(...rgba.subarray((y * width + x) * 4, (y * width + x) * 4 + 3));

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Draws rows onto a cell, feet on the last free line, with an outline of `line` pixels. */
export function drawMap(rows, [width, height], colorOf, { line = 0, lineColor = "k" } = {}) {
  const picture = blank(width, height);
  const left = Math.floor((width - rows[0].length) / 2);
  const top = height - line - rows.length;
  if (left < line || top < line) {
    throw new Error(`${rows[0].length}x${rows.length} and its outline do not fit `
      + `${width}x${height}`);
  }
  const solid = (x, y) => (rows[y - top]?.[x - left] ?? ".") !== ".";
  const near = (x, y) => {
    for (let n = 1; n <= line; n += 1) {
      if (AROUND.some(([dx, dy]) => solid(x + dx * n, y + dy * n))) return true;
    }
    return false;
  };
  for (let i = 0; i < width * height; i += 1) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (solid(x, y)) setPixel(picture, x, y, colorOf(rows[y - top][x - left]));
    else if (near(x, y)) setPixel(picture, x, y, colorOf(lineColor));
  }
  return picture;
}
