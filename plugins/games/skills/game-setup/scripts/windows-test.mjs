// Runs the tests of every skill in this plugin, tries this skill on the PC and writes one result
// file. A skill that is not there is left out.
// Usually started by windows-test.ps1, which finds Node and chooses the file.
//
//   node windows-test.mjs <result file> [--godot <program>]
//
// Needs Node 22 or later. Starts the test files one after another, each for five minutes at most,
// and what they start (Git, Chrome or Edge, Lune where installed), and asks programs for a
// version. Installs nothing, uploads nothing and deletes only the temporary folders
// its tests made. Writes the new result file and, if Godot is there, a small project in the
// temporary folder. What is not installed is NOT RUN. User and computer name are taken out.
// Exit codes: 0 all passed, 1 something failed, 2 nothing failed but not everything ran.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { examine, findGodot, judge, startedDirectly, WORK } from './doctor.mjs';
import { proveGodot } from './first-project.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIMIT_MS = 300_000;
const MAX_DETAILS = 20;
const ALL_WORK = Object.keys(WORK);
const LEFT_OUT = new Set(['files', 'node_modules']);
const NEEDED = { 'new-repo.test.mjs': 'git-lfs' }; // Git brings it or is missing too
const ENGINES = { 'unity-editor': 'Unity', unreal: 'Unreal', blender: 'Blender' };

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Takes the person's folders and names out of a text. */
export function withoutNames(text, { folders, names }) {
  let clean = text;
  for (const [folder, label] of folders.filter(([each]) => each)) {
    const spelled = folder.split(/[\\/]+/).map(escaped).join('[\\\\/]+');
    clean = clean.replace(new RegExp(spelled, 'gi'), label);
  }
  clean = clean.replace(/([\\/]Users[\\/]+)[^\\/\s"']+/gi, '$1<user>');
  for (const name of names.filter((each) => each?.length > 1)) {
    clean = clean.replace(new RegExp(`(?<![\\w<])${escaped(name)}(?!\\w)`, 'gi'), '<name>');
  }
  return clean;
}

const privateParts = () => ({
  folders: [[path.join(HERE, '..', '..'), '<skills>'], [os.tmpdir(), '<temp>'],
    [os.homedir(), '<home>']],
  names: [os.userInfo().username, os.hostname(), process.env.COMPUTERNAME, process.env.USERDOMAIN],
});

/** Judges what one test file printed. Nothing counted is never a pass. */
export function judgeFile(name, { status, late = false, text }) {
  const count = (what) => Number(text.match(new RegExp(`^# ${what} (\\d+)`, 'm'))?.[1] ?? 0);
  const [passed, failed, skipped] = [count('pass'), count('fail'), count('skipped')];
  // A long message stands below "error: |-"; its first line belongs to it.
  const rows = text.replace(/^(\s*error: )[|>]-?\r?\n\s*/gm, '$1').split(/\r?\n/)
    .map((row) => row.trim());
  const named = (pattern) => rows.filter((row) => pattern.test(row))
    .map((row) => `${name}: ${row}`);
  const problems = named(/^not ok |^error: /);
  if (late) problems.unshift(`${name}: stopped after ${LIMIT_MS / 1000} seconds`);
  else if (passed + failed + skipped === 0) {
    problems.unshift(`${name}: no test ran`, ...rows.filter(Boolean).slice(-5));
  } else if (status !== 0 && failed === 0) problems.unshift(`${name}: ended with code ${status}`);
  return { passed, failed, skipped, problems, skips: named(/^ok .*# SKIP/), missing: [] };
}

/** Why these tests cannot run on this PC, or null. */
export function missingFor(name, programs) {
  const needed = NEEDED[name];
  if (!needed || (programs[needed]?.version && !programs[needed].outsidePath)) return null;
  const reason = programs[needed] ? 'this window does not know it yet, open a new one'
    : 'it is not installed';
  return {
    passed: 0, failed: 0, skipped: 0, problems: [], skips: [],
    missing: [`${name}: needs Git with Git LFS, ${reason}`],
  };
}

function runFile(file) {
  // Inside another test run this variable would change what Node prints.
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  // Started directly, not with --test: that would be a second process, left over after a stop.
  const { status, error, stdout, stderr } = spawnSync(process.execPath,
    ['--test-reporter=tap', file], {
      cwd: path.dirname(file), encoding: 'utf8', timeout: LIMIT_MS, windowsHide: true, env,
      maxBuffer: 64 * 1024 * 1024,
    });
  return judgeFile(path.basename(file), {
    status, late: error?.code === 'ETIMEDOUT', text: `${stdout}\n${stderr}`,
  });
}

/** One step for a whole skill, from the results of its test files. */
export function judgeSkill(skill, files) {
  const sum = (what) => files.reduce((total, file) => total + file[what], 0);
  const all = (what) => files.flatMap((file) => file[what]);
  const tests = { passed: sum('passed'), failed: sum('failed'), skipped: sum('skipped') };
  const isBroken = tests.failed > 0 || all('problems').length > 0;
  const isOpen = tests.passed === 0 || all('missing').length > 0;
  const good = isOpen ? 'NOT RUN' : 'PASS';
  return {
    verdict: isBroken ? 'FAIL' : good, tests,
    title: `${skill}: ${tests.passed} passed, ${tests.failed} failed, ${tests.skipped} skipped`,
    details: [...all('problems'), ...all('missing'), ...all('skips')],
  };
}

/** Test files below a folder. Folders named "files" hold the broken examples of the evals. */
function testFilesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) return LEFT_OUT.has(entry.name) ? [] : testFilesIn(file);
    return entry.name.endsWith('.test.mjs') ? [file] : [];
  }).sort();
}

