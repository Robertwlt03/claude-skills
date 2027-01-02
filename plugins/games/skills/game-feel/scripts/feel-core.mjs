// The small parts of game feel that are easy to get wrong, without an engine: hit stop with a
// limit, screen shake, the flash gate, jump help, mercy time, movement and camera formulas, and the
// parts of a cutscene: path, easing, cut list, late start and one cleanup for every way out.
//
// Start:  not started alone; copy it into a browser game and import what you need.
// Needs:  nothing. Reads and writes nothing. FeelCore.luau is the same code for Roblox.
//
// `now` is a clock in seconds that you pass in. Two clocks matter:
//   real clock   stands still only while the game is paused: freeze, flashGate
//   game clock   also stands still during hit stop: jump, mercy. A press made during the freeze
//                then still counts after it.
// A scene has a third clock: seconds since its start, the same for camera, sound and subtitles.

const TINY = 1e-6; // a clock built from added frames is off by a hair

/** Hit stop. Overlapping hits make it longer, but never longer than `max` in one go. */
export function createFreeze({ max = 0.25, rest = 0.1 } = {}) {
  let start = -Infinity;
  let end = -Infinity;
  const active = (now) => now < end - TINY;
  return {
    active,
    /** Returns whether the hit froze anything; right after a freeze the game runs for `rest`. */
    hit(now, seconds) {
      if (!active(now)) {
        if (now < end + rest - TINY) return false;
        start = now;
      }
      end = Math.min(start + max, Math.max(end, now + seconds));
      return true;
    },
    release() {
      end = -Infinity;
    },
  };
}

/** Shake strength: events add, time takes away, the result is squared so that it fades softly. */
export function createTrauma({ decay = 1 } = {}) {
  let trauma = 0;
  return {
    add(amount) {
      trauma = Math.min(1, trauma + amount);
    },
    /** Call once a frame with the seconds since the last one; returns the shake from 0 to 1. */
    step(dt) {
      trauma = Math.max(0, trauma - decay * dt);
      return trauma * trauma;
    },
  };
}

/** One gate for the whole screen: at most three flashes in any second. */
export function createFlashGate({ gap = 0.34, same = 0.03 } = {}) {
  let last = -Infinity;
  return {
    /** True starts a flash. Hits within `same` seconds light up together as one flash. */
    allow(now) {
      if (now - last <= same + TINY) return true;
      if (now - last < gap - TINY) return false;
      last = now;
      return true;
    },
  };
}

/** Coyote time and jump buffer in one, so that one press can never jump twice. */
export function createJump({ coyote = 0.1, buffer = 0.1, settle = 0.1 } = {}) {
  let groundAt = -Infinity;
  let pressAt = -Infinity;
  let jumpAt = -Infinity; // above -Infinity until the feet have left the ground

  function jumped(now) {
    groundAt = -Infinity;
    pressAt = -Infinity;
    jumpAt = now;
  }
  // The ground check often still says yes for some frames after the take-off. It counts again once
  // the feet were in the air, or after `settle`, when something held the character down.
  function feel(now, grounded) {
    if (!grounded || now - jumpAt > settle) jumpAt = -Infinity;
    if (grounded && jumpAt === -Infinity) groundAt = now;
  }
  return {
    jumped, // call it when other code made the character jump
    /** Call on the press only, never while the button is held. */
    press(now) {
      pressAt = now;
    },
    /** Call once a frame. Returns "jump", "expired" (the press came to nothing) or "none". */
    update(now, grounded) {
      feel(now, grounded);
      if (pressAt === -Infinity) return "none";
      if (now - pressAt > buffer + TINY) {
        pressAt = -Infinity;
        return "expired";
      }
      if (pressAt - groundAt > coyote + TINY) return "none"; // below 0: landed after the press
      jumped(now);
      return "jump";
    },
  };
}

