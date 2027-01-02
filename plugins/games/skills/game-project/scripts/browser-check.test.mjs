// Proves the check on the starter: clean it passes, and every planted fault is found by name.
// The tests that need Chrome or Edge are skipped, visibly, where neither is installed.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { differences, impureLines, movedDifferences } from './browser-check.mjs';

const SCRIPT = fileURLToPath(new URL('browser-check.mjs', import.meta.url));
const STARTER = fileURLToPath(new URL('../starter/browser', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'mein spiel \u00fc-'));
after(() => rmSync(home, { recursive: true, force: true, maxRetries: 5 }));

function game(name, file, from, to) {
  const folder = join(home, name);
  cpSync(STARTER, folder, { recursive: true });
  if (file) {
    const path = join(folder, file);
    const text = readFileSync(path, 'utf8');
    assert.ok(text.includes(from), `${name}: ${file} no longer contains ${from}`);
    writeFileSync(path, text.replace(from, () => to));
  }
  return folder;
}

function check(folder, options = [], script = SCRIPT) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, folder, ...options],
    { encoding: 'utf8' });
  const file = join(folder, '.check', 'check-result.json');
  assert.ok(existsSync(file), stdout + stderr);
  return { status, stdout, ...JSON.parse(readFileSync(file, 'utf8')) };
}

test('compares states by path and leaves out what the plan ignores', () => {
  const a = { tick: 1, player: { x: 2 }, list: [1, 2] };
  assert.deepEqual(differences(a, structuredClone(a)), []);
  assert.deepEqual(differences(a, { tick: 9, player: { x: 3 }, list: [1] }, ['tick']),
    ['player.x: 2 became 3', 'list.1: 2 became undefined']);
});

test('a moved state may gain values and names, but lose or change none', () => {
  const old = { tick: 1, hero: { x: 2, y: 0.1 + 0.2 }, lights: [{ x: 1 }], debug: 7 };
  const now = { tick: 1, player: { x: 2, y: 0.3, hp: 3 }, lights: [{ x: 1 }], rooms: 4 };
  const paths = { hero: 'player', debug: null };
  assert.deepEqual(movedDifferences(old, now, paths), []);
  assert.deepEqual(movedDifferences(old, now, { debug: null }),
    ['hero.x: 2 became undefined', 'hero.y: 0.30000000000000004 became undefined']);
  assert.deepEqual(movedDifferences(old, { ...now, lights: [{ x: 1 }, { x: 5 }] }, paths),
    ['lights.length: 1 became 2']);
  assert.deepEqual(movedDifferences(old, { ...now, tick: 2 }, paths), ['tick: 1 became 2']);
});

test('finds chance, clock and page in rules, not in comments', () => {
  const source = '// Math.random\n/* Date.now\n */\nconst a = Math.random();\n'
    + 'window.x = new Date();';
  assert.deepEqual(impureLines(source).map(({ line }) => line), [4, 5, 5]);
  assert.deepEqual(impureLines("const url = 'https://a.b'; const update = state.date;"), []);
});

test('without a plan nothing counts as passed', () => {
  const folder = game('no plan');
  rmSync(join(folder, 'check.plan.mjs'));
  const result = check(folder);
  assert.equal(result.status, 2);
  assert.equal(result.verdict, 'NOT RUN');
});

test('a plan that does not load is not a finding about the game', () => {
  for (const text of ['export default {', 'export const plan = {};']) {
    const folder = game('broken plan');
    writeFileSync(join(folder, 'check.plan.mjs'), text);
    const result = check(folder);
    assert.deepEqual([result.status, result.verdict], [2, 'NOT RUN']);
  }
});

const clean = check(game('clean'));
const skip = clean.notRun.some((reason) => reason.startsWith('no Chrome'))
  && 'no Chrome or Edge on this computer';

test('the starter passes, also through a symlink', { skip }, () => {
  assert.equal(clean.stdout.split('\n')[0], `PASS  clean  ${clean.total}/${clean.total}`);
  assert.equal(clean.status, 0);
  assert.ok(clean.total >= 20);
  assert.match(clean.build, /^[0-9a-f]{10}$/);
  const link = join(home, 'link.mjs');
  try {
    symlinkSync(SCRIPT, link);
  } catch {
    return; // Windows without the right to create links
  }
  const part = check(join(home, 'clean'), ['--only', 'control right'], link);
  assert.deepEqual([part.passed, part.verdict, part.status], [1, 'NOT RUN', 2]);
});

