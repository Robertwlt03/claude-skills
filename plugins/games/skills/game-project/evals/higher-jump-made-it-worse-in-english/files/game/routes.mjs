// Plays one way through the mine 200 times: node routes.mjs shaft
import { ROOMS } from './rooms.js';
import { play } from './rules.js';

const name = process.argv[2];
if (!ROOMS[name]) throw new Error(`name a way: ${Object.keys(ROOMS).join(', ')}`);
const runs = Array.from({ length: 200 }, (_, seed) => play(ROOMS[name], seed + 1));
const mean = (key) => (runs.reduce((sum, run) => sum + run[key], 0) / runs.length).toFixed(2);
console.log(`${name}: ${mean('seconds')} s, ${mean('tries')} extra tries, ${mean('hurt')} spikes`);
