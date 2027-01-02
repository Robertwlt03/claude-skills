// Shows the state and changes nothing in it.
import { STEP } from '../sim/rules.js';
import { VALUES } from '../sim/values.js';

const COLOR = { ground: '#1c2233', player: '#f4f1e8', light: '#ffd34d', shadow: '#ff5a4d' };
const TEXT = {
  ready: () => 'Collect every light before the shadow reaches you. Arrow keys, WASD or drag.',
  play: (state) => `${state.lights.length} lights left`,
  won: (state, saved) => `All lights in ${seconds(state.tick * STEP)}. `
    + `Best: ${seconds(saved.bestSeconds)}. R or tap: again`,
  lost: () => 'The shadow caught you. R or tap: again',
};
const seconds = (value) => `${value.toFixed(1)} s`;

export function createView(canvas, status) {
  const pen = canvas.getContext('2d');
  const between = (from, to, part) => from + (to - from) * part;

  function dot({ x, y }, radius, color) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }

  /** `part` is how far the picture is between the step before and the current one, 0 to 1. */
  return function draw(before, state, part, saved) {
    const scale = Math.min(window.devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== width || canvas.height !== height) {
      Object.assign(canvas, { width, height });
    }
    const { field, player, shadow, lights } = VALUES;
    pen.setTransform(width / field.width, 0, 0, height / field.height, 0, 0);
    pen.fillStyle = COLOR.ground;
    pen.fillRect(0, 0, field.width, field.height);
    for (const light of state.lights) dot(light, lights.radius, COLOR.light);
    for (const [name, size] of [['shadow', shadow.radius], ['player', player.radius]]) {
      dot({
        x: between(before[name].x, state[name].x, part),
        y: between(before[name].y, state[name].y, part),
      }, size, COLOR[name]);
    }
    const text = TEXT[state.phase](state, saved);
    if (status.textContent !== text) status.textContent = text;
  };
}
