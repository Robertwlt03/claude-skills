// The rules of Lantern Mine, without a page. A player jumps with a small error, like a thumb does.
import { VALUES } from './values.js';

const MISS = 0.35; // tiles by which a player misjudges the take-off in front of a ledge
const MOST_TRIES = 40;

export function chance(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
}

/** Plays one piece of the way. Returns the seconds and how often the player had to try again. */
function pass(piece, random) {
  const { walk, jump, gravity, back } = VALUES;
  if (piece.kind === 'walk') return { seconds: piece.length / walk, tries: 0, hurt: 0 };
  const inAir = 2 * Math.sqrt((2 * jump) / gravity);
  let seconds = 0;
  let hurt = 0;
  for (let tries = 0; tries < MOST_TRIES; tries += 1) {
    seconds += inAir;
    const reached = piece.kind === 'step'
      ? jump - random() * MISS >= piece.height
      : walk * inAir >= piece.length;
    const touched = piece.ceiling !== undefined && jump + random() * MISS > piece.ceiling;
    if (touched) {
      hurt += 1;
      seconds += back;
    } else if (reached) return { seconds, tries, hurt };
  }
  return { seconds, tries: MOST_TRIES, hurt };
}

export function play(way, seed) {
  const random = chance(seed);
  return way.reduce((sum, piece) => {
    const part = pass(piece, random);
    return {
      seconds: sum.seconds + part.seconds, tries: sum.tries + part.tries, hurt: sum.hurt + part.hurt,
    };
  }, { seconds: 0, tries: 0, hurt: 0 });
}
