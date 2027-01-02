// The rules of the game: a slime is hit, pays coins, and every ten slimes a new wave begins.
export const state = { coins: 0, hits: 0, wave: 1 };

export function hitSlime() {
  state.hits += 1;
  state.coins += 5;
  if (state.hits % 10 === 0) state.wave += 1;
}
