// The only source of chance in the rules. Its memory is one number inside the game state, so a
// saved or repeated run draws the same numbers (the public domain generator mulberry32).
export function draw(state) {
  state.random = (state.random + 0x6d2b79f5) | 0;
  let t = state.random;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
