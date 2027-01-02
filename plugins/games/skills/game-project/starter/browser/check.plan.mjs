// What the browser check needs to know about this game: keys, what each one changes, and two
// simple players. They see the state and answer with the action names they hold.
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const WAYS = ['left', 'right', 'up', 'down', 'left up', 'left down', 'right up', 'right down']
  .map((names) => names.split(' '));

/** The direction whose end point, a quarter of a second ahead, has the lowest cost. */
function best(player, cost) {
  const ends = WAYS.map((names) => {
    const reach = 22 / Math.sqrt(names.length);
    const to = (low, high) => reach * (names.includes(high) - names.includes(low));
    const x = Math.min(314, Math.max(6, player.x + to('left', 'right')));
    const y = Math.min(174, Math.max(6, player.y + to('up', 'down')));
    return { names, cost: cost({ x, y }) };
  });
  return ends.reduce((a, b) => (b.cost < a.cost ? b : a)).names;
}

export default {
  rules: 'sim', // must stay free of page, clock and chance
  keys: {
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', restart: 'KeyR',
  },
  controls: [
    { name: 'left', hold: ['left'], watch: 'player.x', expect: 'down' },
    { name: 'right', hold: ['right'], watch: 'player.x', expect: 'up' },
    { name: 'up', hold: ['up'], watch: 'player.y', expect: 'down' },
    { name: 'down', hold: ['down'], watch: 'player.y', expect: 'up' },
    { name: 'drag right', drag: [0.5, 0.5, 0.8, 0.5], watch: 'player.x', expect: 'up' },
  ],
  seeds: [1, 2, 3],
  seconds: 60, // of game time a player may need

  win({ player, shadow, lights }) {
    const target = lights.toSorted((a, b) => gap(a, player) - gap(b, player))[0] ?? player;
    return best(player, (at) => gap(at, target) + 6 * Math.max(0, 50 - gap(at, shadow)));
  },
  lose: ({ player, shadow }) => best(player, (at) => gap(at, shadow)),

  save: {
    key: 'my-game.save',
    old: [{ file: 'test/saves/v1.json', expect: { wins: 1, bestSeconds: 12.5 } }],
  },
};
