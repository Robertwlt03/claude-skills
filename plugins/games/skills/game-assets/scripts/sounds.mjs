// Reads a WAV without packages and measures it: loudness, peak, clipping, silence, loop seam.
// Loudness follows ITU-R BS.1770: K-weighting, blocks of 400 ms, two gates.
export const QUIET = 10 ** (-50 / 20); // below this a start counts as silence
const db = (value) => 20 * Math.log10(value);

const READERS = {
  "1:8": [1, (b, at) => (b.readUInt8(at) - 128) / 128],
  "1:16": [2, (b, at) => b.readInt16LE(at) / 32768],
  "1:24": [3, (b, at) => b.readIntLE(at, 3) / 8388608],
  "1:32": [4, (b, at) => b.readInt32LE(at) / 2147483648],
  "3:32": [4, (b, at) => b.readFloatLE(at)],
  "3:64": [8, (b, at) => b.readDoubleLE(at)],
};

export function readWav(bytes) {
  if (bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WAVE") {
    throw new Error("not a WAV, whatever its name says");
  }
  let [format, data] = [null, null];
  for (let at = 12; at + 8 <= bytes.length;) {
    const name = bytes.toString("latin1", at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    const body = bytes.subarray(at + 8, at + 8 + size); // a size of "unknown" ends with the file
    if (name === "fmt ") format = body;
    if (name === "data") data ??= body;
    at += 8 + size + (size % 2);
  }
  if (!format || !data) throw new Error("WAV without format or data");
  const tag = format.readUInt16LE(0);
  const kind = tag === 0xfffe ? format.readUInt16LE(24) : tag;
  const [channels, rate, bits] = [format.readUInt16LE(2), format.readUInt32LE(4),
    format.readUInt16LE(14)];
  const reader = READERS[`${kind}:${bits}`];
  if (!reader || !channels || !rate) throw new Error(`WAV of kind ${kind} with ${bits} bits`);
  const [width, read] = reader;
  const length = Math.floor(data.length / width / channels);
  if (!length) throw new Error("WAV holds no sound");
  const tracks = Array.from({ length: channels }, (_, c) => {
    const track = new Float64Array(length);
    for (let i = 0; i < length; i += 1) track[i] = read(data, (i * channels + c) * width);
    return track;
  });
  return { rate, channels, bits, length, seconds: length / rate, tracks };
}

/** The two K-weighting filters for any sample rate; at 48 kHz they equal the standard's table. */
export function weighting(rate) {
  const make = (f, q) => {
    const k = Math.tan((Math.PI * f) / rate);
    return { k, q, a0: 1 + k / q + k * k };
  };
  const tail = ({ k, q, a0 }) => [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  const shelf = make(1681.974450955533, 0.7071752369554196);
  const high = 10 ** (3.999843853973347 / 20);
  const band = high ** 0.4996667741545416;
  const { k, q, a0 } = shelf;
  const pass = make(38.13547087602444, 0.5003270373238773);
  return [
    { b: [(high + (band * k) / q + k * k) / a0, (2 * (k * k - high)) / a0,
      (high - (band * k) / q + k * k) / a0], a: tail(shelf) },
    { b: [1, -2, 1], a: tail(pass) },
  ];
}

/** Energy per 100 ms after weighting, summed over the channels. */
function energies({ rate, length, tracks }) {
  const hop = Math.round(rate / 10);
  const bins = new Float64Array(Math.max(4, Math.ceil(length / hop)));
  for (const track of tracks) {
    const stages = weighting(rate).map(({ b, a }) => ({ b, a, x1: 0, x2: 0, y1: 0, y2: 0 }));
    for (let i = 0; i < length; i += 1) {
      let value = track[i];
      for (const s of stages) {
        const out = s.b[0] * value + s.b[1] * s.x1 + s.b[2] * s.x2 - s.a[0] * s.y1 - s.a[1] * s.y2;
        [s.x2, s.x1, s.y2, s.y1] = [s.x1, value, s.y1, out];
        value = out;
      }
      bins[Math.floor(i / hop)] += value * value / hop;
    }
  }
  return bins;
}

const level = (power) => -0.691 + 10 * Math.log10(power);
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;

/** `integrated` in LUFS for the whole file, `loudest` for its loudest 400 ms. */
export function loudnessOf(sound) {
  const bins = energies(sound);
  const blocks = Array.from({ length: bins.length - 3 }, (_, i) => mean(bins.subarray(i, i + 4)));
  const heard = blocks.filter((power) => level(power) > -70);
  const gate = heard.length ? level(mean(heard)) - 10 : 0;
  const counted = heard.filter((power) => level(power) > gate);
  return { integrated: counted.length ? level(mean(counted)) : -Infinity,
    loudest: level(Math.max(...blocks)) };
}

const TAPS = 16;
const SHIFTS = [0.25, 0.5, 0.75].map((shift) => Float64Array.from({ length: TAPS }, (_, i) => {
  const t = i - TAPS / 2 + 1 - shift;
  const fade = 0.5 + 0.5 * Math.cos((Math.PI * t) / (TAPS / 2));
  return (Math.sin(Math.PI * t) / (Math.PI * t)) * fade;
}));

/** Highest point of the curve between the samples too, in dB, by fourfold oversampling. */
export function truePeakOf({ tracks }) {
  let peak = 0;
  for (const track of tracks) for (const value of track) peak = Math.max(peak, Math.abs(value));
  const floor = peak / 2; // the curve cannot rise above the peak where all samples are low
  for (const track of tracks) {
    for (let i = 0; i < track.length; i += 1) {
      if (Math.abs(track[i]) < floor) continue;
      for (const taps of SHIFTS) {
        let sum = 0;
        for (let n = 0; n < TAPS; n += 1) sum += (track[i + n - TAPS / 2 + 1] ?? 0) * taps[n];
        peak = Math.max(peak, Math.abs(sum));
      }
    }
  }
  return db(peak);
}

/**
 * Runs of three or more samples stuck at the file's own highest value. The wave must have run into
 * them with a real step: the rounded top of a deep tone repeats its highest value too.
 */
export function flatTops({ tracks }) {
  let [runs, peak] = [0, 0];
  for (const track of tracks) for (const value of track) peak = Math.max(peak, Math.abs(value));
  for (const track of tracks) {
    let run = 0;
    for (let i = 1; i < track.length; i += 1) {
      const step = Math.abs(track[i] - track[i - 1]);
      if (Math.abs(track[i]) < peak * 0.99999) run = 0;
      else if (step > 1e-4) run = 1;
      else if (run) run += 1;
      if (run === 3) runs += 1;
    }
  }
  return { runs, atFullScale: peak >= 0.999 };
}

export const offsetOf = ({ tracks }) => Math.max(...tracks.map((track) => Math.abs(mean(track))));

/** Milliseconds of silence at the start and at the end. */
export function silenceOf({ tracks, length, rate }) {
  const heard = (i) => tracks.some((track) => Math.abs(track[i]) > QUIET);
  let [start, end] = [0, 0];
  while (start < length && !heard(start)) start += 1;
  while (end < length - start && !heard(length - 1 - end)) end += 1;
  return { start: (start / rate) * 1000, end: (end / rate) * 1000 };
}

/**
 * The jump and the kink where the end meets the start, each divided by the largest one that
 * occurs in the 50 ms on either side. Above 1 the seam is rougher than the sound itself.
 */
export function seamOfLoop({ tracks, length, rate }) {
  const near = Math.min(Math.round(rate / 20), Math.floor(length / 2) - 2);
  let [jump, kink] = [0, 0];
  for (const track of tracks) {
    const at = (i) => track[(i + length) % length];
    const step = (i) => Math.abs(at(i) - at(i - 1));
    const bend = (i) => Math.abs(at(i + 1) - 2 * at(i) + at(i - 1));
    let [steps, bends] = [0, 0];
    for (let i = 2; i < near; i += 1) {
      steps = Math.max(steps, step(i), step(-i));
      bends = Math.max(bends, bend(i), bend(-i - 1));
    }
    const ratio = (here, usual) => (here < QUIET ? 0 : here / Math.max(usual, 1e-6));
    jump = Math.max(jump, ratio(step(0), steps));
    kink = Math.max(kink, ratio(Math.max(bend(0), bend(-1)), bends));
  }
  return { jump, kink };
}
