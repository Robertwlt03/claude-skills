// The arithmetic behind picture-test.mjs: how far apart two rates must be before chance is ruled
// out. Textbook formulas, no random numbers, so the same input always gives the same answer.

/** ln(n!), by Stirling's series; small numbers are multiplied out. */
function lnFactorial(n) {
  if (n < 16) {
    let product = 1;
    for (let factor = 2; factor <= n; factor += 1) product *= factor;
    return Math.log(product);
  }
  return n * Math.log(n) - n + Math.log(2 * Math.PI * n) / 2
    + 1 / (12 * n) - 1 / (360 * n ** 3) + 1 / (1260 * n ** 5);
}

const lnChoose = (n, k) => lnFactorial(n) - lnFactorial(k) - lnFactorial(n - k);

/** Share of the normal curve above z, for z from 0 to about 6. */
function normalTail(z) {
  let term = z;
  let sum = z;
  for (let odd = 3; term > sum * 1e-17; odd += 2) {
    term *= z * z / odd;
    sum += term;
  }
  return 0.5 - sum * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
}

/** The z above which the given share of the normal curve lies. */
export function zAbove(share) {
  let [low, high] = [0, 8];
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    if (normalTail(middle) > share) low = middle;
    else high = middle;
  }
  return low;
}

/** Wilson's interval for a rate, 95 %. It stays honest for small numbers. */
export function interval(hits, shown) {
  const z = zAbove(0.025);
  const rate = hits / shown;
  const size = 1 + z * z / shown;
  const middle = (rate + z * z / (2 * shown)) / size;
  const half = z * Math.sqrt(rate * (1 - rate) / shown + (z / (2 * shown)) ** 2) / size;
  return [Math.max(0, middle - half), Math.min(1, middle + half)];
}

/**
 * Fisher's exact test, two-sided: how often two equally good pictures end up at least this far
 * apart. Exact for any number of impressions, so a tiny sample cannot fake a result.
 */
export function chanceOfGap(a, b) {
  const shown = a.impressions + b.impressions;
  const plays = a.plays + b.plays;
  const all = lnChoose(shown, plays);
  const likelihood = (hits) => Math.exp(lnChoose(a.impressions, hits)
    + lnChoose(b.impressions, plays - hits) - all);
  const seen = likelihood(a.plays) * (1 + 1e-7);
  let sum = 0;
  for (let k = Math.max(0, plays - b.impressions); k <= Math.min(plays, a.impressions); k += 1) {
    const one = likelihood(k);
    if (one <= seen) sum += one;
  }
  return Math.min(1, sum);
}

/** Pairs among so many pictures; each is one more chance to be fooled. */
export const pairsOf = (pictures) => pictures * (pictures - 1) / 2;

/** Impressions each picture needs: 5 % error shared by all comparisons, 80 % chance to find it. */
export function neededImpressions(from, to, comparisons = 1) {
  const middle = (from + to) / 2;
  const error = zAbove(0.025 / comparisons) * Math.sqrt(2 * middle * (1 - middle));
  const power = zAbove(0.2) * Math.sqrt(from * (1 - from) + to * (1 - to));
  return Math.ceil(((error + power) / (from - to)) ** 2);
}

/** Plays that the best of several equally good pictures reaches in the given share of tests. */
function bestPlays({ rate, pictures, impressions }, share) {
  let below = 0;
  for (let hits = 0; hits < impressions; hits += 1) {
    below += Math.exp(lnChoose(impressions, hits) + hits * Math.log(rate)
      + (impressions - hits) * Math.log(1 - rate));
    if (below ** pictures >= share) return hits;
  }
  return impressions;
}

/** The best rate among equally good pictures: the usual one, and one test in twenty gets this. */
export const bestByLuck = (setup) => ({
  usual: bestPlays(setup, 0.5) / setup.impressions,
  oneInTwenty: bestPlays(setup, 0.95) / setup.impressions,
});
