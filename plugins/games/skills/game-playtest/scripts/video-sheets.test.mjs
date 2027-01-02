// Start: node --test video-sheets.test.mjs
// The clips are drawn by ffmpeg itself: a few seconds, 320x180, nobody in them.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  clock, firstMinuteTimes, frameAt, offsetsAround, overviewTimes, pairFrames, pickFrames,
  secondsOf, sheetLayout, tileSize, tokensOf,
} from './video-plan.mjs';

const SCRIPT = fileURLToPath(new URL('./video-sheets.mjs', import.meta.url));
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const found = [FFMPEG, process.env.FFPROBE || 'ffprobe']
  .every((program) => spawnSync(program, ['-version']).status === 0);
const needsFfmpeg = { skip: found ? false : 'NOT RUN: ffmpeg or ffprobe is missing' };

const root = mkdtempSync(join(tmpdir(), 'playtest \u00dcbung '));
after(() => rmSync(root, { recursive: true, force: true }));
let count = 0;

function outFolder() {
  count += 1;
  return join(root, `B\u00f6gen ${count}`);
}

function start(parameters, { script = SCRIPT, env = {} } = {}) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...parameters],
    { encoding: 'utf8', env: { ...process.env, ...env } });
  assert.equal(stderr, '');
  return { status, stdout };
}

function sheets(mode, recordings, options = [], settings = {}) {
  const folder = outFolder();
  const owner = options.includes('--whose') ? [] : ['--whose', 'own'];
  const result = start([mode, ...recordings, '--out', folder, ...owner, ...options], settings);
  const list = join(folder, `${mode}.json`);
  return { ...result, folder, list: existsSync(list) ? JSON.parse(readFileSync(list)) : null };
}

const clips = new Map();

/** Draws a clip once: `filters` change ffmpeg's moving test picture, `more` is for the output. */
function clip(name, {
  filters = 'null', seconds = 4, rate = 30, size = '320x180', sound = [], more = [],
} = {}) {
  if (!clips.has(name)) {
    const path = join(root, name);
    const { status, stderr } = spawnSync(FFMPEG, ['-v', 'error', '-nostdin', '-y',
      '-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=${rate}:duration=${seconds}`, ...sound,
      '-vf', filters, '-pix_fmt', 'yuv420p', ...more, path], { encoding: 'utf8' });
    assert.equal(status, 0, stderr);
    clips.set(name, path);
  }
  return clips.get(name);
}

/** Black, then white from that second on: the event is visible in every pixel. */
const flashAt = (second, name) => clip(name, {
  filters: 'drawbox=c=black:t=fill,'
    + `drawbox=c=white:t=fill:enable='gte(t,${second})'`,
});

/** Red, green and blue of one pixel of a sheet. */
function pixel(path, x, y) {
  const { stdout } = spawnSync(FFMPEG, ['-v', 'error', '-nostdin', '-i', path,
    '-vf', `format=rgb24,crop=1:1:${x}:${y}:exact=1`, '-f', 'rawvideo', '-']);
  return [...stdout];
}
const isBlack = (color) => color.every((part) => part < 30);
const isWhite = (color) => color.every((part) => part > 225);

function refuses({ status, stdout, folder }, expected) {
  assert.equal(status, 2, stdout);
  assert.match(stdout, /^NOT RUN {2}video sheets/);
  assert.match(stdout, expected);
  if (folder) assert.equal(existsSync(folder), false, 'a refused run must not write');
}

// ---- the plan, without ffmpeg -------------------------------------------------------------

test('reads times as people write them and refuses the rest', () => {
  assert.equal(secondsOf('102', 'x'), 102);
  assert.equal(secondsOf('1:42.5', 'x'), 102.5);
  assert.equal(secondsOf('1:02:03', 'x'), 3723);
  for (const wrong of ['', '1:75', '-3', 'later', '1.2.3']) {
    assert.throws(() => secondsOf(wrong, 'x'), /is no time/);
  }
  assert.equal(clock(102.5), '1:42.50');
  assert.equal(clock(59.999), '1:00.00');
});

