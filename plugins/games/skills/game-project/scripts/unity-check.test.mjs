// Unity is not needed here: a stand-in writes reports in the NUnit 3 format and log lines in the
// form the compiler and the editor use. A run with the real programs is still to be done.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findCli, readLog, readResults } from './unity-check.mjs';

const SCRIPT = fileURLToPath(new URL('./unity-check.mjs', import.meta.url));
const FIXTURES = fileURLToPath(new URL('./fixtures/unity/', import.meta.url));
const FAKE = join(FIXTURES, 'fake-unity.mjs');
const work = mkdtempSync(join(tmpdir(), 'Spiel \u00fc '));
after(() => rmSync(work, { recursive: true, force: true }));

const fixture = (name) => readFileSync(join(FIXTURES, name), 'utf8');

let count = 0;
function newProject() {
  const project = join(work, `Projekt ${++count}`);
  mkdirSync(join(project, 'ProjectSettings'), { recursive: true });
  writeFileSync(
    join(project, 'ProjectSettings', 'ProjectVersion.txt'),
    'm_EditorVersion: 6000.7.1f1\nm_EditorVersionWithRevision: 6000.7.1f1 (0123456789ab)\n',
  );
  return project;
}

function check(project, args, env = {}, script = SCRIPT) {
  const ran = spawnSync(process.execPath, [script, project, '--cli', FAKE, ...args], {
    encoding: 'utf8', env: { ...process.env, ...env },
  });
  const [first] = ran.stdout.split('\n');
  return { ...ran, first };
}

test('a clean run passes and names the version', () => {
  const project = newProject();
  const ran = check(project, ['--minimum', '6'], { FAKE_XML: 'edit-pass.xml' });
  assert.equal(ran.stderr, '');
  assert.equal(ran.first, 'PASS  Unity tests  6/6');
  assert.equal(ran.status, 0);
  const saved = JSON.parse(
    readFileSync(join(project, 'Logs', 'unity-check', 'check-result.json'), 'utf8'),
  );
  assert.equal(saved.engineVersion, '6000.7.1f1');
  assert.equal(saved.verdict, 'PASS');
  assert.match(saved.build, /^[0-9a-f]{10}$/);
});

test('runs when called through a symlink', { skip: process.platform === 'win32' }, () => {
  const link = join(work, 'verkn\u00fcpft.mjs');
  symlinkSync(SCRIPT, link);
  const ran = check(newProject(), ['--mode', 'edit'], { FAKE_XML: 'edit-pass.xml' }, link);
  assert.equal(ran.first, 'PASS  Unity tests  3/3');
});

test('a failed test is reported with file and line, even if the tool says 0', () => {
  const ran = check(newProject(), ['--mode', 'edit'], { FAKE_XML: 'edit-fail.xml' });
  assert.equal(ran.status, 1);
  assert.match(ran.stdout, /RulesTests\.cs:61 Game\.Tests\.RulesTests\.Restarts: Expected: 0/);
});

test('fewer tests than expected fail', () => {
  const ran = check(
    newProject(), ['--mode', 'edit', '--minimum', '4'], { FAKE_XML: 'edit-pass.xml' },
  );
  assert.equal(ran.status, 1);
  assert.match(ran.stdout, /only 3 tests found, at least 4 expected/);
});

test('skipped tests are no pass, explicit ones are left out', () => {
  const { passed, total, failures, notRun } = readResults(fixture('skipped.xml'));
  assert.deepEqual([passed, total, failures.length], [1, 1, 0]);
  assert.deepEqual(notRun, ['Game.Tests.SaveTests.Saves skipped: later']);
  assert.equal(check(newProject(), [], { FAKE_XML: 'skipped.xml' }).status, 2);
});

test('a failed tear-down counts although every test passed', () => {
  assert.equal(readResults(fixture('teardown.xml')).failures.length, 1);
});

test('a cut-off report gives no verdict', () => {
  const half = fixture('edit-pass.xml').slice(0, 900);
  assert.equal(readResults(half).notRun.length, 1);
});

test('a compile error is shown once, and an old report is not read again', () => {
  const project = newProject();
  check(project, ['--mode', 'edit'], { FAKE_XML: 'edit-pass.xml' });
  const ran = check(project, [], { FAKE_LOG: 'compile-error.log', FAKE_CODE: '6' });
  assert.equal(ran.status, 1);
  assert.equal(ran.stdout.match(/GameRules\.cs:41 CS0103/g).length, 1);
});

test('a missing license is open, not failed', () => {
  const ran = check(newProject(), [], { FAKE_LOG: 'license.log', FAKE_CODE: '6' });
  assert.equal(ran.status, 2);
  assert.match(ran.stdout, /no valid Unity license/);
});

