// Joins rules, picture, input and save. Opened with ?test the clock stands still and
// window.__game moves it, so a check can play the real game step by step.
import { createInput } from './platform/input.js';
import { openSave } from './platform/save.js';
import { newRun, step, STEP } from './sim/rules.js';
import { createView } from './view/draw.js';

const LONGEST_FRAME = 0.25; // seconds; a tab that was hidden for an hour does not catch up
const save = openSave(() => window.localStorage);
const input = createInput(window);
const draw = createView(document.getElementById('field'), document.getElementById('status'));

let fixedSeed = null;
let state;
let before;
let lag = 0;

function start() {
  state = newRun(fixedSeed ?? crypto.getRandomValues(new Uint32Array(1))[0]);
  before = structuredClone(state);
  lag = 0;
}

function finish() {
  if (state.phase !== 'won') return;
  const time = state.tick * STEP;
  save.data.wins += 1;
  save.data.bestSeconds = Math.min(save.data.bestSeconds ?? time, time);
  save.write();
}

function advance() {
  const actions = input.take();
  const over = state.phase === 'won' || state.phase === 'lost';
  if (actions.has('restart') || (over && actions.has('tap'))) {
    start();
    return;
  }
  before = structuredClone(state);
  step(state, actions);
  if (!over) finish();
}

function frame(seconds) {
  lag += Math.min(seconds, LONGEST_FRAME);
  while (lag > STEP - 1e-9) {
    lag -= STEP;
    advance();
  }
  draw(before, state, Math.max(0, lag / STEP), save.data);
}

start();
frame(0);

if (new URLSearchParams(location.search).has('test')) {
  window.__game = {
    seed(number) {
      fixedSeed = number;
      start();
    },
    step(count) {
      for (let i = 0; i < count; i += 1) advance();
      draw(before, state, 1, save.data);
    },
    frame: (milliseconds) => frame(milliseconds / 1000),
    state: () => state,
    saved: () => save.data,
  };
} else {
  let last = performance.now();
  requestAnimationFrame(function next(now) {
    frame(Math.max(0, now - last) / 1000);
    last = now;
    requestAnimationFrame(next);
  });
}
