import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import plan from '../check.plan.mjs';
import { openSave, SAVE_KEY } from '../platform/save.js';
import { newRun, step } from '../sim/rules.js';

function play(seed, player) {
  const state = newRun(seed);
  const limit = plan.seconds * 60;
  while (state.tick < limit && !['won', 'lost'].includes(state.phase)) {
    step(state, new Set(player(state)));
  }
  return state;
}

test('a simple player wins most runs, one that walks into the shadow loses all', () => {
  const seeds = Array.from({ length: 50 }, (_, i) => i + 1);
  const wins = seeds.filter((seed) => play(seed, plan.win).phase === 'won').length;
  assert.ok(wins >= 40, `won ${wins} of 50`);
  assert.ok(seeds.every((seed) => play(seed, plan.lose).phase === 'lost'));
});

test('the same seed and the same input give the same run', () => {
  assert.deepEqual(play(5, plan.win), play(5, plan.win));
  assert.notDeepEqual(newRun(5).lights, newRun(6).lights);
});

test('saves: an old one comes forward, a torn one falls back, a newer one stays', () => {
  const open = (entries) => {
    const kept = new Map(Object.entries(entries));
    const storage = {
      getItem: (key) => kept.get(key) ?? null,
      setItem: (key, text) => kept.set(key, text),
    };
    return { kept, save: openSave(() => storage) };
  };
  const old = readFileSync(new URL('saves/v1.json', import.meta.url), 'utf8');
  assert.deepEqual(open({ [SAVE_KEY]: old }).save.data, { version: 2, wins: 1, bestSeconds: 12.5 });
  const torn = open({ [SAVE_KEY]: '{"vers', [`${SAVE_KEY}.spare`]: old });
  assert.equal(torn.save.data.wins, 1);
  torn.save.data.wins = 2;
  assert.ok(torn.save.write());
  assert.equal(JSON.parse(torn.kept.get(SAVE_KEY)).wins, 2);
  assert.equal(torn.kept.get(`${SAVE_KEY}.spare`), old);
  const newer = open({ [SAVE_KEY]: '{"version":9}' });
  assert.equal(newer.save.write(), false);
  assert.equal(newer.kept.get(SAVE_KEY), '{"version":9}');
  assert.equal(openSave(() => { throw new Error('blocked'); }).write(), false);
});