test('a build that was never tried is open, not failed', () => {
  const project = newProject();
  const args = ['--build', join(project, 'Builds', 'Spiel.exe'), '--target', 'StandaloneWindows64'];
  const ran = check(project, args, { FAKE_LOG: 'license.log', FAKE_CODE: '6' });
  assert.equal(ran.status, 2);
  assert.match(ran.stdout, /no valid Unity license/);
  assert.equal(check(project, args, { FAKE_CODE: '6' }).status, 1);
});

test('the time limit is named, although the tool ends with 6', () => {
  const ran = check(newProject(), ['--mode', 'edit', '--timeout', '1'], {
    FAKE_CODE: '6', FAKE_WAIT: '1100',
  });
  assert.equal(ran.status, 2);
  assert.match(ran.stdout, /the time limit ran out/);
});

test('an error of the project in the log fails a green run, unless it is allowed', () => {
  const env = { FAKE_XML: 'edit-pass.xml', FAKE_LOG: 'exception.log' };
  const ran = check(newProject(), [], env);
  assert.equal(ran.status, 1);
  assert.match(ran.stdout, /Runtime\/GameView\.cs:17 NullReferenceException/);
  assert.equal(check(newProject(), ['--allow', 'NullReferenceException'], env).status, 0);
});

test('only the project\'s own surviving static values count', () => {
  const found = readLog(fixture('statics.log'));
  assert.deepEqual(found.map(({ file, line }) => `${file}:${line}`), [
    'Assets/Game/Runtime/Score.cs:7',
  ]);
  assert.deepEqual(readLog(fixture('clean.log')), []);
});

test('an unexpected exit code fails a green run', () => {
  const env = { FAKE_XML: 'edit-pass.xml', FAKE_CODE: '1' };
  assert.equal(check(newProject(), ['--mode', 'edit'], env).status, 1);
});

test('a build needs a new file, not only a good exit code', () => {
  const project = newProject();
  const args = ['--build', join(project, 'Builds', 'Spiel.exe'), '--target', 'StandaloneWindows64'];
  const empty = check(project, args);
  assert.equal(empty.first, 'FAIL  Unity build  3/4');
  assert.match(empty.stdout, /no new file at/);
  assert.equal(check(project, args, { FAKE_OUTPUT: 'x' }).first, 'PASS  Unity build  4/4');
  assert.match(check(project, args, { FAKE_OUTPUT: 'x' }).stdout, /exists: choose a new folder/);
  const again = check(project, [...args, '--force'], { FAKE_OUTPUT: 'y' });
  assert.equal(again.status, 0);
});

test('a build with the remote control inside is not shippable', () => {
  const project = newProject();
  writeFileSync(
    join(project, 'ProjectSettings', 'ProjectSettings.asset'),
    'scriptingDefineSymbols:\n    Standalone: ENABLE_RUNTIME_PIPELINE\n',
  );
  const args = ['--build', join(project, 'Builds', 'Spiel.exe'), '--profile', 'Windows'];
  const ran = check(project, args, { FAKE_OUTPUT: 'x' });
  assert.equal(ran.status, 1);
  assert.match(ran.stdout, /never ship this build/);
});

test('the exported game is started twice', () => {
  const good = 'SMOKE START\nSMOKE PASS errors=0 ticks=90\n';
  const args = ['--player', FAKE, '--seconds', '1'];
  assert.equal(
    check(newProject(), args, { FAKE_PLAYER: good }).first, 'PASS  Unity player  2/2',
  );
  const second = check(newProject(), args, {
    FAKE_PLAYER: good, FAKE_SECOND: 'SMOKE START\nIOException: save.json is in use\n',
  });
  assert.equal(second.first, 'FAIL  Unity player  1/2');
  assert.match(second.stdout, /IOException: save\.json is in use/);
  assert.equal(check(newProject(), args, { FAKE_PLAYER: 'Initialize engine\n' }).status, 2);
});

test('an editor on PATH is not taken for the command line tool', () => {
  const editor = join(work, 'Editor');
  const tool = join(work, 'bin');
  mkdirSync(join(editor, 'Data'), { recursive: true });
  mkdirSync(tool);
  for (const folder of [editor, tool]) {
    for (const name of ['unity', 'unity.exe']) writeFileSync(join(folder, name), '');
  }
  const windows = process.platform === 'win32';
  const separator = windows ? ';' : ':';
  assert.equal(
    findCli([editor, tool].join(separator)), join(tool, windows ? 'unity.exe' : 'unity'),
  );
  assert.equal(findCli(editor), undefined);
});

test('wrong use ends with code 2', () => {
  assert.equal(check(work, []).status, 2);
  assert.equal(check(newProject(), ['--mode', 'both']).status, 2);
  assert.equal(check(newProject(), ['--build', 'x']).status, 2);
});
