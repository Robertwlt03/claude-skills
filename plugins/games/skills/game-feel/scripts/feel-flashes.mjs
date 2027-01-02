// Counts flashes in a recording: on the screen and by lights of the room. feel-check.mjs and
// feel-scene.mjs import it.
//
// Start:  not started alone; import { flashBurst } from "./feel-flashes.mjs".
// Needs:  nothing. Reads and writes nothing.

const MOST_FLASHES = 3; // in any one second
const RISE = 0.1; // a tenth of full light more counts as a flash
const SAME = 0.03; // starts this close light up as one flash
const TINY = 1e-6;

/** The first frame that has more than three others of the list within the next second. */
export const inOneSecond = (frames, most = MOST_FLASHES) => frames.find((frame, index) =>
  frames[index + most] && frames[index + most].t - frame.t < 1 - TINY);

// The frames in which one light begins to rise by a tenth or more.
function risesOf(frames, lightOf) {
  const starts = [];
  let low = lightOf(frames[0]);
  let last = low;
  let start = null;
  for (const frame of frames) {
    const light = lightOf(frame);
    if (light < last) [low, start] = [light, null];
    if (light > last) start ??= { frame, counted: false };
    last = light;
    if (!start || start.counted || light - low < RISE) continue;
    start.counted = true;
    starts.push(start.frame);
  }
  return starts;
}

/** The frame that opens a burst of more than three flashes within one second, if there is one. */
export function flashBurst(frames) {
  const first = frames[0].flash >= RISE ? [frames[0]] : [];
  const screen = risesOf(frames, (frame) => frame.flash ?? 0);
  // A lamp that is simply on from the first frame is no flash, so its first value does not count.
  const lamps = Math.max(0, ...frames.map((frame) => frame.lights?.length ?? 0));
  const room = Array.from({ length: lamps }, (_, lamp) =>
    risesOf(frames, (frame) => frame.lights?.[lamp] ?? 0)).flat();
  const all = [...first, ...screen, ...room].toSorted((a, b) => a.t - b.t);
  const starts = [];
  for (const frame of all) {
    if (!starts.length || frame.t - starts.at(-1).t > SAME + TINY) starts.push(frame);
  }
  return inOneSecond(starts);
}