/** `[skill, test files]` for every skill of the plugin this folder lies in, or for this one. */
export function findTests(own = path.dirname(HERE)) {
  const skills = path.dirname(own);
  const isPlugin = existsSync(path.join(skills, '..', '.claude-plugin', 'plugin.json'));
  const names = isPlugin ? readdirSync(skills, { withFileTypes: true })
    .filter((entry) => entry.isDirectory()).map(({ name }) => name).sort() : [path.basename(own)];
  return names.map((name) => [name, testFilesIn(path.join(skills, name))])
    .filter(([, files]) => files.length > 0);
}

/** Did the check read this PC? That a program is missing is not a fault of the check. */
export function judgeMachine(machine) {
  const isKnown = {
    'Windows version': machine.systemVersion, processor: machine.cpu?.name,
    memory: machine.ramGB, 'graphics memory': machine.gpus.some(({ vramGB }) => vramGB > 0),
    'the drive of Windows': machine.drives.some(({ system, bus, freeGB }) => (
      system && bus && freeGB > 0)),
    'kind of disk': machine.disks.some((each) => /^(SSD|HDD)/.test(each)),
  };
  const unread = Object.keys(isKnown).filter((name) => !isKnown[name]);
  const { failures, unknown, notes } = judge(machine, ALL_WORK);
  return {
    verdict: unread.length > 0 ? 'FAIL' : 'PASS',
    title: unread.length > 0 ? `reading this PC: could not read ${unread.join(', ')}`
      : 'reading this PC',
    details: [
      `${machine.systemVersion}, ${machine.cpu?.name}, ${machine.ramGB} GB memory`,
      ...machine.gpus.map(({ name, vramGB }) => `graphics: ${name}, ${vramGB ?? '?'} GB`),
      ...machine.drives.map(({ name, freeGB, bus, media }) => (
        `drive ${name} ${freeGB} GB free, ${media || '?'} ${bus || '?'}`)),
      `disks: ${machine.disks.join(', ')}`,
      ...Object.entries(machine.programs).map(([name, { version }]) => `${name} ${version ?? '?'}`),
      ...[...failures, ...unknown, ...notes].map((text) => `for your information: ${text}`),
    ],
  };
}