test('counts tokens with the documented formula and its published example', () => {
  assert.equal(tokensOf(1920, 1080), 2691);
  assert.equal(tokensOf(200, 200), 64);
  assert.equal(tokensOf(1000, 1000), 1296);
});

test('spreads at most 45 tiles over a recording', () => {
  assert.equal(overviewTimes(0, 180).length, 45);
  assert.equal(overviewTimes(0, 180)[1], 4);
  assert.equal(overviewTimes(0, 1799).length <= 45, true);
  assert.deepEqual(overviewTimes(0, 3), [0, 1, 2, 3]);
  assert.deepEqual(overviewTimes(2, 3, 0.5), [2, 2.5, 3]);
});

test('looks at the first 20 seconds twice as often as at the rest of the minute', () => {
  const times = firstMinuteTimes(300);
  assert.equal(times.length, 41);
  assert.deepEqual(times.slice(18, 23), [18, 19, 20, 22, 24]);
  assert.equal(times.at(-1), 60);
  assert.deepEqual(firstMinuteTimes(3.5), [0, 1, 2, 3]);
});

const framesAt = (...times) => times.map((time, pts) => ({ pts, time }));

test('takes the picture that was on the screen, not the next one', () => {
  const frames = framesAt(0, 0.5, 2);
  assert.equal(frameAt(frames, 1.9).time, 0.5);
  assert.equal(frameAt(frames, 2).time, 2);
  assert.deepEqual(pickFrames(frames, [0.5, 1, 1.5, 2]).map(({ frame }) => frame.time), [0.5, 2]);
});

test('pairs equal seconds around the event and stretches nothing', () => {
  const frames = framesAt(...Array.from({ length: 41 }, (_, index) => index / 10));
  const offsets = offsetsAround({ before: 1, after: 1, rate: 2 });
  assert.deepEqual(offsets, [-1, -0.5, 0, 0.5, 1]);
  const { pairs, outside } = pairFrames(
    [{ frames, length: 4, event: 0.5 }, { frames, length: 4, event: 3 }], offsets,
  );
  assert.equal(outside, 1);
  assert.deepEqual(pairs.map(({ shown }) => shown.map(({ time }) => time)),
    [[0, 2.5], [0.5, 3], [1, 3.5], [1.5, 4]]);
});

test('keeps every sheet small enough to be read unshrunk', () => {
  for (const [width, height] of [[1920, 1080], [1080, 1920], [1024, 768], [320, 180]]) {
    for (const side of [200, 640, 960, 1920]) {
      for (const paired of [false, true]) {
        const layout = sheetLayout(tileSize({ width, height }, side, paired ? 2 : 1), 20, paired);
        assert.ok(layout.rows >= 1 && layout.tokens <= 4784);
        assert.ok(Math.max(layout.width, layout.height) <= 2000);
      }
    }
  }
  const usual = sheetLayout(tileSize({ width: 1920, height: 1080 }, 640), 45);
  assert.deepEqual([usual.columns, usual.rows], [3, 3]);
});

// ---- what is refused ----------------------------------------------------------------------

test('says NOT RUN and installs nothing when ffmpeg is missing', () => {
  const folder = outFolder();
  const result = start(['overview', 'x.mp4', '--whose', 'own', '--out', folder],
    { env: { FFMPEG: join(root, 'no-such-program') } });
  refuses({ ...result, folder }, /ffmpeg was not found.*installs nothing/);
});

test('refuses a call that is not complete', () => {
  refuses(start([]), /start with overview, dense or compare/);
  refuses(start(['constructor', 'x.mp4']), /start with overview/);
  refuses(start(['overview', 'x.mp4', '--whose', 'own']), /--out/);
  refuses(sheets('compare', ['x.mp4']), /compare needs 2 recording/);
  refuses(sheets('overview', ['x.mp4'], ['--fast']), /--fast/);
  refuses(sheets('overview', ['x.mp4'], ['--at', '3']), /overview has no --at/);
  refuses(sheets('dense', ['x.mp4'], ['--tile', '90']), /--tile must be/);
  refuses(sheets('dense', ['x.mp4'], ['--cover', '1,2,3']), /left,top,width,height/);
});

