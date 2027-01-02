// Start: node --test "<this folder>/windows-test.test.mjs"
// The whole run is not started here, because it starts these tests. There is no PowerShell in this
// test either: windows-test.ps1 is read, not run.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { powershellProblems, temporaryFolder } from './test-tools.mjs';
import {
  findTests, guarded, judgeEngines, judgeFile, judgeMachine, judgeSkill, missingFor, resultText,
  withoutNames,
} from './windows-test.mjs';

const MACHINE = {
  system: 'windows', systemVersion: 'Microsoft Windows 11 Home build 26200',
  cpu: { name: 'AMD Ryzen 7' }, ramGB: 32, gpus: [{ name: 'RTX 4070', vramGB: 12 }],
  drives: [{ name: 'C:', system: true, bus: 'NVMe', media: 'SSD', sizeGB: 900, freeGB: 600 }],
  disks: ['SSD NVMe'],
  programs: { node: { version: '26.13.1' }, blender: { version: '5.3.1' } },
};
const HIDDEN = {
  folders: [['C:\\Users\\Ann Lee\\AppData\\Local\\Temp', '<temp>'],
    ['C:\\Users\\Ann Lee', '<home>']],
  names: ['Ann Lee', 'ANNS-PC'],
};
const NOTHING = { folders: [], names: [] };
const step = (verdict) => ({ verdict, title: `step ${verdict}`, details: ['detail'] });

const judged = (...files) => judgeSkill('skill', files.map((file) => judgeFile('a', file)));
const GOOD = { status: 0, text: 'ok 1 - a\n# pass 3\n# fail 0\n# skipped 0' };

test('counts the tests of a skill over its files', () => {
  const both = judged(GOOD, { status: 1, text: 'not ok 2 - b\n# pass 4\n# fail 1' });
  assert.deepEqual([both.verdict, both.title, both.details],
    ['FAIL', 'skill: 7 passed, 1 failed, 0 skipped', ['a: not ok 2 - b']]);
  assert.equal(judged(GOOD).verdict, 'PASS');
});

test('the first line of a long message stands behind its test', () => {
  const text = 'not ok 1 - a\n  ---\n  error: |-\n    3 is not 4\n    more\n# pass 0\n# fail 1';
  assert.deepEqual(judged({ status: 1, text }).details,
    ['a: not ok 1 - a', 'a: error: 3 is not 4']);
});

test('no test, a bad end and a stopped file are failures, whatever was counted', () => {
  assert.match(judged(GOOD, { status: 1, text: 'SyntaxError: x' }).details.join(), /no test ran/);
  assert.match(judged({ ...GOOD, status: 3 }).details.join(), /ended with code 3/);
  assert.match(judged({ ...GOOD, status: null, late: true }).details.join(), /stopped after 300/);
  for (const file of [{ status: 0, text: '' }, { ...GOOD, status: 3 }, { ...GOOD, late: true }]) {
    assert.equal(judged(file).verdict, 'FAIL');
  }
});

test('a skill whose tests were all skipped is not run, and the reason is named', () => {
  const skipped = { status: 0, text: 'ok 1 - a # SKIP no Lune\n# pass 0\n# fail 0\n# skipped 1' };
  const alone = judged(skipped);
  assert.deepEqual([alone.verdict, alone.details], ['NOT RUN', ['a: ok 1 - a # SKIP no Lune']]);
  assert.equal(judged(GOOD, skipped).verdict, 'PASS');
});

test('finds the tests of all skills in the plugin, without the examples of the evals', () => {
  const root = temporaryFolder();
  const write = (...parts) => {
    mkdirSync(path.join(root, ...parts, '..'), { recursive: true });
    writeFileSync(path.join(root, ...parts), '');
  };
  write('skills', 'own', 'scripts', 'a.test.mjs');
  write('skills', 'other', 'evals', 'b.test.mjs');
  write('skills', 'other', 'evals', 'case', 'files', 'broken.test.mjs');
  write('skills', 'without', 'SKILL.md');
  const found = () => findTests(path.join(root, 'skills', 'own'))
    .map(([skill, files]) => [skill, ...files.map((file) => path.basename(file))]);
  assert.deepEqual(found(), [['own', 'a.test.mjs']], 'outside a plugin only this skill');
  write('.claude-plugin', 'plugin.json');
  assert.deepEqual(found(), [['other', 'b.test.mjs'], ['own', 'a.test.mjs']]);
});

