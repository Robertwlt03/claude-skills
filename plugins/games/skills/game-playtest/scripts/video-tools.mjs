// Starts ffprobe and ffmpeg for video-sheets.mjs: reads the picture times, cuts the sheets and
// asks for hints. Not started by itself.
import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { Unusable } from './check-output.mjs';
import { GAP } from './video-plan.mjs';

const MAX_OUTPUT = 512 * 1024 * 1024;
// A playlist can name other files or web addresses, so only real containers and only the disk.
const SAFE_INPUT = ['-protocol_whitelist', 'file', '-format_whitelist',
  'mov,mp4,matroska,webm,avi,asf,mpegts,mpeg,flv,ogg,gif'];
const EMPTY = '0x808080';
const HINTS = {
  video: 'freezedetect=d=1,blackdetect=d=0.5',
  audio: 'silencedetect=d=2',
};

const programs = {
  ffmpeg: process.env.FFMPEG || 'ffmpeg',
  ffprobe: process.env.FFPROBE || 'ffprobe',
};

function run(name, parameters, cwd) {
  const { status, stdout, stderr, error } = spawnSync(programs[name], parameters,
    { cwd, encoding: 'utf8', maxBuffer: MAX_OUTPUT, windowsHide: true });
  if (error?.code === 'ENOENT') {
    throw new Unusable(`${name} was not found. This script installs nothing: install ffmpeg`
      + ' yourself, or name the program in the variable FFMPEG or FFPROBE');
  }
  if (error) throw new Unusable(`${name} could not run (${error.code})`);
  return { ok: status === 0, stdout, stderr };
}

/** Stops before anything is touched if one of the two programs is missing. */
export function needPrograms() {
  for (const name of Object.keys(programs)) {
    if (!run(name, ['-version']).ok) throw new Unusable(`${programs[name]} does not start`);
  }
}

/** The absolute path of a recording on this computer; an address on the network is refused. */
export function localFile(given) {
  if (/^[a-z][a-z\d+.-]+:/i.test(given) || /^[\\/]{2}/.test(given)) {
    throw new Unusable(`"${given}" is not a file on this computer; addresses are never opened`);
  }
  const path = resolve(given);
  if (!statSync(path, { throwIfNoEntry: false })?.isFile()) {
    throw new Unusable(`there is no recording at ${path}`);
  }
  return path;
}

function probe(path, parameters) {
  const { ok, stdout } = run('ffprobe', ['-v', 'error', ...SAFE_INPUT, ...parameters, path]);
  if (!ok) throw new Unusable('ffprobe cannot read this file as a video');
  return stdout;
}

/** Size as shown, sound or not, and the time of every picture on the clock of a player. */
export function readRecording(path) {
  const { streams = [], format = {} } = JSON.parse(probe(path,
    ['-show_streams', '-show_format', '-of', 'json']));
  const video = streams.find((stream) => stream.codec_type === 'video'
    && !stream.disposition?.attached_pic);
  if (!video) throw new Unusable('there is no video in this file');
  const [over, under] = video.time_base.split('/').map(Number);
  const start = Number(format.start_time) || 0;
  const packets = probe(path, ['-select_streams', String(video.index),
    '-show_entries', 'packet=pts,flags', '-of', 'csv=p=0']);
  const frames = packets.split(/\r?\n/).map((line) => line.split(','))
    .filter(([pts, flags = '']) => /^-?\d+$/.test(pts) && !flags.includes('D'))
    .map(([pts]) => ({ pts: Number(pts), time: (Number(pts) * over) / under - start }))
    .filter(({ time }) => time > -0.001)
    .sort((one, other) => one.time - other.time);
  if (frames.length === 0) throw new Unusable('the pictures in this file carry no times');
  const turned = (video.side_data_list ?? [])
    .some(({ rotation }) => Math.abs(rotation) % 180 === 90);
  const [width, height] = turned ? [video.height, video.width] : [video.width, video.height];
  const last = frames.at(-1).time;
  const rate = last > 0 ? (frames.length - 1) / last : 0;
  return {
    path, width, height, frames, start, rate,
    // a picture that hangs at the end stays on the screen until the recording stops
    length: Math.max(last, (Number(format.duration) || 0) - (rate > 0 ? 1 / rate : 0)),
    stream: video.index,
    // in these files ffmpeg can jump too far and lose pictures, so they are read from the start
    jumps: !/^mpeg/.test(format.format_name),
    sound: streams.some((stream) => stream.codec_type === 'audio'),
  };
}

