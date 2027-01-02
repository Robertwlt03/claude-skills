// Finds the true pixels in an enlarged or generated "pixel" picture: how wide they are and where
// each one begins, also when their width is no whole number and drifts.
import { percentile } from "./pictures.mjs";

const CAP = 90; // a strong edge counts no more than this, or one dark line would decide alone

/** How much one pixel differs from the one before it, or null where both are clear. */
function stepAt(rgba, at, before) {
  if (!rgba[at + 3] && !rgba[before + 3]) return null;
  if (!rgba[at + 3] || !rgba[before + 3]) return CAP * 2;
  return Math.abs(rgba[at] - rgba[before]) + Math.abs(rgba[at + 1] - rgba[before + 1])
    + Math.abs(rgba[at + 2] - rgba[before + 2]);
}

/** How much the picture changes from each column (or row) to the next one, without its noise. */
function changes({ width, height, rgba }, way) {
  const [along, across] = way === "x" ? [width, height] : [height, width];
  const steps = [];
  for (let i = 0; i < along * across; i += 1) {
    const [a, c] = [i % along, Math.floor(i / along)];
    const at = (way === "x" ? c * width + a : a * width + c) * 4;
    const step = a ? stepAt(rgba, at, at - (way === "x" ? 4 : width * 4)) : null;
    if (step !== null) steps.push([a, step]);
  }
  // Most neighbors lie inside one drawn pixel, so the calmer third of them shows the noise.
  const noise = percentile(steps.map(([, step]) => step), 0.3) * 3;
  const list = Array.from({ length: along }, () => 0);
  for (const [a, step] of steps) list[a] += Math.min(CAP, Math.max(0, step - noise)) / across;
  const calm = percentile(list, 0.25);
  return list.map((value) => Math.max(0, value - calm));
}

/** Only the tops of the changes, evened out: a weak line counts nearly as much as a strong one. */
function topsOf(list) {
  const value = (i) => list[i] ?? 0;
  const least = percentile(list, 1) * 0.08; // below this it is noise that added up
  return list.map((here, i) => (here > least && here > value(i - 1) && here >= value(i + 1)
    ? Math.sqrt(here + value(i - 1) + value(i + 1)) : 0));
}

/** The best start for one pitch: how much its lines hit, less what lies between them. */
function tryPitch(wide, total, pitch) {
  let best = { score: 0, pitch, start: 0, contrast: 0 };
  for (let start = 0; start < pitch; start += 0.5) {
    let [hit, count] = [0, 0];
    for (let at = start || pitch; at < wide.length - 1; at += pitch) {
      hit += wide[Math.round(at)];
      count += 1;
    }
    if (!count) continue;
    const missed = Math.max(0, total - hit);
    // Few lines hit by luck more easily, so a short row of them counts a little less.
    const score = ((hit - missed) / count) * (1 - 1 / (count + 1));
    if (score > best.score) best = { score, pitch, start, contrast: hit / (missed + 1e-3) };
  }
  return best;
}

/** The pitch for both directions at once; they may differ by a tenth. */
function bestPitch(lists, from, to) {
  const pitches = [];
  for (let pitch = from; pitch <= to; pitch += Math.max(0.01, pitch / 400)) pitches.push(pitch);
  const [across, down] = lists.map((list) => {
    const tops = topsOf(list);
    const wide = tops.map((value, i) => Math.max(value, tops[i - 1] ?? 0, tops[i + 1] ?? 0));
    const total = tops.reduce((sum, value) => sum + value, 0);
    // Lines closer than four pixels would count the same change twice, so they must hit it exactly.
    return pitches.map((pitch) => tryPitch(pitch < 4 ? tops : wide, total, pitch));
  });
  let best = { score: 0, x: across[0], y: down[0] };
  for (const x of across) {
    for (const y of down) {
      if (Math.abs(x.pitch / y.pitch - 1) > 0.1 || x.score + y.score <= best.score) continue;
      best = { score: x.score + y.score, x, y };
    }
  }
  return best;
}

/** Walks from line to line and moves each one to the strongest change close to it. */
function linesOf(list, { pitch, start }) {
  const strong = list.reduce((sum, value) => sum + value, 0) / list.length;
  const snap = (at) => {
    const reach = pitch * 0.3;
    let [place, best] = [at, strong * 1.5];
    for (let i = Math.max(1, Math.ceil(at - reach)); i <= at + reach && i < list.length; i += 1) {
      if (list[i] > best) [place, best] = [i, list[i]];
    }
    return place;
  };
  const lines = [];
  for (let at = start; at < list.length; at = (lines.at(-1) + at) / 2 + pitch) lines.push(snap(at));
  if (lines[0] > pitch * 0.5) lines.unshift(0);
  if (list.length - lines.at(-1) > pitch * 0.5) lines.push(list.length);
  return lines;
}

/**
 * Lines between the true pixels, for both directions. `given` is a pitch the person knows. Throws
 * when no even grid shows, because a guess would only make a new wrong picture.
 */
export function gridOf(picture, given = null) {
  const lists = [changes(picture, "x"), changes(picture, "y")];
  const most = Math.min(picture.width, picture.height) / 6;
  const [from, to] = given ? [given * 0.97, given * 1.03] : [1.8, Math.max(2, most)];
  const { x, y } = bestPitch(lists, from, to);
  if (!given && Math.min(x.contrast, y.contrast) < 2) {
    throw new Error("no even pixel grid found: redraw it small, or name the width of one drawn "
      + "pixel with --pitch");
  }
  return { pitch: (x.pitch + y.pitch) / 2, x: linesOf(lists[0], x), y: linesOf(lists[1], y) };
}
