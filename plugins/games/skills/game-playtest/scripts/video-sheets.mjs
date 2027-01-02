#!/usr/bin/env node
// Cuts a recording of a game into picture sheets, with a list of the true time of every tile.
//
// Start:  node video-sheets.mjs overview <recording> --whose own --out <folder>
//         node video-sheets.mjs dense <recording> --at 1:42,2:10 --whose own --out <folder>
//         node video-sheets.mjs compare <before> <after> --at 12.4,15.1 --whose own --out <folder>
//         all options are in references/recordings.md
// Needs:  Node 22 or newer, ffmpeg and ffprobe (never installed by this script)
// Writes: only into <folder>: <mode>-*.png, <mode>.json and <mode>.txt. Earlier ones of the same
//         mode are replaced only with --force. The recording is only read; its sound is measured
//         for silence and never written. Nothing is sent anywhere. Whoever opens a sheet with an
//         AI does send it.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { counter, startedDirectly, Unusable } from './check-output.mjs';
import {
  clock, firstMinuteTimes, offsetsAround, overviewTimes, pairFrames, pickFrames, secondsOf,
  sheetLayout, tileSize,
} from './video-plan.mjs';
import {
  describe, hundredth, linesFor, notesOf, save, sheetName, verdictOf,
} from './video-list.mjs';
import { cutSheets, findHints, localFile, needPrograms, readRecording } from './video-tools.mjs';

const EXIT = { PASS: 0, FAIL: 1, 'NOT RUN': 2 };
const MAX_PLACES = 5;
const MAX_TOKENS = 30000;
const SMALLEST_TILE = 200;
const RECORDINGS = { overview: 1, dense: 1, compare: 2 };
const text = { type: 'string' };
const yes = { type: 'boolean', default: false };
const OPTIONS = {
  out: text, whose: text, at: text, every: text, from: text, to: text, before: text, after: text,
  rate: text, tile: text, crop: text, 'max-tokens': text, cover: { ...text, multiple: true },
  checked: yes, force: yes, 'first-minute': yes, 'no-hints': yes,
};
const USED_BY = {
  every: ['overview'], from: ['overview'], to: ['overview'], 'first-minute': ['overview'],
  'no-hints': ['overview'], at: ['dense', 'compare'], before: ['dense', 'compare'],
  after: ['dense', 'compare'], rate: ['dense', 'compare'],
};

// ---- what was asked for -------------------------------------------------------------------

function numberOf(values, name, fallback, { min, max }) {
  if (values[name] === undefined) return fallback;
  const number = Number(values[name]);
  if (values[name].trim() === '' || !(number >= min && number <= max)) {
    throw new Unusable(`--${name} must be a number from ${min} to ${max}`);
  }
  return number;
}

function areaOf(given, name) {
  const numbers = given.split(',').map(Number);
  if (!/^\d+(?:,\d+){3}$/.test(given) || numbers[2] < 1 || numbers[3] < 1) {
    throw new Unusable(`--${name} "${given}" must be left,top,width,height in whole pixels`);
  }
  return numbers;
}

function readOptions(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
  } catch (error) {
    throw new Unusable(error.message);
  }
  const { values, positionals: [mode, ...recordings] } = parsed;
  if (!Object.hasOwn(RECORDINGS, mode ?? '')) {
    throw new Unusable('start with overview, dense or compare, then the recording');
  }
  if (recordings.length !== RECORDINGS[mode]) {
    throw new Unusable(`${mode} needs ${RECORDINGS[mode]} recording(s), got ${recordings.length}`);
  }
  for (const [name, modes] of Object.entries(USED_BY)) {
    if (values[name] && !modes.includes(mode)) throw new Unusable(`${mode} has no --${name}`);
  }
  if (!values.out) throw new Unusable('name the folder for the sheets with --out');
  return {
    ...values, mode, recordings,
    folder: resolve(values.out),
    covers: (values.cover ?? []).map((area) => areaOf(area, 'cover')),
    crop: values.crop === undefined ? null : areaOf(values.crop, 'crop'),
    tile: numberOf(values, 'tile', 640, { min: SMALLEST_TILE, max: 1920 }),
    maxTokens: numberOf(values, 'max-tokens', MAX_TOKENS, { min: 1, max: 1e6 }),
    every: numberOf(values, 'every', undefined, { min: 0.1, max: 3600 }),
  };
}

/** Somebody else's recording goes on only covered, cropped, or looked through by a person. */
function checkOwner({ whose, covers, crop, checked }) {
  if (!['own', 'tester'].includes(whose)) {
    throw new Unusable('say whose recording it is: --whose own (only the user is in it) or'
      + ' --whose tester. Recordings of children are not cut at all');
  }
  if (whose === 'tester' && !checked && covers.length === 0 && !crop) {
    throw new Unusable('a tester\'s recording needs --cover or --crop over camera, names and'
      + ' chat, or --checked once a person has watched it and found none');
  }
}

