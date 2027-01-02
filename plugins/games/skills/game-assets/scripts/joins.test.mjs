// Plants one wrong corner into a set of joining tiles and checks that it is named with the tiles
// beside it.
//
// Start:  node --test joins.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { joiningTiles } from "./grounds.mjs";
import { NUMBERS, SCHEMES, badJoins, fits, padded, partOf, testMap } from "./joins.mjs";
import { LABELS, pageOf } from "./overview.mjs";
import { hexAt, paletteOf, setPixel } from "./pixel-maps.mjs";
import { inspect, loadStyle } from "./style.mjs";
import { put } from "./test-files.mjs";
import { encodePng } from "./write.mjs";

const ROOT = mkdtempSync(join(tmpdir(), "kacheln \u00e4 "));
after(() => rmSync(ROOT, { recursive: true, force: true }));
const PALETTE = ["#16130f", "#5b3a29", "#9a6240", "#d8a25e", "#2f5d3a", "#6aa84f", "#b8d86b"];
const colorOf = paletteOf(PALETTE);
const nameOf = (n, scheme = "corners") => `sets/ground_${padded(n, scheme)}.png`;

/** A set as files, with one change, as the whole check sees it. */
function checked(change = () => {}, { scheme = "corners", size = 16, group = {} } = {}) {
  const folder = mkdtempSync(join(ROOT, "set "));
  const tiles = new Map(joiningTiles(scheme, size, colorOf, 1).map((tile, i) =>
    [nameOf(NUMBERS[scheme][i], scheme), tile]));
  change(tiles);
  for (const [name, tile] of tiles) put(folder, name, encodePng(tile));
  const style = put(folder, "style.json", { palette: PALETTE, pictures: [
    { match: "sets/*", joins: scheme, colors: "exact", ...group }] });
  return inspect(loadStyle(style));
}
/** Paints the quarter at the top right of one tile with the other ground. */
const wrongCorner = (number) => (tiles) => {
  const tile = tiles.get(nameOf(number));
  const other = hexAt(tile, 15, 0) === hexAt(tiles.get(nameOf(15)), 15, 0) ? 0 : 15;
  const color = hexAt(tiles.get(nameOf(other)), 15, 0);
  for (let i = 0; i < 64; i += 1) setPixel(tile, 8 + (i % 8), Math.floor(i / 8), color);
};

for (const scheme of Object.keys(SCHEMES)) {
  for (const size of [16, 32, 64]) {
    test(`a good set joins: ${scheme}, ${size} pixels`, () => {
      const { failures, notRun } = checked(undefined, { scheme, size });
      assert.deepEqual([failures, notRun], [[], []]);
    });
  }
  test(`the test map for ${scheme} holds every tile and only allowed neighbors`, () => {
    const map = testMap(scheme);
    assert.equal(new Set(map.flat().filter((n) => n !== null)).size,
      NUMBERS[scheme].length);
    map.forEach((row, y) => row.forEach((one, x) => {
      for (const [two, way] of [[row[x + 1], "right"], [map[y + 1]?.[x], "below"]]) {
        if (one !== null && Number.isInteger(two)) assert.ok(fits(scheme, one, two, way));
      }
    }));
  });
}

test("one wrong corner is named with the tiles on both its sides, and nothing else is", () => {
  for (let number = 0; number < 16; number += 1) {
    if (number === 0 || number === 15) continue; // these two define the grounds, see below
    const { failures } = checked(wrongCorner(number));
    assert.deepEqual([...new Set(failures.map(({ file }) => file))], [nameOf(number)]);
    const said = failures.map(({ message }) => message).join("\n");
    assert.match(said, /right side does not join (ground_\d\d\.png(, )?)+: \d+ % of the side/);
    assert.match(said, /upper side does not join ground_\d\d\.png/);
  }
});

test("a wrong corner in the full and the empty tile is found too", () => {
  for (const number of [0, 15]) {
    assert.deepEqual([...new Set(checked(wrongCorner(number)).failures.map(({ file }) => file))],
      [nameOf(number)]);
  }
});

test("there are 47 blob tiles, and the last one is surrounded", () => {
  assert.equal(NUMBERS.blob.length, 47);
  assert.deepEqual([NUMBERS.blob[0], NUMBERS.blob.at(-1)], [0, 255]);
});

