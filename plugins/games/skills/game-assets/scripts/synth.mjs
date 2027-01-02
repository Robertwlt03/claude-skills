// Makes sounds from numbers: short effects from recipes, a wind bed and a plain music loop. A
// recipe is a list of voices; change a number, run again, compare by ear.
import { randomOf } from "./grounds.mjs";
import { loudnessOf, truePeakOf } from "./sounds.mjs";
import { wavOf } from "./write.mjs";

const RATE = 48000;
const TURN = 2 * Math.PI;

// Overtones of each wave as [multiple, strength]. Written out as sines, so that none of them folds
// back as a false tone; those above 14 kHz are left out while playing.
const WAVES = {
  sine: [[1, 1]],
  triangle: [1, 3, 5, 7, 9].map((n, i) => [n, (i % 2 ? -1 : 1) / n ** 2]),
  square: Array.from({ length: 16 }, (_, i) => [2 * i + 1, 0.75 / (2 * i + 1)]),
  bell: [[1, 1], [2, 0.4], [3.01, 0.22], [5.2, 0.1]],
};
const KNOWN = ["wave", "from", "to", "at", "seconds", "attack", "decay", "level", "cut", "cutTo"];

/**
 * The effects. `from` and `to` are hertz, `cut` and `cutTo` the low-pass of a noise, `decay` the
 * time in which a voice falls to a third, `vary` how far the seed may move every pitch.
 */
export const RECIPES = {
  soft: {
    pickup: [{ wave: "bell", from: 784, seconds: 0.3, decay: 0.07, level: 0.7 },
      { wave: "bell", from: 1175, at: 0.07, seconds: 0.45, decay: 0.12 }],
    jump: [{ wave: "triangle", from: 230, to: 520, seconds: 0.22, decay: 0.1, attack: 0.008 },
      { wave: "noise", cut: 900, cutTo: 2600, seconds: 0.16, decay: 0.06, level: 0.18 }],
    hit: [{ wave: "noise", cut: 5200, cutTo: 500, seconds: 0.16, decay: 0.03, level: 0.9 },
      { wave: "sine", from: 190, to: 52, seconds: 0.24, decay: 0.07 }],
    step: [{ wave: "noise", cut: 1500, cutTo: 350, seconds: 0.11, decay: 0.022 },
      { wave: "sine", from: 120, to: 70, seconds: 0.09, decay: 0.025, level: 0.6 }],
    click: [{ wave: "sine", from: 1500, to: 900, seconds: 0.06, decay: 0.012, attack: 0.001 },
      { wave: "noise", cut: 5000, seconds: 0.02, decay: 0.004, level: 0.25, attack: 0.001 }],
  },
  chip: {
    pickup: [{ wave: "square", from: 784, seconds: 0.06, decay: 0.3, level: 0.8 },
      { wave: "square", from: 988, at: 0.055, seconds: 0.06, decay: 0.3, level: 0.8 },
      { wave: "square", from: 1175, at: 0.11, seconds: 0.28, decay: 0.09 }],
    jump: [{ wave: "square", from: 190, to: 620, seconds: 0.2, decay: 0.11 }],
    hit: [{ wave: "noise", cut: 7000, cutTo: 700, seconds: 0.18, decay: 0.045, level: 0.9 },
      { wave: "square", from: 210, to: 55, seconds: 0.18, decay: 0.06, level: 0.8 }],
    step: [{ wave: "noise", cut: 2600, cutTo: 600, seconds: 0.07, decay: 0.018 }],
    click: [{ wave: "square", from: 1050, to: 800, seconds: 0.04, decay: 0.014, attack: 0.001 }],
  },
};
/** How many versions of each effect; what is heard often gets more. */
export const VERSIONS = { hit: 3, step: 4 };

