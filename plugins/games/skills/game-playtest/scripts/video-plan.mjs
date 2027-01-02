// Plans which moments of a recording go on a sheet, and what looking at them costs. Opens no
// file. Not started by itself: video-sheets.mjs uses it.
import { Unusable } from './check-output.mjs';

// Claude counts an image in squares of 28 pixels and shrinks it above these limits
// (platform.claude.com, "Vision", read 2 January 2027; models from 4.7 on).
const PATCH = 28;
const MAX_IMAGE_TOKENS = 4784;
const MAX_IMAGE_SIDE = 2000;

export const GAP = 4;
const MAX_COLUMNS = 3;
const MAX_ROWS = 3;
const MAX_PAIRS = 5;
const OVERVIEW_TILES = 45;
const DENSE_START = 20;
const FIRST_MINUTE = 60;
// sums such as 0.1 + 0.2 end a little beside the time that was meant
const TINY = 1e-6;

export const tokensOf = (width, height) => Math.ceil(width / PATCH) * Math.ceil(height / PATCH);

/** Seconds from "102", "1:42.5" or "1:02:03"; anything else stops the run. */
export function secondsOf(text, name) {
  const match = /^(?:(?:(\d+):)?([0-5]?\d):)?(\d+(?:\.\d+)?)$/.exec(text.trim());
  const seconds = match ? Number(match[3]) : NaN;
  if (!match || (match[2] !== undefined && seconds >= 60)) {
    throw new Unusable(`${name}: "${text}" is no time; write 102, 1:42.5 or 1:02:03`);
  }
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + seconds;
}

/** "1:42.50", rounded to hundredths of a second. */
export function clock(seconds) {
  const hundredths = Math.round(seconds * 100);
  const rest = String(hundredths % 100).padStart(2, '0');
  const whole = Math.floor(hundredths / 100);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${rest}`;
}

function steps(from, to, step) {
  const count = Math.floor((to - from) / step + TINY) + 1;
  return Array.from({ length: Math.max(count, 0) }, (_, index) => from + index * step);
}

/** Even steps over the whole stretch, at most 45 unless a step is given. */
export function overviewTimes(from, to, every) {
  if (every) return steps(from, to, every);
  const step = Math.max(1, Math.ceil((to - from) / OVERVIEW_TILES));
  return steps(from, to, step).slice(0, OVERVIEW_TILES);
}

/** One picture a second for 20 seconds, then one every two seconds. */
export function firstMinuteTimes(length) {
  const end = Math.min(length, FIRST_MINUTE);
  return [...steps(0, Math.min(end, DENSE_START - 1), 1), ...steps(DENSE_START, end, 2)];
}

/** Distances to an event in equal seconds: -1, -0.75 ... 1. The event itself is always there. */
export function offsetsAround({ before, after, rate }) {
  const count = (seconds) => Math.floor(seconds * rate + TINY);
  const first = -count(before);
  return Array.from({ length: count(after) - first + 1 }, (_, index) => (first + index) / rate);
}

/** The picture a viewer has on the screen at that time: the last one that began before it. */
export function frameAt(frames, time) {
  let low = 0;
  let high = frames.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (frames[middle].time <= time + TINY) low = middle;
    else high = middle - 1;
  }
  return frames[low];
}

/** Wanted times become pictures; a picture that answers two wanted times is shown once. */
export function pickFrames(frames, times) {
  const picked = times.map((wanted) => ({ wanted, frame: frameAt(frames, wanted) }));
  return picked.filter(({ frame }, index) => frame !== picked[index - 1]?.frame);
}

/**
 * Pairs at equal distance from both events. Nothing is stretched: a distance that lies outside
 * one recording is left out on both sides, and so is one where neither picture changed.
 */
export function pairFrames(sides, offsets) {
  const inside = ({ length }, time) => time >= -TINY && time <= length + TINY;
  const pairs = offsets
    .filter((offset) => sides.every((side) => inside(side, side.event + offset)))
    .map((offset) => ({
      offset, shown: sides.map(({ frames, event }) => frameAt(frames, event + offset)),
    }));
  const changed = pairs.filter(({ shown }, index) => index === 0
    || shown.some((frame, side) => frame !== pairs[index - 1].shown[side]));
  return { pairs: changed, outside: offsets.length - pairs.length };
}

/**
 * Size of one tile: the longer side becomes `side`, a small recording is never enlarged, and
 * `columns` of them still fit beside each other.
 */
export function tileSize({ width, height }, side, columns = 1) {
  const widest = Math.floor((MAX_IMAGE_SIDE + GAP) / columns) - GAP;
  const scale = Math.min(1, side / Math.max(width, height), widest / width);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Columns and rows, as many as stay sharp: a larger sheet would be shrunk when it is read.
 * `count` is the number of tiles, or of pairs, which take one row each.
 */
export function sheetLayout(tile, count, paired = false) {
  const fits = (size) => Math.max(1, Math.floor((MAX_IMAGE_SIDE + GAP) / (size + GAP)));
  const columns = paired ? 2 : Math.min(MAX_COLUMNS, fits(tile.width), count);
  const size = (rows) => ({
    width: columns * (tile.width + GAP) - GAP, height: rows * (tile.height + GAP) - GAP,
  });
  const tokens = (rows) => tokensOf(size(rows).width, size(rows).height);
  const needed = paired ? count : Math.ceil(count / columns);
  let rows = Math.min(paired ? MAX_PAIRS : MAX_ROWS, fits(tile.height), needed);
  while (rows > 1 && tokens(rows) > MAX_IMAGE_TOKENS) rows -= 1;
  return { columns, rows, ...size(rows), tokens: Math.min(tokens(rows), MAX_IMAGE_TOKENS) };
}
