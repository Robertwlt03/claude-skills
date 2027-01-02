// Checks unreal-check.mjs against small files with planted faults and a stand-in for Unreal, and
// plays the starter's rules with a C++ compiler if one is installed.
//
// Start:  node --test unreal-check.test.mjs
// Needs:  Node 22 or later, no Unreal. Writes into the system's temp folder and removes it.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  argument, batchCommand, commandFor, declaredTests, findEngine, findGame, judgeSmoke, main,
  readBuildErrors, readLog, readProject, readTestReport, run, scan, scanCode,
} from './unreal-check.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const SCRIPT = here('./unreal-check.mjs');
const FIXTURES = here('./fixtures/unreal/');
const STARTER = here('../starter/unreal/');
const fixture = (path) => readFileSync(join(FIXTURES, path), 'utf8');

// A copy of the starter with an engine beside it, in a folder with spaces and umlauts.
function workshop(t, version = { MajorVersion: 5, MinorVersion: 8, PatchVersion: 4 }) {
  const root = mkdtempSync(join(tmpdir(), 'pr\u00fcf ung-'));
  t.after(() => rmSync(root, { recursive: true }));
  const project = join(root, 'Spiel \u00c4');
  cpSync(STARTER, project, { recursive: true });
  const engine = join(root, 'UE 5.8');
  mkdirSync(join(engine, 'Engine', 'Build'), { recursive: true });
  writeFileSync(join(engine, 'Engine', 'Build', 'Build.version'),
    `\uFEFF${JSON.stringify(version)}`);
  return { root, project, engine, out: join(root, 'out') };
}

// Runs one action with a stand-in for Unreal and returns exit code and saved result.
async function act(t, place, action, options, pretend) {
  t.mock.method(console, 'log', () => {});
  const start = async (command, { log }) => {
    writeFileSync(log, '');
    return { code: 0, seconds: 3, timedOut: false, ...pretend?.({ command, log }) };
  };
  const args = [action, place.project, '--engine', place.engine, '--out', place.out, ...options];
  const code = await main(args, { start, env: {} });
  t.mock.restoreAll();
  return { code, result: JSON.parse(readFileSync(join(place.out, 'check-result.json'), 'utf8')) };
}

const passing = (...names) => ({
  tests: names.map((fullTestPath) => ({ fullTestPath, state: 'Success', entries: [] })),
});
const STARTER_TESTS = ['Ember.Rules', 'Ember.Save.RoundTrip', 'Ember.Save.Upgrade'];

function writesReport(place, data, more = {}) {
  return ({ log }) => {
    const folder = join(place.out, 'unreal-check-report');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'index.json'), `\uFEFF${JSON.stringify(data)}`);
    writeFileSync(log, more.text ?? 'all quiet\n');
    return more;
  };
}

test('the starter is clean and every planted fault is found', () => {
  const starter = scan(readProject(STARTER));
  assert.deepEqual(starter.findings, []);
  assert.ok(starter.files >= 15);
  const found = scan(readProject(join(FIXTURES, 'faulty'))).findings
    .map((f) => `${f.rule} ${f.file.split(/[\\/]/).at(-1)}:${f.line ?? ''}`).sort();
  assert.deepEqual(found, [
    'agent-plugin-in-game Faulty.uproject:', 'always-true-ifdef Guard.cpp:15',
    'constructor-helpers Guard.cpp:7', 'constructor-work Guard.cpp:8',
    'editor-module Faulty.Build.cs:6', 'editor-only-call Guard.cpp:16',
    'editor-only-call Guard.cpp:21', 'old-input DefaultInput.ini:2',
    'path-in-text Guard.cpp:7', 'removed-setting DefaultEngine.ini:3',
    'unguarded-pointer Guard.h:12', 'unguarded-pointer Guard.h:13',
  ]);
});

test('other spellings of a macro that is always defined are found too', () => {
  const rules = (line) => scanCode(line, 'a.cpp').map((f) => f.rule);
  assert.deepEqual(rules('#if defined(UE_BUILD_SHIPPING)'), ['always-true-ifdef']);
  assert.deepEqual(rules('#ifndef WITH_EDITORONLY_DATA'), ['always-true-ifdef']);
  assert.deepEqual(rules('#if WITH_EDITOR'), []);
  assert.deepEqual(rules('#ifdef MY_MACRO'), []);
});

test('only the constructor itself counts as one', () => {
  const lines = (code) => scanCode(code, 'a.cpp').map((f) => f.line);
  const begin = 'void AGuard::BeginPlay()\n{\n    GetWorld();\n}\n';
  assert.deepEqual(lines(`AGuard::AGuard() {}\n${begin}`), []);
  assert.deepEqual(lines(`AGuard::~AGuard()\n{\n    GetWorld();\n}\n`), []);
  assert.deepEqual(lines('AGuard::AGuard()\n    : Speed{3}\n{\n    GetWorld();\n}\n'), [4]);
});