// The clean starter plays the prototype here: its recorded win is played again in a copy.
function movedGame(name, file, from, to, recording = (run) => run) {
  const folder = game(name, file, from, to);
  const run = JSON.parse(readFileSync(join(home, 'clean', '.check', 'win-replay.json'), 'utf8'));
  writeFileSync(join(folder, 'run.json'), JSON.stringify(recording(run)));
  const plan = join(folder, 'check.plan.mjs');
  writeFileSync(plan, readFileSync(plan, 'utf8').replace("rules: 'sim'",
    "sameAs: { file: 'run.json' }, rules: 'sim'"));
  return check(folder, ['--only', 'same run']);
}

test('a moved game plays the recorded run, and one changed value is named', { skip }, () => {
  // The test above ran a part of the checks there, and every run clears the folder first.
  check(join(home, 'clean'), ['--only', 'win']);
  const same = movedGame('moved');
  assert.deepEqual([same.passed, same.total], [1, 1], same.stdout);
  const slower = movedGame('moved slower', 'sim/values.js', 'speedPerLight: 3', 'speedPerLight: 4');
  assert.equal(slower.verdict, 'FAIL', slower.stdout);
  assert.match(slower.stdout, /differs from the recorded run after \d+\.\d s: .*shadow\.x/);
  const chance = movedGame('moved chance', 'sim/random.js', '0x6d2b79f5', '0x6d2b79f7');
  assert.match(chance.stdout, /after 0\.0 s: .*lights\.0\.x/);
  const bare = movedGame('moved bare', '', '', '', ({ marks: _, ...run }) => run);
  assert.equal(bare.total, 0);
  assert.ok(bare.notRun.some((reason) => reason.includes('record it again')), bare.stdout);
});

test('a project without unit tests is incomplete', { skip }, () => {
  const folder = game('no tests', 'check.plan.mjs', "{ file: 'test/saves/v1.json', "
    + 'expect: { wins: 1, bestSeconds: 12.5 } }', '');
  rmSync(join(folder, 'test'), { recursive: true });
  const result = check(folder);
  assert.equal(result.verdict, 'NOT RUN', result.stdout);
  assert.ok(result.notRun.some((reason) => reason.startsWith('unit tests')), result.stdout);
});

test('the plan can name another test runner', { skip }, () => {
  for (const [code, verdict] of [[0, 'NOT RUN'], [1, 'FAIL']]) { // --only never passes
    const folder = game(`runner ${code}`, 'check.plan.mjs', "rules: 'sim'",
      `unitTests: ['-e', 'process.exit(${code})'], rules: 'sim'`);
    assert.equal(check(folder, ['--only', 'unit tests']).verdict, verdict);
  }
});

test('frame rates also work with a value that is not a number', { skip }, () => {
  const folder = game('words');
  const file = join(folder, 'check.plan.mjs');
  const text = readFileSync(file, 'utf8');
  writeFileSync(file, text.replace(/controls: \[[^]*?\n {2}],/,
    "controls: [{ name: 'left', hold: ['left'], watch: 'phase' }],"));
  const result = check(folder, ['--only', 'control left,frame rates']);
  assert.equal(result.passed, 2, result.stdout);
});

