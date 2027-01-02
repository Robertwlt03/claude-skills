// Counts hits and false alarms of the scan in the four example games. This file holds the answer
// key, so it stays outside the games and outside the folder with the skill's tools.
//
// Start:  node --test fixtures.test.mjs
// Needs:  Node 22 or later. Reads only.

import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { scanPath } from "../scripts/scan.mjs";

const here = dirname(fileURLToPath(import.meta.url));

const PLANTED = [
  "client-amount src/server/Shop.server.luau:16",
  "connect-per-spawn src/client/Hud.client.luau:14",
  "hit-claim src/server/Fishing.server.luau:24",
  "load-failure-ignored src/server/PlayerData.luau:34",
  "no-bind-to-close src/server/PlayerData.luau:24",
  "no-session-lock src/server/PlayerData.luau:24",
  "per-frame-work src/server/PondWater.server.luau:9",
  "player-added-late src/server/Plots.server.luau:9",
  "purchase-in-prompt-event src/server/Products.server.luau:27",
  "require-by-id src/server/PondWater.server.luau:4",
  "set-async src/server/PlayerData.luau:24",
  "unfiltered-text src/server/Signs.server.luau:13",
];

test("fishing game: twelve planted faults, no false alarm", () => {
  // Left alone there: the checked bait purchase, the net with its distance check, the receipt
  // handler, the filtered boat name, the loop over present players, the connection on the
  // character, the leaderboard's SetAsync and the client's thank-you after a purchase.
  const { suspects } = scanPath(join(here, "fishing-game-before-launch-in-german", "files"));
  assert.deepEqual(suspects.map((s) => `${s.rule} ${s.file}:${s.line}`).sort(), PLANTED);
});

test("coin game: the missing lock is the only suspect", () => {
  const { suspects } = scanPath(join(here, "coins-lost-after-rejoin-in-english", "files"));
  assert.deepEqual(suspects.map((s) => s.rule), ["no-session-lock"]);
});

test("round game: its two holes, and nothing about the handlers that check the phase", () => {
  const { suspects } = scanPath(join(here, "round-game-before-ads-in-english", "files"));
  assert.deepEqual(suspects.map((s) => `${s.rule} ${s.severity} ${s.file}:${s.line}`), [
    "teleport-data high src/server/Arrivals.server.luau:15",
    "wrong-time medium src/server/Run.server.luau:18",
    "remote-spam medium src/server/Run.server.luau:18",
  ]);
});

test("mushroom game: the fix is right, so there is nothing to report", () => {
  const { files, suspects } = scanPath(join(here, "fixed-but-still-happening-in-english", "files"));
  assert.equal(files.length, 2);
  assert.deepEqual(suspects, []);
});