function checkAreas({ covers, crop }, recordings) {
  const [{ width, height }] = recordings;
  if (covers.length === 0 && !crop) return;
  if (recordings.some((other) => other.width !== width || other.height !== height)) {
    throw new Unusable('the recordings have different sizes, so one covered area cannot fit both;'
      + ' record both at the same size');
  }
  for (const [x, y, w, h] of [...covers, ...(crop ? [crop] : [])]) {
    if (x + w > width || y + h > height) {
      throw new Unusable(`the area ${[x, y, w, h]} lies outside the picture of ${width}x${height}`);
    }
  }
  if (crop && covers.length === 0 && crop[2] === width && crop[3] === height) {
    throw new Unusable('this --crop keeps the whole picture, so it hides nothing');
  }
}

// ---- which pictures -----------------------------------------------------------------------

function timesAt({ at, mode }) {
  if (!at) throw new Unusable(`${mode} needs --at with the time of the event`);
  return at.split(',').map((part) => secondsOf(part, '--at'));
}

const single = (recording, times, title) => ({
  title,
  sides: [{ recording, picked: pickFrames(recording.frames, times) }],
});

function planOverview(options, [recording]) {
  if (options['first-minute']) {
    if (options.every || options.from || options.to) {
      throw new Unusable('--first-minute has its own times; leave --every, --from and --to out');
    }
    return [single(recording, firstMinuteTimes(recording.length), 'first minute')];
  }
  const { from, to } = stretchOf(options, recording);
  return [single(recording, overviewTimes(from, to, options.every), 'overview')];
}

function stretchOf(options, { length }) {
  const from = options.from ? secondsOf(options.from, '--from') : 0;
  const end = options.to ? secondsOf(options.to, '--to') : length;
  const to = Math.min(end, options['first-minute'] ? 60 : length, length);
  if (from > to) throw new Unusable(`nothing lies between ${clock(from)} and ${clock(to)}`);
  return { from, to };
}

function windowOf(options, rate) {
  return offsetsAround({
    before: numberOf(options, 'before', 1, { min: 0, max: 30 }),
    after: numberOf(options, 'after', 1, { min: 0, max: 30 }),
    rate: numberOf(options, 'rate', rate, { min: 0.1, max: 120 }),
  });
}

function checkInside(time, { length }) {
  if (time > length + 0.05) {
    throw new Unusable(`${clock(time)} lies behind the end of the recording (${clock(length)})`);
  }
}

function planDense(options, [recording]) {
  const places = timesAt(options);
  if (places.length > MAX_PLACES) {
    throw new Unusable(`at most ${MAX_PLACES} places at once, got ${places.length}:`
      + ' pick the ones your question is about');
  }
  const offsets = windowOf(options, 8);
  return places.map((place) => {
    checkInside(place, recording);
    const times = offsets.map((offset) => place + offset)
      .filter((time) => time >= 0 && time <= recording.length + 0.001);
    return single(recording, times.length ? times : [place], `around ${clock(place)}`);
  });
}

function planCompare(options, recordings) {
  const events = timesAt(options);
  if (events.length !== 2) {
    throw new Unusable('compare needs two times: --at <event before>,<event after>');
  }
  recordings.forEach((recording, side) => checkInside(events[side], recording));
  const { pairs, outside } = pairFrames(
    recordings.map(({ frames, length }, side) => ({ frames, length, event: events[side] })),
    windowOf(options, 4),
  );
  return [{
    title: `event at ${events.map(clock).join(' before and ')} after`,
    events,
    outside,
    pairs,
    sides: recordings.map((recording, side) => ({
      recording,
      picked: pairs.map(({ offset, shown }) => ({
        wanted: events[side] + offset, frame: shown[side],
      })),
    })),
  }];
}

const PLANS = { overview: planOverview, dense: planDense, compare: planCompare };

/** Adds the size of the sheets, their number and what it costs to look at them. */
function withLayout(group, index, options) {
  const { recording, picked } = group.sides[0];
  const seen = options.crop ? { width: options.crop[2], height: options.crop[3] } : recording;
  const paired = options.mode === 'compare';
  const tile = tileSize(seen, options.tile, paired ? 2 : 1);
  const layout = sheetLayout(tile, picked.length, paired);
  const perSheet = paired ? layout.rows : layout.rows * layout.columns;
  const name = options.mode === 'dense' ? `dense-${index + 1}` : options.mode;
  return { ...group, tile, layout, perSheet, name, sheets: Math.ceil(picked.length / perSheet) };
}

// ---- the folder ---------------------------------------------------------------------------

const isOurs = (mode, name) => name === `${mode}.json` || name === `${mode}.txt`
  || new RegExp(`^${mode}(?:-\\d)?-\\d{2,}\\.png$`).test(name);