// name of the fault, check that must find it, file, text, replacement, part of the message
const FAULTS = [
  ['failing unit test', 'unit tests', 'test/rules.test.js', 'newer.save.write(), false',
    'newer.save.write(), true', 'saves: an old one'],
  ['chance in the rules', 'pure rules', 'sim/random.js', 'state.random + 0x6d2b79f5',
    'state.random + Math.random() * 1e9', 'chance without a seed'],
  ['chance unseen by the scan', 'win', 'main.js', 'step(state, actions);',
    'step(state, actions); state.player.x += Math.random() / 9;', 'same seed, same keys'],
  ['wrong letter case', 'first visit', 'index.html', './main.js', './Main.js', 'Main.js'],
  ['absolute path', 'first visit', 'index.html', './main.js', '/main.js', 'absolute path'],
  ['outside server', 'first visit', 'main.js', 'start();\nframe(0);',
    'start();\nframe(0);\nfetch("https://example.com/x.js").catch(() => {});', 'another server'],
  ['too large', 'first visit', 'check.plan.mjs', "rules: 'sim'",
    "firstDownloadMB: 0.001, rules: 'sim'", 'first download'],
  ['dead loop', 'first visit', 'main.js', 'last = now;\n    requestAnimationFrame(next);',
    'last = now;', 'changes no pixel'],
  ['hook left open', 'first visit', 'main.js', 'start();\nframe(0);',
    'start();\nframe(0);\nwindow.__game = { state: () => state };', 'without ?test'],
  ['nothing drawn', 'phone size', 'view/draw.js', '    pen.fillStyle = COLOR.ground;',
    '    return;', 'single color'],
  ['too wide', 'phone size', 'index.html', 'canvas { width: min(100%,',
    'canvas { width: max(900px,', 'px lie outside a phone'],
  ['needs WebGPU', 'without WebGPU', 'main.js', 'start();\nframe(0);',
    'navigator.gpu.requestAdapter();\nstart();\nframe(0);', 'requestAdapter'],
  ['dead key', 'control right', 'platform/input.js', "'ArrowRight', 'KeyD'", "'KeyD'", 'player.x'],
  ['key stays down', 'focus loss', 'platform/input.js', "page.addEventListener('blur', clear);",
    '', 'stays down'],
  ['unreachable win', 'win', 'sim/rules.js', 'state.lights.length === 0',
    'state.lights.length < 0', 'seed 1'],
  ['unreachable loss', 'loss', 'sim/rules.js', "state.phase = 'lost'", 'state.tick += 0',
    'no end after 60 s'],
  ['restart keeps a value', 'restart after a win', 'main.js',
    'state = newRun(fixedSeed ?? crypto.getRandomValues(new Uint32Array(1))[0]);',
    'const kept = state?.collected ?? 0;\n  state = newRun(fixedSeed ?? 1);\n'
      + '  state.collected = kept;', 'collected: 0 became 6'],
  ['faster on a fast screen', 'frame rates', 'main.js', 'while (lag > STEP - 1e-9) {',
    'lag = STEP;\n  while (lag > STEP - 1e-9) {', 'at 30 Hz'],
  ['hidden tab catches up', 'frame rates', 'main.js', 'LONGEST_FRAME = 0.25',
    'LONGEST_FRAME = 3600', 'steps run at once'],
  ['save never written', 'save', 'main.js', '  save.write();\n', '', 'lost after closing'],
  ['old save misread', 'old save', 'platform/save.js', 'bestSeconds: best }', 'bestSeconds: 0 }',
    'bestSeconds should be 12.5'],
  ['broken save stops the game', 'broken save', 'main.js', 'start();\nframe(0);',
    'start();\nframe(0);\nJSON.parse(localStorage.getItem("my-game.save"));', 'JSON'],
  ['newer save overwritten', 'newer version', 'platform/save.js', 'if (newer) return false;', '',
    'overwrites'],
  ['storage needed', 'blocked storage', 'main.js', 'openSave(() => window.localStorage)',
    'openSave(((s) => () => s)(window.localStorage))', 'blocked'],
  ['broken number', 'control right', 'sim/rules.js', "state.phase = 'play';",
    "{ state.phase = 'play'; state.shadow.x = 0 / 0; }", 'state.shadow.x became NaN'],
  ['error with its place', 'control right', 'sim/rules.js', 'state.tick += 1;',
    'state.tick += 1; missing();', 'missing is not defined'],
  ['endless loop', 'control right', 'sim/rules.js', 'state.tick += 1;', 'for (;;);',
    'endless loop'],
];

for (const [fault, only, file, from, to, message] of FAULTS) {
  test(`finds: ${fault}`, { skip }, () => {
    const result = check(game(fault, file, from, to), ['--only', only]);
    assert.equal(result.verdict, 'FAIL', result.stdout);
    assert.equal(result.status, 1);
    assert.ok(result.failures.some((f) => f.message.includes(message)), result.stdout);
  });
}
