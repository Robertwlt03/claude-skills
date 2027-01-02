// The rules: no page, no clock, no chance except draw(). Runs the same in Node and the browser.
import { draw } from './random.js';
import { VALUES } from './values.js';

export const STEP = 1 / 60; // seconds of game time per step

export function newRun(seed) {
  const { field, lights } = VALUES;
  const state = {
    phase: 'ready', // ready, play, won, lost
    tick: 0,
    random: seed | 0,
    player: { x: field.width / 2, y: field.height / 2 },
    shadow: { x: lights.edge, y: lights.edge },
    lights: [],
    collected: 0,
  };
  for (let i = 0; i < lights.count; i += 1) {
    state.lights.push({
      x: lights.edge + draw(state) * (field.width - 2 * lights.edge),
      y: lights.edge + draw(state) * (field.height - 2 * lights.edge),
    });
  }
  return state;
}

const near = (a, b, distance) => Math.hypot(a.x - b.x, a.y - b.y) < distance;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Advances the run by one step. `actions` is a Set of names: left, right, up, down. */
export function step(state, actions) {
  const x = Number(actions.has('right')) - Number(actions.has('left'));
  const y = Number(actions.has('down')) - Number(actions.has('up'));
  if (state.phase === 'ready' && (x || y)) state.phase = 'play';
  if (state.phase !== 'play') return;

  const { field, player, shadow, lights } = VALUES;
  state.tick += 1;
  const stride = (player.speed * STEP) / (Math.hypot(x, y) || 1); // diagonals are not faster
  state.player.x = clamp(state.player.x + x * stride, player.radius, field.width - player.radius);
  state.player.y = clamp(state.player.y + y * stride, player.radius, field.height - player.radius);

  const before = state.lights.length;
  state.lights = state.lights.filter((l) => !near(l, state.player, player.radius + lights.radius));
  state.collected += before - state.lights.length;

  const dx = state.player.x - state.shadow.x;
  const dy = state.player.y - state.shadow.y;
  const distance = Math.hypot(dx, dy) || 1;
  const reach = Math.min(distance,
    (shadow.speed + shadow.speedPerLight * state.collected) * STEP);
  state.shadow.x += (dx / distance) * reach;
  state.shadow.y += (dy / distance) * reach;

  if (near(state.shadow, state.player, shadow.radius + player.radius)) state.phase = 'lost';
  else if (state.lights.length === 0) state.phase = 'won';
}