test('refuses a tester\'s recording that is neither covered nor checked', needsFfmpeg, () => {
  const plain = clip('plain.mp4');
  refuses(start(['overview', plain, '--out', outFolder()]), /say whose recording/);
  refuses(sheets('overview', [plain], ['--whose', 'child']), /children are not cut/);
  refuses(sheets('overview', [plain], ['--whose', 'tester']), /needs --cover or --crop/);
  refuses(sheets('overview', [plain], ['--whose', 'tester', '--crop', '0,0,320,180']),
    /hides nothing/);
  refuses(sheets('overview', [plain], ['--whose', 'tester', '--cover', '300,0,40,20']),
    /outside the picture/);
});

test('opens no address and no playlist that could lead to one', needsFfmpeg, () => {
  for (const address of ['https://example.com/a.mp4', 'rtmp://example.com/a', 'concat:a|b',
    '\\\\server\\share\\a.mp4', '//server/share/a.mp4']) {
    refuses(sheets('overview', [address]), /never opened/);
  }
  const list = join(root, 'playlist.mp4');
  writeFileSync(list, `#EXTM3U\n#EXTINF:4,\n${clip('plain.mp4')}\n#EXT-X-ENDLIST\n`);
  refuses(sheets('overview', [list]), /cannot read this file as a video/);
  refuses(sheets('overview', [join(root, 'nothing.mp4')]), /no recording at/);
});

test('stops above the token cap, before it writes', needsFfmpeg, () => {
  refuses(sheets('overview', [clip('plain.mp4')], ['--max-tokens', '100']),
    /about \d+ tokens, more than the cap of 100/);
});

test('refuses times behind the end and more than five places', needsFfmpeg, () => {
  const plain = clip('plain.mp4');
  refuses(sheets('dense', [plain], ['--at', '9']), /behind the end/);
  refuses(sheets('dense', [plain], ['--at', '1,1,1,1,1,1']), /at most 5 places/);
  refuses(sheets('dense', [plain]), /needs --at/);
  refuses(sheets('compare', [plain, plain], ['--at', '1']), /needs two times/);
  refuses(sheets('overview', [plain], ['--from', '3', '--to', '1']), /nothing lies between/);
});

// ---- what is cut --------------------------------------------------------------------------

test('makes an overview whose times are the real ones', needsFfmpeg, () => {
  const { status, stdout, list, folder } = sheets('overview', [flashAt(2, 'L\u00e4ufe zwei.mp4')]);
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS {2}video sheets/);
  const [sheet] = list.sheets;
  assert.deepEqual(sheet.tiles.map(({ time }) => time), [0, 1, 2, 3]);
  assert.equal(list.tokens, tokensOf(sheet.width, sheet.height));
  const path = join(folder, sheet.file);
  assert.ok(isBlack(pixel(path, 324 + 100, 90)), 'second 1 is still black');
  assert.ok(isWhite(pixel(path, 648 + 100, 90)), 'second 2 is white');
  assert.match(readFileSync(join(folder, 'overview.txt'), 'utf8'),
    /row 1: 0:00\.00 \| 0:01\.00 \| 0:02\.00\n {2}row 2: 0:03\.00/);
});

test('hints at a planted freeze, a black part and silence, and at nothing in a clean clip',
  needsFfmpeg, () => {
    const planted = clip('planted.mp4', {
      filters: 'loop=loop=60:size=1:start=45,drawbox=c=black:t=fill:enable=\'between(t,4.5,5.3)\'',
      sound: ['-f', 'lavfi', '-i', 'anullsrc=d=6'],
    });
    const { list, stdout } = sheets('overview', [planted]);
    const hint = (kind) => list.hints.find((one) => one.kind === kind);
    const frozen = hint('picture hardly changes');
    assert.ok(Math.abs(frozen.from - 1.5) < 0.2 && Math.abs(frozen.to - 3.5) < 0.2, stdout);
    assert.ok(Math.abs(hint('black picture').from - 4.5) < 0.1, stdout);
    assert.ok(hint('silence'), stdout);
    assert.match(stdout, /one small moving figure looks the same/);

    const clean = sheets('overview', [clip('plain.mp4')]);
    assert.deepEqual(clean.list.hints, []);
    assert.deepEqual(sheets('overview', [planted], ['--no-hints']).list.hints, []);
    const late = sheets('overview', [planted], ['--from', '4']);
    assert.deepEqual(late.list.hints.map(({ kind }) => kind), ['silence', 'black picture']);
    assert.ok(Math.abs(late.list.hints[1].from - 4.5) < 0.1);
  });

