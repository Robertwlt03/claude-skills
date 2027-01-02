// Paper Ferry: bring passengers across before the boat is full of water.
export const VALUES = { seats: 4, leak: 2, bail: 3, full: 20 };

export const newGame = () => ({ phase: 'play', water: 0, across: 0, trips: 0, coins: 0 });

/** One trip. `bails` says how often the player scooped water out on the way. */
export function trip(state, passengers, bails) {
  if (state.phase !== 'play') return state;
  const riding = Math.min(passengers, VALUES.seats);
  const water = Math.max(0, state.water + VALUES.leak * riding - VALUES.bail * bails);
  const across = state.across + riding;
  const next = { ...state, water, across, trips: state.trips + 1, coins: state.coins + riding };
  if (water >= VALUES.full) return { ...next, phase: 'lost' };
  return across >= 12 ? { ...next, phase: 'won' } : next;
}

/** A new round after a win or a loss. */
export const restart = (state) => ({ ...newGame(), coins: state.coins });

export const save = (state) => JSON.stringify({ version: 1, ...state });

export function load(text) {
  const { version, ...state } = JSON.parse(text);
  if (version !== 1) throw new Error(`unknown save version ${version}`);
  return state;
}
