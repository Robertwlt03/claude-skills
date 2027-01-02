// Checks godot-check.mjs against stored logs. They are written in the format of Godot 4.8's own
// source (core/io/logger.cpp), not recorded: no Godot runs here. Every planted fault must fail.
//
// Start:  node --test godot-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { errorsIn, fileFailures, findGodot, junitTests, ownTests } from './godot-check.mjs';

const SCRIPT = fileURLToPath(new URL('./godot-check.mjs', import.meta.url));
const FIXTURES = fileURLToPath(new URL('./fixtures/godot/', import.meta.url));
const STAND_IN = join(FIXTURES, 'stand-in.mjs');
const fixture = (name) => readFileSync(join(FIXTURES, name), 'utf8');

const root = mkdtempSync(join(tmpdir(), 'godot check \u00e4 '));
after(() => rmSync(root, { recursive: true, force: true }));

const SOUND = {
  'project.godot': 'config_version=5\n\n[application]\n\nrun/main_scene="res://game/main.tscn"\n',
  'game/main.tscn': '[ext_resource type="Script" path="res://game/main.gd" id="1"]\n',
  'game/main.gd': 'extends Node\n',
  'game/main.gd.uid': 'uid://abc\n',
  'tests/run.tscn': '[gd_scene format=3]\n',
};
let made = 0;

function project(changes = {}) {
  made += 1;
  const folder = join(root, `Spiel ${made}`);
  for (const [name, text] of Object.entries({ ...SOUND, ...changes })) {
    if (text === null) continue;
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  }
  return folder;
}

function start(folder, { plan = {}, args = [], script = SCRIPT, env = {} } = {}) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath, [script, folder, '--godot', STAND_IN, ...args],
    { encoding: 'utf8', env: { ...process.env, STAND_IN: JSON.stringify(plan), ...env } },
  );
  const saved = join(folder, 'reports', 'godot-check', 'check-result.json');
  return {
    status, stdout, stderr,
    result: existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) : null,
  };
}

test('a sound project passes and the result is saved', () => {
  const { status, stdout, result } = start(project(), { args: ['--minimum', '3'] });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS {2}Spiel \d+ {2}6\/6\nlog: /);
  assert.equal(result.engineVersion, '4.8.stable.official.0123456789');
  assert.match(result.build, /^[0-9a-f]{10}$/);
  assert.ok(existsSync(result.log));
});

test('faults that Godot reports with exit code 0 fail', () => {
  const faults = [
    [{ tests: 'tests-failed.txt' }, /D moves right/],
    [{ tests: 'tests-not-awaited.txt' }, /1 checks printed, 2 promised/],
    [{ tests: 'tests-script-broken.txt' }, /game\/enemy\.gd:14 Parse Error/],
    [{ tests: 'run-silent.txt' }, /never reached CHECKS DONE/],
    [{ run: 'run-silent.txt' }, /never printed "GAME READY"/],
    [{ run: 'run-pushed-error.txt' }, /game\/main\.gd:62 The game was not saved/],
  ];
  for (const [plan, expected] of faults) {
    const { status, stdout } = start(project(), { plan });
    assert.equal(status, 1, stdout);
    assert.match(stdout, /^FAIL/);
    assert.match(stdout, expected);
  }
});

test('a wrong exit code and a hanging step fail', () => {
  assert.match(start(project(), { plan: { codes: { import: 1 } } }).stdout,
    /import ended with code 1/);
  const before = Date.now();
  const late = start(project(), { plan: { hang: 'run' }, args: ['--limit', '2'] });
  assert.ok(Date.now() - before < 12_000, 'the limit must not wait for a child of the program');
  assert.equal(late.status, 1);
  assert.match(late.stdout, /run hung and was stopped after 2 s/);
});

test('too few tests fail, missing tests and a missing Godot are not a pass', () => {
  const few = start(project(), { args: ['--minimum', '4'] });
  assert.equal(few.status, 1);
  assert.match(few.stdout, /at least/);
  const none = start(project({ 'tests/run.tscn': null }));
  assert.equal(none.status, 2);
  assert.match(none.stdout, /not run: no tests/);
  const lost = start(project(), { args: ['--godot', join(root, 'nowhere.exe')] });
  assert.equal(lost.status, 2);
  assert.match(lost.stdout, /Godot not found/);
});

test('an old report never counts as a new one', () => {
  const folder = project({ 'addons/gut/plugin.cfg': '', 'tests/run.tscn': null });
  const first = start(folder, { plan: { tests: 'import-good.txt', junit: 'gut.xml' } });
  assert.match(first.stdout, /tests\/test_rules\.gd test_speed: \[480] expected/);
  const second = start(folder, { plan: { tests: 'import-good.txt' } });
  assert.equal(second.status, 1);
  assert.equal(second.result.total, 3);
});