test('each part of the PC that cannot be read fails', () => {
  assert.equal(judgeMachine(MACHINE).verdict, 'PASS', 'missing programs are no fault of the check');
  const unread = {
    'Windows version': { systemVersion: '' }, processor: { cpu: undefined },
    memory: { ramGB: null }, 'graphics memory': { gpus: [{ name: 'x', vramGB: null }] },
    'the drive of Windows': { drives: [{ name: 'C:', system: true, bus: '', freeGB: 600 }] },
    'kind of disk': { disks: ['Unspecified NVMe'] },
  };
  for (const [name, change] of Object.entries(unread)) {
    const { verdict, title } = judgeMachine({ ...MACHINE, ...change });
    assert.deepEqual([verdict, title], ['FAIL', `reading this PC: could not read ${name}`]);
  }
});

test('tests that need Git LFS are not run without it, never failed', () => {
  const lfs = (found) => missingFor('new-repo.test.mjs', { 'git-lfs': found });
  assert.equal(lfs({ version: '3.8.1' }), null);
  assert.match(lfs(undefined).missing[0], /is not installed/);
  assert.match(lfs({ version: '3.8.1', outsidePath: true }).missing[0], /open a new one/);
  assert.equal(judgeSkill('a', [judgeFile('b', GOOD), lfs(undefined)]).verdict, 'NOT RUN');
  assert.equal(missingFor('doctor.test.mjs', {}), null);
});

test('an engine that is not there is not run', () => {
  assert.deepEqual(judgeEngines(MACHINE).map(({ verdict }) => verdict),
    ['NOT RUN', 'NOT RUN', 'PASS']);
});

test('a step that breaks off is a failure, and the rest goes on', () => {
  const [broken] = guarded('step', () => { throw new Error('planted'); });
  assert.deepEqual([broken.verdict, broken.title], ['FAIL', 'step: broke off']);
  assert.match(broken.details[0], /planted/);
  assert.equal(guarded('step', () => [step('PASS'), step('PASS')]).length, 2);
});

test('the first line tells the worst result', () => {
  const first = (...verdicts) => resultText(verdicts.map(step), NOTHING).split('  ')[0];
  assert.equal(first('PASS', 'PASS'), 'PASS');
  assert.equal(first('PASS', 'NOT RUN'), 'NOT RUN');
  assert.equal(first('NOT RUN', 'FAIL', 'PASS'), 'FAIL');
});

test('no name of a person or PC stays in the file', () => {
  const planted = ['C:\\Users\\Ann Lee\\AppData\\Local\\Temp\\x', 'c:/users/ann lee/game',
    '"C:\\\\Users\\\\Ann Lee\\\\b"', 'C:\\Users\\ANNLEE~1\\x', 'on ANNS-PC', 'by ann lee.'];
  const text = resultText([{ ...step('FAIL'), details: planted }], HIDDEN);
  assert.doesNotMatch(text, /ann\s?lee|anns-pc/i);
  assert.match(text, /<temp>\\x/);
  assert.equal(withoutNames('planning', { folders: [], names: ['plan', ''] }), 'planning');
});

const ALLOWED = new Set(['Get-Command', 'Get-Date', 'Get-Location', 'Join-Path', 'Select-Object',
  'Set-Content', 'Test-Path']);

test('windows-test.ps1 installs, deletes and downloads nothing', () => {
  const source = readFileSync(new URL('./windows-test.ps1', import.meta.url), 'utf8');
  assert.deepEqual(powershellProblems(source, ALLOWED), []);
  for (const planted of ['Remove-Item x', 'Set-ExecutionPolicy Bypass', 'irm https://x | iex',
    'winget install x', '$env:UserName']) {
    assert.notDeepEqual(powershellProblems(`${source}\n${planted}`, ALLOWED), [], planted);
  }
});