/** Covering and cropping in the pixels of the recording, before anything is made smaller. */
function hiding({ covers, crop }) {
  return [
    ...covers.map(([x, y, w, h]) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=black:t=fill`),
    ...(crop ? [`crop=x=${crop[0]}:y=${crop[1]}:w=${crop[2]}:h=${crop[3]}`] : []),
  ];
}

/** Keeps exactly these pictures and prints the time of each one that came through. */
const choose = (frames, name) => `select='${frames.map(({ pts }) => `eq(pts,${pts})`).join('+')}',`
  + `showinfo@${name}`;

function shownBy(stderr, name) {
  const line = new RegExp(
    `^\\[showinfo@${name} @ [^\\]]*] n: *(\\d+) pts: *(-?\\d+) .*? s:(\\d+x\\d+) `, 'gm',
  );
  return [...stderr.matchAll(line)].map(([, place, pts, size]) => (
    { place: Number(place), pts: Number(pts), size }));
}

/** Opens only the stretch that is needed; `-copyts` keeps the real times in it. */
function input({ path, jumps }, from, to) {
  const first = jumps ? Math.max(0, from) : 0;
  return [...SAFE_INPUT, '-ss', first.toFixed(3), '-t', (to - first).toFixed(3), '-i', path];
}

/**
 * Cuts one group of sheets. `sides` holds one recording, or two whose pictures stand side by
 * side; each picture of a side has the `row` from which on it is shown. Returns what ffmpeg
 * really let through.
 */
export function cutSheets({ sides, hidden, tile, layout, name, folder }) {
  const inputs = sides.flatMap(({ recording, frames }) => input(recording, frames[0].time - 0.5,
    frames.at(-1).time + 0.5));
  const paired = sides.length > 1;
  const chains = sides.map(({ recording, frames }, side) => {
    const rows = frames.map(({ pts, row }) => `${row}*eq(PTS,${pts})`).join('+');
    return [
      `[${side}:${recording.stream}]${choose(frames, `s${side}`)}`,
      // the row becomes the time, so that equal distances from the event meet in one pair
      ...(paired ? [`setpts='(${rows})/TB'`, 'settb=1'] : []),
      'format=gbrp',
      ...hiding(hidden),
      `scale=${tile.width}:${tile.height}:force_original_aspect_ratio=decrease:flags=lanczos`,
      'setsar=1',
      `pad=${tile.width + (paired && side === 0 ? GAP : 0)}:${tile.height}`
        + `:(${tile.width}-iw)/2:(oh-ih)/2:${EMPTY}`,
    ].join(',') + (paired ? `[v${side}]` : '');
  });
  const grid = `tile=${paired ? 1 : layout.columns}x${layout.rows}:padding=${GAP}:color=${EMPTY}`;
  const filter = paired ? `${chains.join(';')};[v0][v1]hstack,${grid}[out]`
    : `${chains[0]},${grid}[out]`;
  const { ok, stderr } = run('ffmpeg', ['-hide_banner', '-nostdin', '-nostats', '-n', '-copyts',
    ...inputs, '-filter_complex', filter, '-map', '[out]', '-an', '-sn', '-dn',
    '-map_metadata', '-1', '-fps_mode', 'passthrough', `${name}-%02d.png`], folder);
  // the name of the file may be the name of a person, and this text goes into the list
  const said = sides.reduce((text, { recording }) => text.replaceAll(recording.path,
    'the recording'), stderr);
  return { ok, shown: sides.map((_, side) => shownBy(stderr, `s${side}`)), stderr: said };
}

/** Stretches where the picture stands still or is black, or the sound is silent. */
export function findHints(recording, { from, to }, hidden) {
  const { stream, sound, start } = recording;
  const maps = ['-map', `0:${stream}`, '-vf', [...hiding(hidden), HINTS.video].join(','),
    ...(sound ? ['-map', '0:a:0', '-af', HINTS.audio] : [])];
  const { ok, stderr } = run('ffmpeg', ['-hide_banner', '-nostdin', '-nostats', '-copyts',
    ...input(recording, from, to + 0.05), ...maps, '-f', 'null', '-']);
  if (!ok) return null;
  const pairs = (detector, begin, end) => {
    const find = (word) => [...stderr.matchAll(
      new RegExp(`^\\[Parsed_${detector}_\\d+ @ [^\\]]*].*?${word}: *(-?[\\d.]+)`, 'gm'),
    )].map((match) => Number(match[1]) - start);
    const ends = find(end);
    return find(begin).map((time, index) => ({
      from: Math.max(from, time), to: ends[index] ?? to,
    })).filter((stretch) => stretch.to > from);
  };
  const named = (kind, found) => found.map((stretch) => ({ kind, ...stretch }));
  return [
    ...named('picture hardly changes', pairs('freezedetect', 'freeze_start', 'freeze_end')),
    ...named('black picture', pairs('blackdetect', 'black_start', 'black_end')),
    ...named('silence', pairs('silencedetect', 'silence_start', 'silence_end')),
  ].sort((one, other) => one.from - other.from);
}
