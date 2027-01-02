import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, trip } from './rules.js';

test('three full trips with bailing win', () => {
  let state = newGame();
  for (let i = 0; i < 3; i += 1) state = trip(state, 4, 2);
  assert.equal(state.phase, 'won');
});