test('a report counts its tests and not its totals', () => {
  const mixed = JSON.parse(fixture('reports/mixed.json'));
  const { passed, total, failures, notRun } = readTestReport(mixed);
  assert.deepEqual([passed, total], [1, 3]);
  assert.equal(failures[0].line, 62);
  assert.match(failures[0].message, /^Ember\.Save\.Upgrade: Expected/);
  assert.match(failures[1].message, /InProcess, probably a crash/);
  assert.deepEqual(notRun, ['Ember.Later (NotRun)']);
  assert.equal(readTestReport({ succeeded: 5 }).notRun.length, 1);
});

test('log faults come once each, accepted lines stay out', () => {
  const all = readLog(fixture('logs/game-faults.txt'));
  assert.equal(all.length, 5);
  assert.match(all[1].message, /^LogScript.*\(2 times\)$/);
  const rest = readLog(fixture('logs/game-faults.txt'), { accepted: ['Steam is not running'] });
  assert.equal(rest.length, 4);
});

test('compiler, header tool and linker errors are read', () => {
  const errors = readBuildErrors(fixture('logs/build-faults.txt'));
  assert.deepEqual(errors.map((e) => e.line), [41, 12, 9, undefined, undefined]);
  assert.match(errors[0].message, /^C2065/);
  assert.match(errors[4].message, /LNK1104/);
});