function refuse(name, voice) {
  const strange = Object.keys(voice).find((key) => !KNOWN.includes(key));
  if (strange) throw new Error(`${name}: unknown "${strange}". Known: ${KNOWN.join(", ")}`);
  if (voice.wave !== "noise" && !WAVES[voice.wave]) {
    throw new Error(`${name}: wave "${voice.wave}", known: noise, `
      + `${Object.keys(WAVES).join(", ")}`);
  }
  for (const key of ["seconds", voice.wave === "noise" ? "cut" : "from"]) {
    if (!(voice[key] > 0)) throw new Error(`${name}: a voice needs "${key}" above 0`);
  }
}

/** Two low-pass steps one after the other, with a cut that can move while the sound plays. */
function lowPass() {
  let [one, two] = [0, 0];
  return (value, cut) => {
    const part = 1 - Math.exp((-TURN * cut) / RATE);
    one += part * (value - one);
    two += part * (one - two);
    return two;
  };
}

/** Adds one voice to the track; past the end it goes on at the start, so a loop keeps its tail. */
function addVoice(track, voice, random, pitch = 1) {
  const { wave, from, to = from, at = 0, seconds, attack = 0.003, decay = seconds / 3, level = 1,
    cut, cutTo = cut } = voice;
  const length = Math.round(seconds * RATE);
  const start = Math.round(at * RATE);
  const filter = lowPass();
  let phase = 0;
  for (let i = 0; i < length; i += 1) {
    const [t, share] = [i / RATE, i / length];
    const loud = level * Math.min(1, t / attack) * Math.exp(-t / decay)
      * Math.min(1, (length - i) / (0.004 * RATE));
    let value = 0;
    if (wave === "noise") {
      value = 2.5 * filter(random() * 2 - 1, cut * (cutTo / cut) ** share);
    } else {
      const hertz = from * pitch * (to / from) ** share;
      phase = (phase + hertz / RATE) % 1000;
      for (const [n, strength] of WAVES[wave]) {
        if (n * hertz < 14000) value += strength * Math.sin(TURN * n * phase);
      }
    }
    track[(start + i) % track.length] += loud * value;
  }
}

/** Takes away what sits below 25 Hz: it is not heard and pushes the wave off center. */
function center(track, loop) {
  const keep = Math.exp((-TURN * 25) / RATE);
  let [before, out] = [0, 0];
  for (let i = loop ? -track.length : 0; i < track.length; i += 1) {
    const value = track.at(i);
    out = keep * (out + value - before);
    before = value;
    if (i >= 0) track[i] = out;
    else if (i === -1) before = value;
  }
}

/** A short effect as one track. The seed moves the pitch a little, never the character. */
export function effectSound(name, voices, seed, vary = 0.04) {
  for (const voice of voices) refuse(name, voice);
  const random = randomOf(seed);
  const seconds = Math.max(...voices.map((voice) => (voice.at ?? 0) + voice.seconds));
  const track = new Float64Array(Math.round(seconds * RATE) + 1);
  const pitch = 1 + (random() * 2 - 1) * vary;
  for (const voice of voices) addVoice(track, voice, random, pitch);
  center(track, false);
  const fade = Math.round(0.005 * RATE);
  for (let i = 0; i < fade; i += 1) track[track.length - 1 - i] *= i / fade;
  return [track];
}

/** A bed of wind: noise whose color and strength drift, the end laid over the beginning. */
export function windBed(channels, seed, seconds = 12) {
  const length = Math.round(seconds * RATE);
  const over = RATE * 2;
  return Array.from({ length: channels }, (_, channel) => {
    const random = randomOf(seed * 7 + channel);
    const filter = lowPass();
    const turns = [1, 2, 3].map((n) => [n, random() * TURN]);
    const long = Float64Array.from({ length: length + over }, (__, i) => {
      const drift = turns.reduce((sum, [n, turn]) =>
        sum + Math.sin((TURN * n * i) / length + turn) / n, 0) / 1.8;
      return filter(random() * 2 - 1, 420 + 190 * drift) * (1 + 0.35 * drift);
    });
    const track = long.slice(0, length);
    for (let i = 0; i < over; i += 1) {
      const turn = (i / over) * (Math.PI / 2);
      track[i] = long[i] * Math.sin(turn) + long[length + i] * Math.cos(turn);
    }
    center(track, true);
    return track;
  });
}