test('cuts a dense stretch with the times of the recording', needsFfmpeg, () => {
  const { status, list, folder } = sheets('dense', [flashAt(2, 'L\u00e4ufe zwei.mp4')],
    ['--at', '2,0:00', '--before', '0.5', '--after', '0.5', '--rate', '4']);
  assert.equal(status, 0);
  assert.deepEqual(list.sheets.map(({ file }) => file), ['dense-1-01.png', 'dense-2-01.png']);
  const [event, beginning] = list.sheets;
  assert.deepEqual(event.tiles.map(({ wanted }) => wanted), [1.5, 1.75, 2, 2.25, 2.5]);
  assert.ok(event.tiles.every(({ time, wanted }) => wanted - time >= 0 && wanted - time < 0.034));
  assert.deepEqual(beginning.tiles.map(({ wanted }) => wanted), [0, 0.25, 0.5]);
  const path = join(folder, event.file);
  assert.ok(isBlack(pixel(path, 324 + 100, 90)));
  assert.ok(isWhite(pixel(path, 648 + 100, 90)));
});

test('sets two recordings beside each other at the event, in equal seconds', needsFfmpeg, () => {
  const before = flashAt(1, 'vorher.mp4');
  const later = flashAt(2.5, 'nachher.mp4');
  const options = ['--before', '0.5', '--after', '0.5', '--rate', '4'];
  const right = sheets('compare', [before, later], ['--at', '1,2.5', ...options]);
  assert.equal(right.status, 0, right.stdout);
  const path = join(right.folder, 'compare-01.png');
  for (const [row, expected] of [isBlack, isBlack, isWhite, isWhite, isWhite].entries()) {
    for (const x of [100, 424]) {
      assert.ok(expected(pixel(path, x, row * 184 + 90)), `row ${row + 1}, x ${x}`);
    }
  }
  assert.deepEqual(right.list.sheets[0].tiles.map(({ fromEvent }) => fromEvent),
    [-0.5, -0.25, 0, 0.25, 0.5]);

  // a late reaction stays visible as a late one
  const late = sheets('compare', [before, later], ['--at', '1,2', ...options]);
  const shifted = join(late.folder, 'compare-01.png');
  assert.ok(isWhite(pixel(shifted, 100, 3 * 184 + 90)));
  assert.ok(isBlack(pixel(shifted, 424, 3 * 184 + 90)));
});

test('keeps pairs together when one side stands still, and names what it left out',
  needsFfmpeg, () => {
    const slow = clip('slow.mp4', { rate: 2 });
    const { status, stdout, list } = sheets('compare', [slow, flashAt(1, 'vorher.mp4')],
      ['--at', '0.5,1', '--rate', '4']);
    assert.equal(status, 0, stdout);
    assert.match(stdout, /2 distance\(s\) from the event lie outside/);
    const { tiles } = list.sheets[0];
    assert.deepEqual(tiles.slice(0, 3).map(({ before }) => before), [0, 0, 0.5]);
    assert.ok(tiles.every((tile) => tile.after > 0.4));
  });