/** Paints a square of `side` pixels at a corner of one blob tile with the color of another one. */
const paint = (number, [x, y], from, side = 4) => (tiles) => {
  const tile = tiles.get(nameOf(number, "blob"));
  const color = hexAt(tiles.get(nameOf(from, "blob")), 0, 8);
  for (let i = 0; i < side * side; i += 1) {
    setPixel(tile, x * (16 - side) + (i % side), y * (16 - side) + Math.floor(i / side), color);
  }
};
const CORNERS = [[2, 5, [1, 0]], [8, 20, [1, 1]], [32, 80, [0, 1]], [128, 65, [0, 0]]];
const blamed = (change) => [...new Set(checked(change, { scheme: "blob" }).failures
  .map(({ file }) => file))];

test("in a blob set every inner corner that is missing or too much is named", () => {
  let tried = 0;
  for (const number of NUMBERS.blob.slice(1, -1)) {
    for (const [corner, sides, at] of CORNERS.filter(([, both]) => (number & both) === both)) {
      tried += 1;
      assert.deepEqual(blamed(paint(number, at, number & corner ? 0 : 255)),
        [nameOf(number, "blob")], `${number}, corner ${corner} between ${sides}`);
    }
  }
  assert.ok(tried > 80, String(tried));
});

test("a blob tile with ground on an open side is named, the single and the full tile too", () => {
  const { failures } = checked(paint(16, [0, 0], 255, 8), { scheme: "blob" });
  assert.deepEqual([...new Set(failures.map(({ file }) => file))], [nameOf(16, "blob")]);
  assert.match(failures.map(({ message }) => message).join(),
    /upper side has no neighbor but shows the ground: \d+ % of it/);
  assert.deepEqual(blamed(paint(0, [0, 0], 255, 6)), [nameOf(0, "blob")]);
  assert.deepEqual(blamed(paint(255, [1, 0], 0)), [nameOf(255, "blob")]);
});

test("a missing number, an odd size, a wrong name and equal grounds are no pass", () => {
  assert.match(checked((tiles) => tiles.delete(nameOf(7))).notRun.join(), /lacks number 07$/);
  assert.match(checked((tiles) => tiles.set(nameOf(3),
    joiningTiles("corners", 32, colorOf, 1)[3])).notRun.join(), /need one size/);
  const extra = checked((tiles) => tiles.set("sets/grass.png", tiles.get(nameOf(15))));
  assert.match(extra.failures[0].message, /needs a number of its scheme/);
  const same = checked((tiles) => {
    for (const name of tiles.keys()) tiles.set(name, tiles.get(nameOf(0)));
  });
  assert.match(same.notRun.join(), /look the same/);
});

test("clear pixels count as the other ground", () => {
  const clear = (tiles) => {
    const under = colorOf("t");
    for (const { rgba, width, height } of tiles.values()) {
      for (let i = 0; i < width * height; i += 1) {
        if (hexAt({ width, rgba }, i % width, Math.floor(i / width)) === under) rgba[i * 4 + 3] = 0;
      }
    }
  };
  assert.deepEqual(checked(clear).failures.filter(({ message }) => /join/.test(message)), []);
  assert.ok(checked((tiles) => {
    clear(tiles);
    wrongCorner(5)(tiles);
  }).failures.some(({ file }) => file === nameOf(5)));
});

test("a wrong scheme shows: corner tiles are no edge tiles", () => {
  const tiles = new Map(joiningTiles("corners", 16, colorOf, 1).map((tile, n) => [n, tile]));
  assert.ok(badJoins(tiles, "edges").pairs.length > 10);
});

test("reads set and number from a name", () => {
  assert.deepEqual(partOf("a/grass_earth_07.png", "corners"), { set: "a/grass_earth", number: 7 });
  assert.equal(partOf("a/grass_16.png", "edges"), null);
  assert.equal(partOf("a/grass_007.png", "blob").number, 7);
  for (const name of ["a/grass_7.png", "a/grass_07.png", "a/grass_002.png", "a/grass_256.png"]) {
    assert.equal(partOf(name, "blob"), null, name); // 2 is a corner without its sides
  }
});

test("the page lays the set out as a map", () => {
  const { entries } = checked();
  const page = pageOf(entries, LABELS, (file) => file);
  const [, map] = /<div class="tiles"([\s\S]*?)<\/div>/.exec(page);
  assert.equal(map.match(/<img/g).length, testMap("corners").flat().length);
  assert.equal(new Set(map.match(/ground_\d\d/g)).size, 16);
  const blob = pageOf(checked(undefined, { scheme: "blob" }).entries, LABELS, (file) => file);
  assert.equal(new Set(/<div class="tiles"([\s\S]*?)<\/div>/.exec(blob)[1]
    .match(/ground_\d{3}/g)).size, 47);
});