const removeOurs = ({ folder, mode }) => readdirSync(folder).filter((name) => isOurs(mode, name))
  .forEach((name) => rmSync(join(folder, name)));

function prepareFolder({ folder, mode, force }) {
  if (existsSync(folder) && !statSync(folder).isDirectory()) {
    throw new Unusable(`${folder} is a file, not a folder`);
  }
  mkdirSync(folder, { recursive: true });
  const old = readdirSync(folder).filter((name) => isOurs(mode, name));
  if (old.length > 0 && !force) {
    throw new Unusable(`${folder} already holds ${old.length} file(s) of an earlier ${mode};`
      + ' name another folder, or replace them with --force');
  }
  removeOurs({ folder, mode });
}

function pictureSize(path) {
  if (!existsSync(path)) return null;
  const bytes = readFileSync(path);
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

/**
 * A covered area fits one size only, so sheets with pictures of another size are thrown away.
 * Another size between two tiles makes ffmpeg start its count and the sheet anew.
 */
function checkSizes(sides, shown, options) {
  sides.forEach(({ recording: { width, height } }, side) => {
    const other = shown[side].find(({ size, place }, index) => place !== index
      || size !== `${width}x${height}`);
    if (!other) return;
    removeOurs(options);
    throw new Unusable('the picture changes its size inside the recording, so a covered area would'
      + ' slip and tiles get lost. No sheet was kept. Save a copy in one size first');
  });
}

/** Cuts the sheets and checks the time of every picture against the plan. */
function cut(group, options, check) {
  const { layout, tile, name } = group;
  const sides = group.sides.map(({ recording, picked }) => ({
    recording,
    frames: picked.map(({ frame }, row) => ({ ...frame, row }))
      .filter(({ pts }, row) => pts !== picked[row - 1]?.frame.pts),
  }));
  const { ok, shown, stderr } = cutSheets({
    sides, hidden: options, tile, layout, name, folder: options.folder,
  });
  checkSizes(sides, shown, options);
  const last = stderr.trim().split(/\r?\n/).at(-1);
  check(ok, `${group.title}: ffmpeg stopped: ${last}`);
  sides.forEach(({ frames }, side) => frames.forEach(({ pts, time }, index) => {
    check(shown[side][index]?.pts === pts,
      `${group.title}: the picture at ${clock(time)} is missing`);
  }));
  for (let sheet = 0; sheet < group.sheets; sheet += 1) {
    const size = pictureSize(join(options.folder, sheetName(group, sheet)));
    check(size === `${layout.width}x${layout.height}`,
      `${sheetName(group, sheet)}: ${size ? `is ${size}, not as planned` : 'was not written'}`);
  }
}

// ---- the run ------------------------------------------------------------------------------

function work(options) {
  checkOwner(options);
  needPrograms();
  const recordings = options.recordings.map((given) => readRecording(localFile(given)));
  checkAreas(options, recordings);
  const groups = PLANS[options.mode](options, recordings)
    .map((group, index) => withLayout(group, index, options));
  const tokens = groups.reduce((sum, { sheets, layout }) => sum + sheets * layout.tokens, 0);
  if (tokens > options.maxTokens) {
    throw new Unusable(`looking at these sheets would cost about ${tokens} tokens, more than the`
      + ` cap of ${options.maxTokens}: take a shorter stretch, fewer places or a smaller --tile,`
      + ' or raise --max-tokens');
  }
  prepareFolder(options);
  const { check, failures, total } = counter();
  for (const group of groups) cut(group, options, check);
  const wantsHints = options.mode === 'overview' && !options['no-hints'];
  const hints = wantsHints
    ? findHints(recordings[0], stretchOf(options, recordings[0]), options) : [];
  return {
    failures,
    total: total(),
    notRun: hints ? [] : ['the search for frozen, black and silent stretches'],
    sheets: groups.flatMap(describe),
    hints: hints ?? [],
    tokens,
    notes: notesOf(options, groups, recordings, hints),
    recordings: recordings.map(({ path, length, width, height, rate, sound }) => ({
      // the file name of a tester's recording may hold a name
      file: options.whose === 'own' ? basename(path) : 'withheld',
      seconds: hundredth(length), width, height, picturesPerSecond: hundredth(rate), sound,
    })),
  };
}

function main(argv) {
  try {
    const options = readOptions(argv);
    const result = work(options);
    const verdict = verdictOf(result);
    const { head, log } = save(options, result);
    console.log([head, ...linesFor(result), `log: ${log}`].join('\n'));
    return EXIT[verdict];
  } catch (error) {
    // a file or folder the system refuses is no fault in the recording
    if (!(error instanceof Unusable) && !error.syscall) throw error;
    console.log(`NOT RUN  video sheets  0/0\nnot run: ${error.message}\nlog: none`);
    return EXIT['NOT RUN'];
  }
}

if (startedDirectly(import.meta.url)) process.exitCode = main(process.argv.slice(2));