/** One line per engine that this test does not start itself. */
export const judgeEngines = ({ programs }) => Object.entries(ENGINES).map(([id, name]) => (
  programs[id]?.version
    ? { verdict: 'PASS', title: `finding ${name}: ${programs[id].version}`, details: [] }
    : {
      verdict: 'NOT RUN', title: `finding ${name}: not found`,
      details: [`If ${name} is installed on this PC, tell Claude: then the check has a fault.`],
    }));

function tryGodot(named) {
  const program = named ?? findGodot();
  if (!program) {
    return {
      verdict: 'NOT RUN', title: 'first Godot project: Godot was not found',
      details: ['If you have it as a file, start the test again with -Godot "<that file>".'],
    };
  }
  const folder = path.join(mkdtempSync(path.join(os.tmpdir(), 'game-setup-')), 'First Project');
  const { verdict, details, log } = proveGodot(folder, program);
  return {
    verdict, title: 'first Godot project',
    details: [...details, `log: ${log ?? 'none'}`, `made in ${folder}, you may delete it`],
  };
}

/** One broken step must not cost the person the whole result file. */
export function guarded(title, work) {
  try {
    return [work()].flat();
  } catch (error) {
    return [{ verdict: 'FAIL', title: `${title}: broke off`, details: [String(error.stack)] }];
  }
}

const verdictOf = (steps) => ['FAIL', 'NOT RUN']
  .find((verdict) => steps.some((step) => step.verdict === verdict)) ?? 'PASS';

/** The whole result file. */
export function resultText(steps, hidden) {
  const count = (verdict) => steps.filter((step) => step.verdict === verdict).length;
  const row = ({ verdict, title }) => `${verdict.padEnd(8)} ${title}`;
  const tests = (what) => steps.reduce((total, step) => total + (step.tests?.[what] ?? 0), 0);
  const text = [
    `${verdictOf(steps)}  Windows test of the game skills  ${count('PASS')} passed, `
      + `${count('FAIL')} failed, ${count('NOT RUN')} not run`,
    `all tests: ${tests('passed')} passed, ${tests('failed')} failed, ${tests('skipped')} skipped`,
    `${new Date().toISOString().slice(0, 10)}, ${process.platform}, Node ${process.versions.node}`,
    '',
    'PASS     works on this PC',
    'FAIL     does not work: give this file to Claude',
    'NOT RUN  could not be tried, mostly because a program is not installed. Not a fault.',
    '', ...steps.map(row), '', 'DETAILS',
    ...steps.flatMap((step) => ['', row(step), ...step.details.slice(0, MAX_DETAILS)
      .map((detail) => `         ${detail}`)]),
    '',
    'Nothing was installed. Your user name and the name of this PC were taken out of this file.',
    '',
  ].join('\n');
  return withoutNames(text, hidden);
}

function main(args) {
  const { values, positionals: [file] } = parseArgs({
    args, allowPositionals: true, options: { godot: { type: 'string' } },
  });
  if (!file) throw new Error('usage: node windows-test.mjs <result file> [--godot <program>]');
  const steps = [];
  const add = (title, work) => {
    const done = guarded(title, work);
    steps.push(...done);
    for (const { verdict, title } of done) console.log(`${verdict.padEnd(8)} ${title}`);
  };
  console.log('This can take ten minutes or longer. Please leave the window open.\n');
  const machine = examine(undefined, ALL_WORK);
  for (const [skill, files] of findTests()) {
    add(skill, () => judgeSkill(skill, files.map((file) => (
      missingFor(path.basename(file), machine.programs) ?? runFile(file)))));
  }
  add('reading this PC', () => [judgeMachine(machine), ...judgeEngines(machine)]);
  add('first Godot project', () => tryGodot(values.godot && path.resolve(values.godot)));
  writeFileSync(file, resultText(steps, privateParts()).replaceAll('\n', os.EOL), { flag: 'wx' });
  return { PASS: 0, FAIL: 1, 'NOT RUN': 2 }[verdictOf(steps)];
}

if (startedDirectly(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  Windows test  0/0\n${error.message}`);
    process.exitCode = 2;
  }
}