/** Mercy time: after one hit, further hits do nothing for a while. */
export function createMercy({ seconds = 1 } = {}) {
  let last = -Infinity;
  const active = (now) => now - last < seconds - TINY;
  return {
    active,
    /** Returns whether this hit counts. */
    hit(now) {
      if (active(now)) return false;
      last = now;
      return true;
    },
  };
}

/** Moves a value toward a target by at most `change`, and never past it. */
export function approach(value, target, change) {
  return value < target ? Math.min(value + change, target) : Math.max(value - change, target);
}

/** The speed after one frame. `wish` is the speed the stick asks for, with its sign. */
export function accelerate(speed, wish, { start, stop, turn }, dt) {
  const turning = speed * wish < 0;
  const braking = Math.abs(wish) < Math.abs(speed);
  const rate = turning ? turn : braking ? stop : start;
  return approach(speed, wish, rate * dt);
}

/** Gravity and take-off speed for a jump of this height that takes this long to its top. */
export function jumpNumbers(height, seconds) {
  return { gravity: (2 * height) / (seconds * seconds), speed: (2 * height) / seconds };
}

/** One frame of rising or falling: returns [height, upward speed]. Same arc at any frame rate. */
export function fall(height, speed, { gravity, fallFactor = 1, maxFall = Infinity }, dt) {
  const pull = speed > 0 ? gravity : gravity * fallFactor;
  const next = Math.max(speed - pull * dt, -maxFall);
  return [height + ((speed + next) / 2) * dt, next];
}

/** Follows a target; after `halfLife` seconds half of the way is left, at any frame rate. */
export function smooth(value, target, halfLife, dt) {
  return target + (value - target) * 2 ** (-dt / halfLife);
}

/** Round stick dead zone: 0 inside `inner`, 1 from `outer` on, and even in between. */
export function deadZone(x, y, inner = 0.2, outer = 0.95) {
  const length = Math.hypot(x, y);
  if (length <= inner) return [0, 0];
  const scale = Math.min(1, (length - inner) / (outer - inner)) / length;
  return [x * scale, y * scale];
}

/** The camera stands still while the target is within `half` of it, then follows at the edge. */
export function cameraWindow(camera, target, half) {
  return Math.min(target + half, Math.max(target - half, camera));
}

/** Smooth movement from -1 to 1 for shake; give each axis its own whole-numbered channel. */
export function wobble(time, channel) {
  const first = Math.sin(time * 6.1 + channel * 17.3);
  return (first + Math.sin(time * 9.7 + channel * 5.1)) / 2;
}

const within = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(...a.map((value, axis) => value - b[axis]));

/** Starts and ends at rest; in the middle 1.5 times the mean speed. Share and answer: 0 to 1. */
export function ease(share) {
  const s = within(share, 0, 1);
  return s * s * (3 - 2 * s);
}

// A smooth curve between b and c; a and d are their neighbors. `knots` holds the four times,
// spaced by the root of each distance, which keeps uneven points from making loops.
function between(points, knots, u) {
  const mix = (a, b, from, to) =>
    a.map((value, axis) => value + ((b[axis] - value) * (u - from)) / (to - from));
  const [a, b, c, d] = points;
  const [ka, kb, kc, kd] = knots;
  const [ab, bc, cd] = [mix(a, b, ka, kb), mix(b, c, kb, kc), mix(c, d, kc, kd)];
  return mix(mix(ab, bc, ka, kc), mix(bc, cd, kb, kd), kb, kc);
}