test('covers in the pixels of the recording and keeps the name out of the list',
  needsFfmpeg, () => {
    const white = clip('Zora Quill.mp4', { filters: 'drawbox=c=white:t=fill',
      more: ['-metadata', 'title=Zora', '-metadata:s:v', 'handler_name=Zora'] });
    const { status, stdout, list, folder } = sheets('overview', [white],
      ['--whose', 'tester', '--cover', '0,0,101,51', '--cover', '200,100,40,40']);
    assert.equal(status, 0, stdout);
    assert.match(stdout, /STOP: a person looks at every sheet/);
    const path = join(folder, 'overview-01.png');
    for (const [x, y] of [[0, 0], [100, 50], [324 + 50, 25], [210, 110]]) {
      assert.ok(isBlack(pixel(path, x, y)), `${x},${y} must be covered`);
    }
    assert.ok(isWhite(pixel(path, 110, 60)));
    assert.equal(list.recordings[0].file, 'withheld');
    for (const name of readdirSync(folder)) {
      assert.doesNotMatch(readFileSync(join(folder, name), 'latin1'), /Zora/, name);
    }
    assert.equal(sheets('overview', [white], ['--whose', 'tester', '--checked']).status, 0);
  });

test('crops before it makes anything smaller', needsFfmpeg, () => {
  const { list } = sheets('overview', [clip('plain.mp4')],
    ['--whose', 'tester', '--crop', '0,40,300,100']);
  assert.equal(list.sheets[0].height, 2 * 104 - 4);
  refuses(sheets('compare', [clip('plain.mp4'), clip('small.mp4', { size: '240x180' })],
    ['--whose', 'tester', '--crop', '0,0,100,100', '--at', '1,1']), /different sizes/);
});

test('keeps the clock of a player in a file that does not start at zero', needsFfmpeg, () => {
  const shifted = clip('shifted.ts', { more: ['-output_ts_offset', '20'] });
  const { status, list, stdout } = sheets('dense', [shifted], ['--at', '2', '--rate', '2']);
  assert.equal(status, 0, stdout);
  assert.deepEqual(list.sheets[0].tiles.map(({ time }) => time), [1, 1.5, 2, 2.5, 3]);
});

test('finds every picture in the middle of a transport stream', needsFfmpeg, () => {
  const stream = clip('stream.ts', { rate: 10, seconds: 6, more: ['-output_ts_offset', '20'],
    filters: 'drawbox=c=black:t=fill:enable=\'between(t,2,4)\'' });
  const { status, list, stdout } = sheets('overview', [stream], ['--from', '3']);
  assert.equal(status, 0, stdout);
  assert.deepEqual(list.sheets[0].tiles.map(({ time }) => time), [3, 4, 5]);
  const black = list.hints.find(({ kind }) => kind === 'black picture');
  assert.ok(black.from === 3 && Math.abs(black.to - 4.1) < 0.05, stdout);
});

test('shows the last picture while a recording hangs at its end', needsFfmpeg, () => {
  const hanging = clip('hanging.mp4', { seconds: 1, rate: 10,
    sound: ['-f', 'lavfi', '-i', 'sine=d=8'] });
  const { status, list, stdout } = sheets('dense', [hanging], ['--at', '5']);
  assert.equal(status, 0, stdout);
  assert.deepEqual(list.sheets[0].tiles.map(({ time, wanted }) => [time, wanted]), [[0.9, 4]]);
  refuses(sheets('dense', [hanging], ['--at', '9']), /behind the end/);
});

test('keeps no sheet when the picture changes its size under the covered area', needsFfmpeg, () => {
  const small = clip('first.ts', { seconds: 1.5 });
  const part = (name, size, seconds, start) => clip(name,
    { size, seconds, more: ['-output_ts_offset', String(start)] });
  // the second one is small again when the next tile is due
  const recordings = [[small, part('large.ts', '640x360', 2, 1.5)],
    [small, part('short.ts', '640x360', 0.3, 1.5), part('last.ts', '320x180', 2, 1.8)]];
  for (const [index, parts] of recordings.entries()) {
    const changing = join(root, `changing ${index}.ts`);
    writeFileSync(changing, Buffer.concat(parts.map((path) => readFileSync(path))));
    const { status, stdout, folder } = sheets('overview', [changing],
      ['--whose', 'tester', '--cover', '200,100,120,80']);
    assert.equal(status, 2, stdout);
    assert.match(stdout, /changes its size inside the recording/);
    assert.deepEqual(readdirSync(folder), []);
  }
});

