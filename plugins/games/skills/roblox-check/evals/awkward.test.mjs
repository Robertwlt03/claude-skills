// Counts how many of the 56 awkward faults scan.mjs names and how many correct twins it blames.
//
// Start:  node --test awkward.test.mjs
//         node awkward.test.mjs --rate [an old scan.mjs]   only prints the count
// Needs:  Node 22 or later. Reads only.
//
// Found on the first run, before the rules were improved with the group itself:
//   judge 3 of 10 and own 0 of 20 by the scanner of December 2026; 10 and 19 by the new rules,
//   written with both groups known; later 5 of 10; last 2 of 8; fresh 1 of 8. So expect it to
//   miss much in code it has never seen. That is why `--remotes` lists every handler.

import assert from "node:assert/strict";
import process from "node:process";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { FAULTS } from "./awkward.mjs";

const rateAt = process.argv.indexOf("--rate");
const other = rateAt > 0 && process.argv[rateAt + 1];
const scan = await import(other ? pathToFileURL(other).href : "../scripts/scan.mjs");
const { parseFile } = other ? scan : await import("../scripts/luau.mjs");

const rulesIn = (source, side = "server") =>
  scan.scanFiles([parseFile(`a.${side}.luau`, source, side)]).map((s) => s.rule);

/** Names of the faults that were missed and of the correct twins that were reported. */
function rate(faults) {
  const missed = faults.filter((f) => !rulesIn(f.bad, f.side).some((r) => f.rules.includes(r)));
  const blamed = faults.filter((f) => rulesIn(f.good, f.side).length > 0);
  return { missed: missed.map((f) => f.name), blamed: blamed.map((f) => f.name) };
}

// A comparison that is off by one is a mistake in the rule of the game; no pattern knows it.
const STILL_MISSED = ["a checkpoint that pays again"];

for (const [name, faults] of Object.entries(FAULTS)) {
  const { missed, blamed } = rate(faults);
  if (rateAt > 0) {
    console.log(`${name}: ${faults.length - missed.length} of ${faults.length} found,`
      + ` ${blamed.length} correct twins reported`);
    continue;
  }
  test(`${name}: ${faults.length} faults`, () => {
    assert.deepEqual(missed, STILL_MISSED.filter((m) => faults.some((f) => f.name === m)));
    assert.deepEqual(blamed, [], "a correct twin was reported");
  });
}