test('commands for Windows carry quotes where Unreal looks for them', () => {
  assert.equal(argument('ExecCmds', 'a b;Quit', 'win32'), '-ExecCmds="a b;Quit"');
  assert.equal(argument('ExecCmds', 'a b;Quit', 'darwin'), '-ExecCmds=a b;Quit');
  assert.throws(() => argument('Project', 'a"b', 'win32'), /quotes/);
  assert.throws(() => batchCommand('C:\\100%\\Build.bat', [], 'win32'), /percent/);
  const context = {
    project: { name: 'Ember', file: 'D:\\Spiele \u00c4\\Ember.uproject' }, engine: { folder: 'E' },
    options: { filter: 'Ember', archive: 'D:\\out' }, out: 'O', platform: 'win32',
  };
  const build = commandFor('build', context);
  assert.equal(build.program, 'cmd.exe');
  assert.match(build.args.at(-1),
    /^"".*Build\.bat" EmberEditor Win64 Development -Project="D:\\Spiele \u00c4\\Ember\.uproject"/);
  assert.match(commandFor('package', context).args.at(-1), /-clientconfig=Shipping .*-cook/);
  const testing = commandFor('test', context);
  assert.equal(testing.raw, true);
  assert.ok(testing.args.includes('-ExecCmds="Automation RunTest Ember;Quit"'));
});

test('the engine is found through the launcher, and a wrong version stops the work', async (t) => {
  const place = workshop(t, { MajorVersion: 5, MinorVersion: 9, PatchVersion: 0 });
  const list = join(place.root, 'Epic', 'UnrealEngineLauncher');
  mkdirSync(list, { recursive: true });
  writeFileSync(join(list, 'LauncherInstalled.dat'), JSON.stringify({
    InstallationList: [{ AppName: 'UE_5.8', InstallLocation: place.engine }],
  }));
  const project = readProject(place.project);
  const found = findEngine(project, undefined, { ProgramData: place.root }, 'win32');
  assert.equal(found.version, '5.9.0');
  assert.equal(findEngine(project, join(place.root, 'none'), {}), null);
  const { code, result } = await act(t, place, 'build', [], () => assert.fail('must not start'));
  assert.equal(code, 1);
  assert.match(result.failures[0].message, /pinned to 5\.8, engine is 5\.9\.0/);
});

test('a build passes only with its success line', async (t) => {
  const place = workshop(t);
  const writes = (text, code = 0) => ({ log }) => { writeFileSync(log, text); return { code }; };
  const build = async (text, code) => (await act(t, place, 'build', [], writes(text, code))).code;
  assert.equal(await build('Result: Succeeded\n'), 0);
  assert.equal(await build('nothing\n'), 2);
  assert.equal(await build('nothing\n', 6), 1);
  assert.equal(await build(fixture('logs/build-faults.txt')), 1);
});

test('tests: a clean run passes, every false success does not', async (t) => {
  const place = workshop(t);
  const of = (data, more) => act(t, place, 'test', [], writesReport(place, data, more));
  assert.equal(declaredTests(readProject(place.project), 'Ember'), 3);
  assert.equal(declaredTests(readProject(place.project), 'Emb'), 0);
  const clean = await of(passing(...STARTER_TESTS));
  assert.equal(clean.code, 0);
  assert.match(clean.result.build, /^[0-9a-f]{10}$/);
  // Fewer tests than the source declares, as with a misspelled filter.
  assert.equal((await of(passing('Ember.Rules'))).code, 1);
  assert.equal((await of(passing(...STARTER_TESTS), { code: 1 })).code, 2);
  assert.equal((await of(passing(...STARTER_TESTS), { timedOut: true })).code, 2);
  const crash = await of(passing(...STARTER_TESTS), { text: 'LogX: Ensure condition failed: a\n' });
  assert.equal(crash.code, 1);
  // The clean report from above must not be read again when a run writes none.
  const silent = await act(t, place, 'test', []);
  assert.deepEqual([silent.code, silent.result.notRun[0]], [2, 'no report was written']);
});

test('a package needs the success line, a program and a clean log', async (t) => {
  const place = workshop(t);
  const packs = (text, withGame = true) => ({ command, log }) => {
    writeFileSync(log, text);
    const line = command.args.join(' ');
    const archive = /-archivedirectory="?(.*?)"? -unattended/.exec(line)[1];
    const folder = join(archive, 'Windows', 'Ember', 'Binaries', 'Win64');
    mkdirSync(folder, { recursive: true });
    if (withGame) writeFileSync(join(folder, 'Ember-Win64-Shipping.exe'), '');
    return {};
  };
  assert.equal((await act(t, place, 'package', [], packs('BUILD SUCCESSFUL\n'))).code, 0);
  assert.equal((await act(t, place, 'package', [], packs('BUILD SUCCESSFUL\n', false))).code, 1);
  const grey = `BUILD SUCCESSFUL\n${fixture('logs/game-faults.txt')}`;
  const { code, result } = await act(t, place, 'package', [], packs(grey));
  assert.equal(code, 1);
  assert.match(result.failures[0].message, /missing usage flag Nanite/);
});

test('the real game program is found, not the starter beside it', (t) => {
  const { root } = workshop(t);
  const inner = join(root, 'Windows', 'Ember', 'Binaries', 'Win64');
  mkdirSync(inner, { recursive: true });
  writeFileSync(join(root, 'Windows', 'Ember.exe'), '');
  writeFileSync(join(inner, 'EmberCrashReporter.exe'), '');
  assert.equal(findGame(root, 'Ember'), null);
  writeFileSync(join(inner, 'Ember.exe'), '');
  assert.equal(findGame(root, 'Ember'), join(inner, 'Ember.exe'));
});

test('a started game is judged by its end and its log', () => {
  const judge = (ended, text, options = {}) => {
    const { passed, failures, notRun } = judgeSmoke({
      ended: { code: 0, seconds: 5, timedOut: false, ...ended }, text, options,
    });
    return passed ? 'pass' : { failures: failures.length, notRun: notRun.length };
  };
  const expect = 'EMBER RESULT won';
  assert.equal(judge({ timedOut: true }, 'running\n'), 'pass');
  assert.equal(judge({}, `${expect} seed=1\n`, { expect }), 'pass');
  assert.deepEqual(judge({}, 'running\n'), { failures: 1, notRun: 0 });
  assert.deepEqual(judge({ timedOut: true }, 'running\n', { expect }), { failures: 1, notRun: 0 });
  assert.deepEqual(judge({ code: 3 }, `${expect}\n`, { expect }), { failures: 1, notRun: 0 });
  assert.deepEqual(judge({ timedOut: true }, ''), { failures: 0, notRun: 1 });
});

test('a program is stopped at its limit and its output kept', async (t) => {
  const { root } = workshop(t);
  const log = join(root, 'run.log');
  const wait = 'console.log("hello"); setInterval(() => {}, 1000)';
  const ended = await run({ program: process.execPath, args: ['-e', wait] },
    { log, milliseconds: 1500 });
  assert.equal(ended.timedOut, true);
  assert.match(readFileSync(log, 'utf8'), /hello/);
  // Unquoted, a path with spaces such as Program Files reaches Unreal as several arguments.
  const named = join(root, 'named.log');
  await run({ program: process.execPath, args: ['-e', 'console.log(process.argv0)'], raw: true },
    { log: named, milliseconds: 20000 });
  const quoted = process.platform === 'win32' ? process.execPath : `"${process.execPath}"`;
  assert.equal(readFileSync(named, 'utf8').trim(), quoted);
  const none = await run({ program: join(root, 'missing'), args: [] }, { log, milliseconds: 1000 });
  assert.match(none.error, /ENOENT/);
});

test('a game gets its arguments, and its log decides', async (t) => {
  const place = workshop(t);
  const inner = join(place.root, 'Windows', 'Ember', 'Binaries', 'Win64');
  mkdirSync(inner, { recursive: true });
  writeFileSync(join(inner, 'Ember.exe'), '');
  const more = ['--game', place.root, '--args', '-EmberPlaysAlone -EmberSeed=7',
    '--expect', 'EMBER RESULT won'];
  const plays = (text) => ({ command }) => {
    for (const part of ['-EmberPlaysAlone', '-EmberSeed=7', '-clearPSODriverCache']) {
      assert.ok(command.args.includes(part), part);
    }
    writeFileSync(join(place.out, 'game.log'), text);
    return {};
  };
  assert.equal((await act(t, place, 'smoke', more, plays('EMBER RESULT won\n'))).code, 0);
  assert.equal((await act(t, place, 'smoke', more, plays('EMBER RESULT lost\n'))).code, 1);
});

test('starts from the command line, also through a link, with the right exit codes', (t) => {
  const place = workshop(t);
  const start = (script, ...args) => spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
  });
  const clean = start(SCRIPT, 'scan', place.project);
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stdout, /^PASS {2}unreal scan/);
  assert.ok(existsSync(join(place.project, 'Saved', 'Checks', 'scan', 'check-result.json')));
  const faulty = start(SCRIPT, 'scan', join(FIXTURES, 'faulty'), '--out', place.out);
  assert.equal(faulty.status, 1);
  const logs = join(FIXTURES, 'logs');
  const read = start(SCRIPT, 'log', place.project, '--file', join(logs, 'game-faults.txt'),
    '--accept', join(logs, 'accepted.txt'));
  assert.equal(read.status, 1);
  assert.doesNotMatch(read.stdout, /Steam/);
  // An indented comment must not turn into an empty text that accepts every line.
  const indented = join(place.root, 'accepted.txt');
  writeFileSync(indented, '  # only a comment\n');
  assert.equal(start(SCRIPT, 'log', place.project, '--file', join(logs, 'game-faults.txt'),
    '--accept', indented).status, 1);
  assert.equal(start(SCRIPT, 'smoke', place.project).status, 2);
  assert.equal(start(SCRIPT, 'dance', place.project).status, 2);
  assert.equal(start(SCRIPT, 'scan', place.root).status, 2);
  const link = join(place.root, 'link.mjs');
  try {
    symlinkSync(SCRIPT, link);
  } catch {
    return; // Windows allows links only with developer mode
  }
  assert.match(start(link, 'scan', place.project).stdout, /^PASS/);
});