test('turns a phone recording the way it is shown', needsFfmpeg, () => {
  const turned = join(root, 'turned.mp4');
  const { status: made } = spawnSync(FFMPEG, ['-v', 'error', '-nostdin', '-y',
    '-display_rotation', '90', '-i', clip('plain.mp4'), '-c', 'copy', turned]);
  assert.equal(made, 0);
  const { status, list, stdout } = sheets('overview', [turned]);
  assert.equal(status, 0, stdout);
  assert.deepEqual([list.recordings[0].width, list.recordings[0].height], [180, 320]);
});

// ---- the folder and the verdict -----------------------------------------------------------

test('replaces its own earlier sheets only with --force', needsFfmpeg, () => {
  const folder = outFolder();
  mkdirSync(folder);
  for (const name of ['overview-07.png', 'notes.md', 'dense-1-01.png']) {
    writeFileSync(join(folder, name), 'mine');
  }
  const call = ['overview', clip('plain.mp4'), '--whose', 'own', '--out', folder];
  refuses(start(call), /already holds 1 file/);
  assert.equal(readFileSync(join(folder, 'overview-07.png'), 'utf8'), 'mine');
  assert.equal(start([...call, '--force']).status, 0);
  assert.deepEqual(readdirSync(folder).sort(),
    ['dense-1-01.png', 'notes.md', 'overview-01.png', 'overview.json', 'overview.txt']);
  refuses(start(['overview', clip('plain.mp4'), '--whose', 'own', '--out',
    join(folder, 'notes.md')]), /is a file, not a folder/);
});

test('fails when a planned picture is missing from the sheet',
  { skip: process.platform === 'win32' ? 'NOT RUN: needs a Unix script' : needsFfmpeg.skip },
  () => {
    const broken = join(root, 'broken ffmpeg.mjs');
    writeFileSync(broken, `#!${process.execPath}\n`
      + 'import { spawnSync } from "node:child_process";\n'
      + 'const drop = (one) => one.replace(/\\+eq\\(pts,\\d+\\)/, "");\n'
      + 'const given = process.argv.slice(2).map(drop);\n'
      + `const { status } = spawnSync(${JSON.stringify(FFMPEG)}, given, { stdio: "inherit" });\n`
      + 'process.exit(status);\n');
    chmodSync(broken, 0o755);
    const { status, stdout } = sheets('overview', [clip('plain.mp4')], ['--no-hints'],
      { env: { FFMPEG: broken } });
    assert.equal(status, 1, stdout);
    assert.match(stdout, /^FAIL {2}video sheets/);
    assert.match(stdout, /the picture at 0:01\.00 is missing/);
  });

test('keeps the name of a tester out of the list when ffmpeg stops',
  { skip: process.platform === 'win32' ? 'NOT RUN: needs a Unix script' : needsFfmpeg.skip },
  () => {
    const failing = join(root, 'failing ffmpeg.mjs');
    writeFileSync(failing, `#!${process.execPath}\n`
      + 'const given = process.argv.slice(2);\n'
      + 'if (given[0] === "-version") process.exit(0);\n'
      + 'console.error(`Error opening ${given[given.indexOf("-i") + 1]}`);\n'
      + 'process.exit(1);\n');
    chmodSync(failing, 0o755);
    const { status, stdout, folder } = sheets('overview', [clip('Vera Plum.mp4')],
      ['--whose', 'tester', '--checked', '--no-hints'], { env: { FFMPEG: failing } });
    assert.equal(status, 1, stdout);
    assert.match(stdout, /ffmpeg stopped: Error opening the recording/);
    for (const name of readdirSync(folder)) {
      assert.doesNotMatch(readFileSync(join(folder, name), 'utf8'), /Vera/);
    }
  });

test('runs through a symlink', { skip: process.platform === 'win32' }, () => {
  const link = join(root, 'link.mjs');
  symlinkSync(SCRIPT, link);
  refuses(start([], { script: link }), /start with overview/);
});