test('gdUnit4 passes in spite of its own two debugger errors, and only of those', () => {
  const addon = { 'addons/gdUnit4/plugin.cfg': '', 'tests/run.tscn': null };
  const plan = { tests: 'tests-gdunit4.txt', junit: 'gdunit4.xml' };
  const { status, stdout } = start(project(addon), { plan, args: ['--minimum', '2'] });
  assert.equal(status, 0, stdout);
  assert.equal(start(project(addon), { plan, args: ['--minimum', '3'] }).status, 1);
  assert.equal(start(project(addon), { plan: { ...plan, run: 'tests-gdunit4.txt' } }).status, 1);
  const failed = '<testcase name="test_hit" classname="TestHit" time="0.1">\n<failure '
    + 'message="FAILED: res://tests/test_hit.gd:12" type="FAILURE">\n<![CDATA[\nExpecting 5\n'
    + ']]>\n</failure>\n</testcase>';
  assert.deepEqual(junitTests(failed).failures,
    [{ file: 'tests/test_hit.gd', line: 12, message: 'test_hit: Expecting 5' }]);
});

test('the exported program is started too, and its absence is named', () => {
  const game = join(root, 'game.mjs');
  cpSync(STAND_IN, game);
  cpSync(join(FIXTURES, 'run-good.txt'), join(root, 'run-good.txt'));
  cpSync(join(FIXTURES, 'run-silent.txt'), join(root, 'run-silent.txt'));
  assert.equal(start(project(), { args: ['--game', game] }).status, 0);
  const silent = start(project(), { plan: { run: 'run-silent.txt' }, args: ['--game', game] });
  assert.match(silent.stdout, /exported never printed/);
  const absent = start(project(), { args: ['--game', join(root, 'none.exe')] });
  assert.equal(absent.status, 2);
  assert.match(absent.stdout, /exported program not found/);
});

test('an allowed error line does not fail, wrong options do', () => {
  const plan = { run: 'run-pushed-error.txt' };
  const args = ['--allow', 'The game was not saved'];
  assert.equal(start(project(), { plan, args }).status, 0);
  for (const wrong of [['--minimum', 'abc'], ['--mimimum', '3'], ['--tests', 'all']]) {
    assert.equal(start(project(), { args: wrong }).status, 2);
  }
});

test('it runs through a linked folder', { skip: process.platform === 'win32' }, () => {
  const link = join(root, 'linked');
  symlinkSync(dirname(SCRIPT), link);
  const { stdout } = start(project(), { script: join(link, 'godot-check.mjs') });
  assert.match(stdout, /^PASS/);
});

test('faults that show only after the export are found in the files', () => {
  assert.deepEqual(fileFailures(project()), []);
  const presets = 'include_filter="*.csv"\n';
  const faults = [
    [{ 'game/main.tscn': 'x path="res://game/Main.gd"\n' }, /capitals differ/],
    [{ 'game/old.gd.uid': 'uid://x\n' }, /its script is gone/],
    [{ 'game/main.gd': 'var d := DirAccess.open("res://data")\n' }, /list_directory/],
    [{ 'game/main.gd': 'const A = "res://data/waves.json"\n', 'export_presets.cfg': presets },
      /missing in include_filter/],
  ];
  for (const [changes, expected] of faults) {
    const found = fileFailures(project(changes));
    assert.equal(found.length, 1, String(expected));
    assert.match(found[0].message, expected);
  }
});

test('the starter has none of these faults', () => {
  assert.deepEqual(fileFailures(join(dirname(SCRIPT), '..', 'starter', 'godot')), []);
});

test('comments, tests and covered files are left alone', () => {
  assert.deepEqual(fileFailures(project({
    'game/main.gd': '# DirAccess.open("res://data")\nconst A = "res://data/waves.json"\n',
    'tests/run.gd': 'var d := DirAccess.open("res://data")\n',
    'export_presets.cfg': 'include_filter="*.csv, data/*.json"\n',
  })), []);
});

test('log, test lines and JUnit are read on their own', () => {
  assert.deepEqual(errorsIn('WARNING: only a warning\n   at: x (res://a.gd:1)\n'), []);
  assert.equal(errorsIn('USER SCRIPT ERROR: old\r\n   at: f (res://a.gd:3)\r\n')[0].line, 3);
  assert.deepEqual(ownTests(fixture('tests-good.txt')),
    { passed: 3, total: 3, failures: [], skipped: 0 });
  const { passed, total, skipped } = junitTests(fixture('gut.xml'));
  assert.deepEqual([passed, total, skipped], [1, 2, 1]);
});

test('the console program is preferred', () => {
  const folder = join(root, 'programs');
  mkdirSync(folder);
  for (const name of ['Godot_v4.8-stable_win64.exe', 'Godot_v4.8-stable_win64_console.exe']) {
    writeFileSync(join(folder, name), '');
  }
  const expected = join(folder, 'Godot_v4.8-stable_win64_console.exe');
  assert.equal(findGodot(undefined, { PATH: ['', SCRIPT, folder].join(delimiter) }), expected);
  assert.equal(findGodot(join(folder, 'Godot_v4.8-stable_win64.exe'), {}), expected);
});
