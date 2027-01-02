// Tests settings.mjs with the cases it shares with Settings.luau, and its page with stand-ins.
//
// Start:  node --test settings.test.mjs
// Needs:  Node 22 or later. Writes nothing.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createSettings, pageSettings } from "./settings.mjs";

const cases = JSON.parse(readFileSync(new URL("settings-cases.json", import.meta.url), "utf8"));
for (const { name, saved, reducedMotion, sets, refused, want, chosen, canShake } of cases) {
  test(name, () => {
    const settings = createSettings({ saved, reducedMotion });
    const answers = sets.map(([key, value]) => settings.set(key, value));
    assert.equal(answers.filter((ok) => !ok).length, refused);
    assert.deepEqual(settings.all(), want);
    assert.deepEqual(settings.chosen(), chosen);
    assert.equal(settings.canShake(), canShake);
  });
}

test("listeners hear it at once, and a broken one stops nothing", (context) => {
  const reported = context.mock.method(console, "error", () => {});
  const stored = [];
  const heard = [];
  const saved = { volumeMaster: NaN, volumeMusic: 0.5 };
  const settings = createSettings({ saved, save: (chosen) => stored.push(chosen) });
  assert.equal(settings.volume("Music"), 0.4);
  settings.onChange(() => {
    throw new Error("broken menu");
  });
  const stop = settings.onChange(({ shake }) => heard.push(shake));
  settings.set("shake", false);
  assert.deepEqual(heard, [true, false]);
  assert.deepEqual(stored, [{ volumeMusic: 0.5, shake: false }]);
  assert.equal(reported.mock.callCount(), 2);
  stop();
  settings.reset();
  assert.deepEqual([heard.length, settings.get("shake"), stored.at(-1)], [2, true, {}]);
  assert.throws(() => settings.get("coins"), /has no "coins"/);
});

// A page with storage and the system's setting, as far as pageSettings() looks at it.
function pageWith(text, { blocked = false, reduced = false } = {}) {
  const store = new Map([["game", text]]);
  const motion = new EventTarget();
  motion.matches = reduced;
  const localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  const page = { matchMedia: () => motion, store, motion };
  const get = () => {
    if (blocked) throw new Error("storage is blocked");
    return localStorage;
  };
  return Object.defineProperty(page, "localStorage", { get });
}

test("a page keeps what the player chose, and starts from the system", () => {
  const page = pageWith(undefined, { reduced: true });
  const settings = pageSettings("game", page);
  assert.equal(settings.get("reducedMotion"), true);
  settings.set("volumeMusic", 0);
  assert.equal(page.store.get("game"), '{"volumeMusic":0}');
  assert.equal(pageSettings("game", page).get("volumeMusic"), 0);
  page.motion.dispatchEvent(Object.assign(new Event("change"), { matches: false }));
  assert.equal(settings.get("reducedMotion"), false);
});

test("broken or blocked storage gives the defaults, and the game goes on", (context) => {
  const reported = context.mock.method(console, "error", () => {});
  assert.equal(pageSettings("game", pageWith("{no json")).get("shake"), true);
  const settings = pageSettings("game", pageWith("", { blocked: true }));
  assert.equal(settings.set("shake", false), true);
  assert.equal(settings.get("shake"), false);
  assert.equal(reported.mock.callCount(), 1);
});
