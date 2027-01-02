// Start: node --test "<this folder>/first-project.test.mjs"
// Godot is simulated here. The logs are written by hand in the form the engines print.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { decodeLog, judgeLog } from './engine-log.mjs';
import { checkBuilt, proveGodot } from './first-project.mjs';
import { temporaryFolder } from './test-tools.mjs';

const SCRIPT = fileURLToPath(new URL('./first-project.mjs', import.meta.url));
const root = temporaryFolder();
const HEADER = 'Godot Engine v4.8.stable.official.abc - https://godotengine.org\n';
const BROKEN_SCRIPT = 'SCRIPT ERROR: Parse Error: Expected expression after "=".\n'
  + '          at: GDScript::reload (res://main.gd:7)\n'
  + 'ERROR: Failed to load script "res://main.gd" with error "Parse error".\n'
  + '   at: load (modules/gdscript/gdscript.cpp:3022)\n';

/** A Godot that works; `changes` breaks one step. Code 0 everywhere, as the real one often does. */
function simulated({ version = '4.8.stable.official.abc', picture = true, importing = {},
  playing = {} } = {}) {
  return (program, args) => {
    const good = { code: 0, late: false };
    if (args[0] === '--version') return { ...good, text: version };
    if (!args.includes('--import')) {
      return { ...good, text: `${HEADER}FIRST PROJECT READY 4.8-stable`, ...playing };
    }
    const cache = path.join(args[args.indexOf('--path') + 1], '.godot', 'imported');
    mkdirSync(cache, { recursive: true });
    if (picture) writeFileSync(path.join(cache, 'icon.svg-1a2b.ctex'), 'x');
    return { ...good, text: HEADER, ...importing };
  };
}
let number = 0;
const prove = (changes) => {
  number += 1;
  return proveGodot(path.join(root, `game ${number}`), 'godot', simulated(changes));
};
const fails = (changes, pattern) => {
  const { verdict, details } = prove(changes);
  assert.equal(verdict, 'FAIL');
  assert.match(details.join('\n'), pattern);
};