const note = (steps) => 220 * 2 ** (steps / 12);
// Chords as steps above the A below middle C, two bars each.
const WALKS = [[[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
  [[0, 3, 7], [5, 8, 12], [-4, 0, 3], [-2, 2, 5]]];

/** Eight bars with bass, broken chords and a sparse tune. A stand-in with a beat, no theme. */
export function musicLoop(channels, chip, seed) {
  const random = randomOf(seed);
  const beat = 60 / 100;
  const length = Math.round(32 * beat * RATE);
  const sides = Array.from({ length: channels }, () => new Float64Array(length));
  // Left and right get each voice at a slightly different strength.
  const play = (voice, pan) => sides.forEach((track, side) => addVoice(track, { ...voice,
    level: voice.level * (1 + (side ? pan : -pan)) }, random));
  const walk = WALKS[seed % WALKS.length];
  const [lead, low] = chip ? ["square", "triangle"] : ["bell", "sine"];
  walk.forEach((chord, part) => {
    const at = part * 8 * beat;
    for (const [when, steps] of [[0, 0], [1.5, 0], [3, 0], [4, 0], [5.5, 7], [7, 0]]) {
      play({ wave: low, from: note(chord[0] + steps - 12), at: at + when * beat,
        seconds: 1.5 * beat, decay: 0.45, level: 0.36 }, 0);
    }
    for (let i = 0; i < 16; i += 1) {
      const tone = [0, 1, 2, 1][i % 4];
      play({ wave: chip ? "triangle" : "bell", from: note(chord[tone] + (i % 8 > 3 ? 12 : 0)),
        at: at + (i * beat) / 2, seconds: 0.5, decay: 0.16, level: i % 4 ? 0.13 : 0.19 }, 0.35);
    }
    for (const when of [0, 1.5, 3, 5, 6]) {
      if (random() < 0.3) continue;
      play({ wave: lead, from: note(chord[Math.floor(random() * 3)] + 12), at: at + when * beat,
        seconds: 1.3 * beat, decay: 0.3, attack: 0.006, level: chip ? 0.13 : 0.2 }, -0.25);
    }
  });
  sides.forEach((track) => center(track, true));
  return sides;
}

/** Rounds the highest peaks off, so that a very short sound can get loud enough. */
const press = (track, drive) => track.map((value) => Math.tanh(value * drive) / Math.tanh(drive));

/** Brings a sound to its target in LUFS, or as near as the allowed peak lets it, as a WAV. */
export function finish(tracks, { measure, target, maxPeak }) {
  const gainOf = (list) => {
    const sound = { rate: RATE, length: list[0].length, tracks: list };
    const wanted = target - loudnessOf(sound)[measure];
    const free = maxPeak - 0.2 - truePeakOf(sound);
    return { missing: wanted - free, gain: 10 ** (Math.min(wanted, free) / 20) };
  };
  const top = Math.max(...tracks.map((track) => track.reduce((high, value) =>
    Math.max(high, Math.abs(value)), 0))) || 1;
  const even = tracks.map((track) => track.map((value) => value / top));
  let [ready, found] = [even, gainOf(even)];
  for (let drive = 1; drive <= 3 && found.missing > 2; drive += 0.5) {
    ready = even.map((track) => press(track, drive));
    found = gainOf(ready);
  }
  return wavOf({ seconds: ready[0].length / RATE, rate: RATE, channels: ready.length,
    wave: (t, channel) => ready[channel][Math.round(t * RATE)] * found.gain });
}
