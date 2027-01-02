// What a player can set, with one place that checks, tells and saves it: shake, flashes, the
// short pause on a hit, reduced motion, text size and three volumes. A change counts at once, in
// every part that listens.
// Settings.luau is the same for Roblox; settings-cases.json tests both.
//
// Start:  copy it into the game, then: import { pageSettings } from "./settings.mjs";
//         const settings = pageSettings("my-game-settings");
//         settings.onChange((values) => { music.volume = settings.volume("Music"); });
// Needs:  a browser. createSettings() alone needs nothing and works in any JavaScript.
// Writes: pageSettings() saves what the player chose into the page's localStorage.

export const DEFAULTS = Object.freeze({
  shake: true,
  flashes: true,
  hitStop: true,
  reducedMotion: false,
  textSize: 1,
  volumeMaster: 0.8, // starting values
  volumeMusic: 0.8,
  volumeEffects: 0.8,
});
const RANGES = {
  textSize: [0.8, 2],
  volumeMaster: [0, 1],
  volumeMusic: [0, 1],
  volumeEffects: [0, 1],
};

// The value as it may be used, or undefined when it is no answer for this setting.
function allowed(name, value) {
  const isKnown = Object.hasOwn(DEFAULTS, name) && typeof value === typeof DEFAULTS[name];
  if (!isKnown || Number.isNaN(value)) return undefined;
  if (!RANGES[name]) return value;
  const [least, most] = RANGES[name];
  return Math.min(most, Math.max(least, value));
}

const cleaned = (saved) =>
  Object.fromEntries(
    Object.keys(DEFAULTS)
      .map((name) => [name, allowed(name, saved?.[name])])
      .filter(([, value]) => value !== undefined),
  );

// Runs one function of the game, so that an error in it stops nothing else.
function call(run, values) {
  try {
    run(values);
  } catch (problem) {
    console.error("settings:", problem);
  }
}

// `saved` is what chosen() gave back last time; anything wrong in it is ignored. `reducedMotion` is
// the system's own setting, the starting value. `save` gets what the player chose.
export function createSettings({ saved, reducedMotion = false, save = () => {} } = {}) {
  let picked = cleaned(saved);
  let platform = { reducedMotion };
  const listeners = new Set();
  const all = () => ({ ...DEFAULTS, ...platform, ...picked });
  const get = (name) => {
    if (!Object.hasOwn(DEFAULTS, name)) throw new Error(`settings has no "${name}"`);
    return all()[name];
  };
  const tell = () => [...listeners].forEach((listener) => call(listener, all()));
  const change = (next) => {
    picked = next;
    tell();
    call(save, { ...picked });
  };
  return {
    get,
    all,
    // Only what the player chose, which is what gets saved: the rest keeps following the system.
    chosen: () => ({ ...picked }),
    // Returns false when the name or the kind of value is wrong, and then nothing has changed.
    set(name, value) {
      const clean = allowed(name, value);
      if (clean !== undefined) change({ ...picked, [name]: clean });
      return clean !== undefined;
    },
    reset: () => change({}),
    // Calls `listener` now and after every change. Returns the function that ends it.
    onChange(listener) {
      listeners.add(listener);
      call(listener, all());
      return () => listeners.delete(listener);
    },
    // The player changed the system's own setting while playing.
    followPlatform(next) {
      platform = { reducedMotion: next };
      tell();
    },
    // Shake is motion, so reduced motion wins over the switch.
    canShake: () => get("shake") && !get("reducedMotion"),
    // How loud a sound plays: volume("Music") is the music's own volume times the master's.
    volume: (kind) => get("volumeMaster") * get(`volume${kind}`),
  };
}

// The settings of a page: kept in localStorage under `key`, started from the system's setting.
export function pageSettings(key, page = globalThis) {
  // Both throw when the browser blocks storage; the game then runs without saving.
  const read = () => {
    try {
      return JSON.parse(page.localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const motion = page.matchMedia("(prefers-reduced-motion: reduce)");
  const settings = createSettings({
    saved: read(),
    reducedMotion: motion.matches,
    save: (chosen) => page.localStorage.setItem(key, JSON.stringify(chosen)),
  });
  motion.addEventListener("change", ({ matches }) => settings.followPlatform(matches));
  return settings;
}
