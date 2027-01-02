// How to play Low Tide, for play-check.mjs.
//
// Start:  node ../../scripts/play-check.mjs index.html players.mjs

export const inputs = { x: [0, -1, 1], y: [0, -1, 1] }; // resting value first
export const start = { go: true };
export const seconds = 90;

// For page-check.mjs: the keys by event.code, and fingers in shares of the window.
export const page = {
  keys: {
    go: { true: ["Space", "Enter"] },
    x: { "-1": ["ArrowLeft", "KeyA"], 1: ["ArrowRight", "KeyD"] },
    y: { "-1": ["ArrowUp", "KeyW"], 1: ["ArrowDown", "KeyS"] },
  },
  touch: {
    go: { true: [0.5, 0.5] },
    x: { "-1": [0.5, 0.5, 0.3, 0.5], 1: [0.5, 0.5, 0.7, 0.5] },
    y: { "-1": [0.5, 0.5, 0.5, 0.3], 1: [0.5, 0.5, 0.5, 0.7] },
  },
};

const toward = (from, to) => (Math.abs(to - from) < 3 ? 0 : Math.sign(to - from));

// Decides from the picture alone, like a person: what lies where, and where the water will stop.
export function play({ player, sea, shells, stored }) {
  const flee = sea.phase === "warning" || sea.phase === "in";
  if (flee && player.x > sea.reach - 14) return { x: -1, y: 0 };
  if (player.load >= 3 || stored + player.load >= 10) return { x: -1, y: 0 };
  const near = (shell) => Math.hypot(shell.x - player.x, shell.y - player.y) + shell.x * 0.5;
  const safe = shells.filter((shell) => !flee || shell.x < sea.reach - 14);
  const goal = safe.sort((a, b) => near(a) - near(b))[0];
  if (!goal) return { x: player.load ? -1 : 0, y: 0 };
  return { x: toward(player.x, goal.x), y: toward(player.y, goal.y) };
}