// ---------------------------------------------------------------- the starter's rules

const COMPILER = ['clang++', 'g++'].find((name) => !spawnSync(name, ['--version']).error);
const MAIN = `#include <cstdio>
#include "Tests/RulesCases.h"
int main()
{
    for (const auto& Case : EmberCases::All)
        if (!Case.Holds()) std::puts(Case.Name);
}
`;

function failedCases(root, change = (code) => code) {
  const source = join(root, 'rules');
  const rules = join(source, 'Rules', 'EmberRules.cpp');
  cpSync(join(STARTER, 'Source', 'Ember'), source, { recursive: true });
  const before = readFileSync(rules, 'utf8');
  writeFileSync(rules, change(before));
  const main = join(source, 'main.cpp');
  writeFileSync(main, MAIN);
  const program = join(source, 'rules.exe');
  const built = spawnSync(COMPILER,
    ['-std=c++20', '-Wall', '-Wextra', '-Werror', `-I${dirname(main)}`, main, rules, '-o', program],
    { encoding: 'utf8' });
  assert.equal(built.status, 0, built.stderr);
  return spawnSync(program, { encoding: 'utf8' }).stdout.split(/\r?\n/).filter(Boolean);
}

test('the rules hold, and each planted fault breaks the right case', {
  skip: COMPILER ? false : 'no C++ compiler in the path',
}, (t) => {
  const { root } = workshop(t);
  const without = (part, instead = '') => (code) => {
    assert.ok(code.includes(part));
    return code.replace(part, instead);
  };
  assert.deepEqual(failedCases(root), []);
  assert.deepEqual(failedCases(root, without('Unspent = 0.0;')), ['restart is a fresh start']);
  assert.deepEqual(failedCases(root, without('Random = FRandom(InSeed);', '(void)InSeed;')),
    ['restart is a fresh start']);
  assert.deepEqual(failedCases(root, without('while (Unspent', 'if (Unspent')),
    ['same speed at every frame rate']);
  assert.deepEqual(failedCases(root, without('Current.Phase = EPhase::Lost;')), ['can be lost']);
});