test('a working Godot passes, and the project is really there', () => {
  const folder = path.join(root, 'good "one"'.replaceAll('"', "'"));
  const result = proveGodot(folder, 'godot', simulated());
  assert.deepEqual([result.verdict, result.passed, result.total], ['PASS', 3, 3]);
  assert.match(readFileSync(path.join(folder, 'project.godot'), 'utf8'),
    /config\/features=PackedStringArray\("4\.8", /);
  assert.match(readFileSync(result.log, 'utf8'), /FIRST PROJECT READY/);
});

test('an error with exit code 0 fails and names the line', () => {
  fails({ playing: { text: `${HEADER}${BROKEN_SCRIPT}` } },
    /game: res:\/\/main\.gd:7 SCRIPT ERROR/);
  fails({ importing: { text: 'ERROR: Cannot open file' } }, /import: ERROR: Cannot open/);
});

test('silence is no proof', () => {
  fails({ playing: { text: HEADER } }, /game never started/);
  fails({ picture: false }, /no imported picture/);
});

test('a bad exit code and a hanging game fail', () => {
  fails({ playing: { code: 3221225477 } }, /game: ended with code 3221225477/);
  fails({ importing: { code: null, late: true } }, /import: hung and was stopped/);
});

test('without a usable Godot nothing is written and the result is not run', () => {
  const folder = path.join(root, 'nothing');
  assert.equal(proveGodot(folder, null).verdict, 'NOT RUN');
  for (const version of ['', '3.6.stable', '5.0.stable']) {
    assert.equal(proveGodot(folder, 'godot', simulated({ version })).verdict, 'NOT RUN', version);
  }
  assert.equal(existsSync(folder), false);
});

test('an existing project is never replaced', () => {
  const folder = path.join(root, 'mine');
  mkdirSync(folder);
  writeFileSync(path.join(folder, 'main.gd'), 'mine');
  const { verdict, details } = proveGodot(folder, 'godot', simulated());
  assert.equal(verdict, 'NOT RUN');
  assert.match(details[0], /already there: main\.gd/);
  assert.equal(readFileSync(path.join(folder, 'main.gd'), 'utf8'), 'mine');
  assert.equal(existsSync(path.join(folder, 'project.godot')), false);
});

test('starts a real program and judges what it printed', (t) => {
  if (process.platform === 'win32') return t.skip('the stand-in is a script with a first line');
  const program = path.join(root, 'stand-in godot');
  const write = (ending) => writeFileSync(program, `#!/bin/sh
case "$*" in
  --version) echo 4.8.stable ;;
  *--import*) mkdir -p "$3/.godot/imported"; : > "$3/.godot/imported/icon.svg-1.ctex" ;;
  *) echo "${ending}" >&2 ;;
esac
`, { mode: 0o755 });
  const ask = (folder) => spawnSync(process.execPath,
    [SCRIPT, 'godot', path.join(root, folder), '--godot', program], { encoding: 'utf8' });
  write('FIRST PROJECT READY 4.8');
  const good = ask('real good');
  assert.equal(good.status, 0, good.stdout + good.stderr);
  write('SCRIPT ERROR: x');
  const bad = ask('real bad');
  assert.equal(bad.status, 1);
  return assert.match(bad.stdout, /^FAIL {2}first Godot project {2}2\/3\ngame: SCRIPT ERROR: x/);
});

const ENDINGS = {
  godot: 'GAME READY',
  unity: '[Project] Loading completed in 21.4 seconds',
  unreal: 'LogLoad: (Engine Initialization) Total time: 41.52 seconds',
};
const PROOF = { problem: null, text: 'written' };
const DONE = 'Exiting batchmode successfully now!';
const PLANTED = {
  godot: ['USER ERROR: no save file', 'SHADER ERROR: Unknown identifier', 'ERROR: x',
    'handle_crash: Program crashed with signal 11'],
  unity: ['Assets\\Player.cs(10,5): error CS0103: The name does not exist',
    'Scripts have compiler errors.', 'NullReferenceException: Object reference not set',
    'Aborting batchmode due to failure:', 'No valid Unity Editor license found.', 'Crash!!!',
    'It looks like another Unity instance is running with this project open.', 'Fatal Error! x',
    'Error building Player: 3 errors', 'Build Finished, Result: Failure.',
    'Build Finished, Result: Cancelled.', 'Application will terminate with return code 1'],
  unreal: ['[2027.01.01][ 0]LogBlueprint: Error: pin is gone', 'Fatal error: [File:x]',
    'Assertion failed: Index >= 0', 'Failure - 2 error(s), 0 warning(s)',
    'AutomationTool exiting with ExitCode=25 (Error_UnknownCookFailure)', 'ERROR: cook broke',
    'Unhandled Exception: EXCEPTION_ACCESS_VIOLATION', '=== Critical error: ===',
    'D:\\g\\Hero.cpp(12): error C2065: undeclared',
    'Hero.obj : error LNK2019: unresolved', 'Result: Failed (OtherCompilationError)',
    'BUILD FAILED'],
};
for (const [engine, ending] of Object.entries(ENDINGS)) {
  const options = engine === 'godot' ? { ready: 'GAME READY' } : { proof: PROOF };
  test(`${engine}: every planted error fails, a clean log passes, a cut one is not run`, () => {
    assert.equal(judgeLog(engine, `start\n${ending}`, options).verdict, 'PASS');
    assert.equal(judgeLog(engine, 'start', options).verdict, 'NOT RUN');
    for (const line of PLANTED[engine]) {
      const { verdict, errors } = judgeLog(engine, `${line}\r\n${line}\r\n${ending}`, options);
      assert.deepEqual([verdict, errors.length], ['FAIL', 1], line);
      const known = judgeLog(engine, `${line}\n${ending}`, { ...options, allow: [line] });
      assert.equal(known.verdict, 'PASS', line);
    }
  });
}

test('a failed Unity build fails although Unity says it ended successfully', () => {
  const log = ['Error building Player: BuildFailedException', 'Build Finished, Result: Failure.',
    'Exiting batchmode successfully now!'].join('\n');
  assert.equal(judgeLog('unity', log).verdict, 'FAIL');
  const good = log.split('\n').slice(2).concat('Build Finished, Result: Success.').join('\n');
  assert.equal(judgeLog('unity', good, { proof: PROOF }).verdict, 'PASS');
});

test('the words of a log alone are never a pass, whatever they say', () => {
  const failed = `Player build did not succeed: 3 problems\n${DONE}`;
  const { verdict, reason, doubts } = judgeLog('unity', failed);
  assert.deepEqual([verdict, doubts.length], ['NOT RUN', 1]);
  assert.match(reason, /--built/);
  assert.equal(judgeLog('unity', failed, { proof: { problem: 'not written' } }).verdict, 'FAIL');
});

test('a harmless line with a bad word is shown and does not stop a proven run', () => {
  const line = 'Reload error handlers registered';
  const { verdict, doubts } = judgeLog('unity', `${line}\n${DONE}`, { proof: PROOF });
  assert.deepEqual([verdict, doubts], ['PASS', [line]]);
  const { verdict: whole, details } = prove({ importing: { text: line } });
  assert.deepEqual([whole, details], ['PASS', [`note: import: ${line}`]]);
});

test('the built file must be there, filled and from this run', () => {
  const file = path.join(root, 'globalgamemanagers');
  const [start, end] = [new Date('2027-01-02T10:00'), new Date('2027-01-02T10:20')];
  const built = (time, text = 'x') => {
    writeFileSync(file, text);
    utimesSync(file, time, time);
    return checkBuilt(file, '2027-01-02 10:00', end);
  };
  assert.match(checkBuilt(file, start, end).problem, /did not write/);
  assert.equal(built(end).problem, null);
  assert.match(built(end, '').problem, /is empty/);
  assert.match(built(new Date('2027-01-02T09:00')).problem, /before this run/);
  assert.match(checkBuilt(file, '2027-01-02 11:00', end).problem, /log is older/);
  assert.throws(() => checkBuilt(file, 'yesterday', end), /needs a time/);
});

test('words that only sound like errors do not fail', () => {
  const rows = ['LogInit: Display: Success - 0 error(s), 0 warning(s)',
    'LogX: Warning: Error code'];
  assert.equal(judgeLog('unreal', rows.join('\n'), { proof: PROOF }).verdict, 'PASS');
  const unity = 'Assets/A.cs(1,2): warning CS0168: unused\nExiting batchmode successfully now!';
  const { verdict, doubts } = judgeLog('unity', unity, { proof: PROOF });
  assert.deepEqual([verdict, doubts], ['PASS', []]);
});

test('reads UTF-16 from PowerShell and colored lines', () => {
  const utf16 = Buffer.from('\uFEFFERROR: x', 'utf16le');
  assert.equal(judgeLog('godot', decodeLog(utf16)).verdict, 'FAIL');
  assert.equal(judgeLog('godot', decodeLog(Buffer.from('\u001B[1;31mERROR:\u001B[0m x'))).verdict,
    'FAIL');
});

test('the command reads a log, says how old it is and refuses wrong calls', () => {
  const file = path.join(root, 'Editor.log');
  writeFileSync(file, ENDINGS.unity);
  const ask = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  const data = path.join(root, 'game data');
  writeFileSync(data, 'x');
  const proof = ['--built', data, '--started', new Date(Date.now() - 60_000).toISOString()];
  assert.equal(ask('read', 'unity', file).status, 2, 'the log alone');
  assert.equal(ask('read', 'unity', file, '--code', '0').status, 2, 'code 0 proves nothing');
  assert.equal(ask('read', 'unity', file, ...proof, '--code', '1').status, 1);
  assert.match(ask('read', 'unity', file, '--built', data).stderr, /belong together/);
  const fresh = ask('read', 'unity', file, ...proof);
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.match(fresh.stdout, /^PASS {2}unity log {2}1\/1\nwritten by this run: .*\nlog: /);
  utimesSync(file, new Date('2026-01-02'), new Date('2026-01-02'));
  assert.match(ask('read', 'unity', file).stdout, /this log is from 2026-01-02/);
  assert.equal(ask('read', 'unity', path.join(root, 'none.log')).status, 2);
  assert.equal(ask('read', 'blender', file).status, 2);
  assert.equal(ask().status, 2);
});
