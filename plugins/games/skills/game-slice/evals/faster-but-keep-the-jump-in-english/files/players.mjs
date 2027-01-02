// How to play Roof Runner, for the simulated players.
export const inputs = { jump: [false, true] };
export const start = { jump: true };
export const taps = ["jump"];
export const seconds = 40;
export const page = {
  keys: { jump: { true: "Space" } },
  touch: { jump: { true: [0.5, 0.5] } },
};

export function play({ x, height, roofs }) {
  const roof = roofs.find(({ from, to }) => x >= from && x <= to);
  return { jump: height === 0 && roof !== undefined && roof.to - x < 50 };
}