/** A camera path through points such as [x, y, z]. Equal shares are equal lengths of the way. */
export function createPath({ points, pieces = 50 }) {
  const stops = points.filter((point, i) => !i || distance(point, points[i - 1]) > TINY);
  const last = stops.length - 1;
  const beyond = (end, inner) => end.map((value, axis) => 2 * value - inner[axis]);
  const all = last > 0
    ? [beyond(stops[0], stops[1]), ...stops, beyond(stops[last], stops[last - 1])] : stops;
  const knots = [0];
  for (let i = 1; i < all.length; i += 1) {
    knots.push(knots[i - 1] + Math.sqrt(distance(all[i - 1], all[i])));
  }
  // `way` counts stretches between stops: 1.5 is the middle of the second one.
  function curve(way) {
    const i = Math.min(Math.floor(way), last - 1);
    const u = knots[i + 1] + (knots[i + 2] - knots[i + 1]) * (way - i);
    return between(all.slice(i, i + 4), knots.slice(i, i + 4), u);
  }
  const places = last < 1 ? [stops[0]]
    : Array.from({ length: last * pieces + 1 }, (_, i) => curve(i / pieces));
  const lengths = [0];
  for (let i = 1; i < places.length; i += 1) {
    lengths.push(lengths[i - 1] + distance(places[i - 1], places[i]));
  }
  const length = lengths.at(-1);
  return {
    length,
    at(share) {
      if (last < 1) return [...stops[0]];
      const want = within(share, 0, 1) * length;
      let [low, high] = [0, lengths.length - 1];
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (lengths[middle] <= want) low = middle;
        else high = middle;
      }
      const part = (want - lengths[low]) / (lengths[high] - lengths[low]);
      return places[low].map((value, axis) => value + (places[high][axis] - value) * part);
    },
  };
}

/** The list of shots, [{ name, seconds }]. With `still`, each shot shows only its last picture. */
export function createCuts({ shots, still = false }) {
  const seconds = shots.reduce((sum, shot) => sum + shot.seconds, 0);
  let shown = "";
  return {
    seconds,
    /** The shot at this time, how far it is (0 to 1), and whether the picture cuts to it now. */
    at(time) {
      let from = 0;
      let index = 0;
      while (index < shots.length - 1 && time >= from + shots[index].seconds - TINY) {
        from += shots[index].seconds;
        index += 1;
      }
      const { name, seconds: own } = shots[index];
      const cut = name !== shown;
      shown = name;
      return { name, share: still ? 1 : within((time - from) / own, 0, 1), cut };
    },
  };
}

/** Where someone enters a scene that starts for all at `start`; play false: show its end only. */
export function joinScene(now, start, seconds, least = 1.5) {
  const time = Math.max(0, now - start);
  return { wait: Math.max(0, start - now), time, play: time <= TINY || seconds - time >= least };
}

/** Every way a scene can end. */
export const REASONS = ["finished", "skipped", "died", "left", "failed", "replaced", "timeout",
  "late"];

/** One scene with one cleanup, whatever ends it. `finish(reason)` sets the state of the game. */
export function createScene({ seconds, spare = 5, finish }) {
  const undos = [];
  const errors = [];
  let reason = "";
  let began = NaN;

  function attempt(task, ...given) {
    try {
      task(...given);
      return true;
    } catch (error) {
      errors.push(String(error?.message ?? error));
      return false;
    }
  }
  function end(why) {
    if (reason) return false;
    const known = REASONS.includes(why);
    if (!known) errors.push(`unknown reason "${why}"`);
    reason = known ? why : "failed"; // set first: a step that calls end again changes nothing
    while (undos.length) attempt(undos.pop());
    attempt(finish, reason);
    return true;
  }
  return {
    errors, // look at it after the end: a step that failed did not stop the others
    reason: () => reason,
    /** Say how to take a change back, before making it. After the end it runs at once. */
    undo(task) {
      if (reason) attempt(task);
      else undos.push(task);
    },
    /** True for the first call only. */
    end,
    /** Once a frame: `now` from the real clock, `time` from the scene's. True while it runs. */
    step(now, time, draw) {
      if (reason) return false;
      if (Number.isNaN(began)) began = now;
      if (time >= seconds - TINY) end("finished");
      else if (now - began > seconds + spare) end("timeout");
      else if (!attempt(draw, time)) end("failed");
      return !reason;
    },
  };
}
