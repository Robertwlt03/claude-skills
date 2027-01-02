#!/usr/bin/env node
// Tests, builds or starts a Unity project through Unity's own command line tool and judges the
// reports and logs, never the exit code alone. Changes nothing in the project except Logs/.
//
//   node unity-check.mjs <project> [--mode edit|play|all] [--minimum 1] [--filter <names>]
//   node unity-check.mjs <project> --build <file> --target StandaloneWindows64 | --profile <name>
//   node unity-check.mjs <project> --player <program> [--seconds 60]
//
// Also: --cli <path to unity>, --timeout <seconds per run>, --allow <text of an expected error>
// (repeatable), --force (build over an existing file).
import { spawnSync } from 'node:child_process';
import {
  existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { report } from './report.mjs';

const MODES = { edit: ['EditMode'], play: ['PlayMode'], all: ['EditMode', 'PlayMode'] };
const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

// ---------- reading reports and logs ----------

const decode = (text) => text
  .replace(/&#x([\da-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
  .replace(/&(lt|gt|quot|apos|amp);/g, (_, name) => ENTITIES[name]);

/** Attributes of one XML tag, with entities such as &quot; resolved. */
export const attributesOf = (tag) => Object.fromEntries(
  [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, decode(value)]),
);

function textOf(xml, element) {
  const inner = xml.match(new RegExp(`<${element}>([\\s\\S]*?)</${element}>`))?.[1] ?? '';
  const cdata = inner.match(/<!\[CDATA\[([\s\S]*?)]]>/);
  return (cdata ? cdata[1] : decode(inner)).trim();
}

const firstLine = (text) => text.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? '';

/** The first place in the project's own files that a stack trace names. */
function placeIn(trace) {
  const match = trace.match(/((?:Assets|Packages)[\\/][^:\r\n]+?\.cs):(\d+)/);
  return match ? { file: match[1].replaceAll('\\', '/'), line: Number(match[2]) } : {};
}

/** Judges one NUnit 3 result file, the format Unity's test runner writes. */
export function readResults(xml) {
  const run = xml.match(/<test-run\b[^>]*>/)?.[0];
  if (!run || !/<\/test-run>\s*$/.test(xml)) {
    return { passed: 0, total: 0, failures: [], notRun: ['the result file is cut off'] };
  }
  const result = { passed: 0, total: 0, failures: [], notRun: [] };
  for (const [, tag, body = ''] of xml.matchAll(
    /<test-case\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/test-case>)/g,
  )) {
    const { fullname, name, result: outcome = '', label } = attributesOf(tag);
    const test = fullname ?? name;
    if (outcome === 'Passed') {
      result.passed++;
      result.total++;
    } else if (outcome.startsWith('Failed')) {
      result.total++;
      result.failures.push({
        ...placeIn(textOf(body, 'stack-trace')),
        message: `${test}: ${firstLine(textOf(body, 'message')) || 'failed without a message'}`,
      });
    } else if (label !== 'Explicit') {
      // Unity calls a run with skipped tests passed. Explicit tests are left out on purpose.
      const reason = firstLine(textOf(body, 'message'));
      result.notRun.push(`${test} ${outcome.toLowerCase()}${reason ? `: ${reason}` : ''}`);
    }
  }
  const { result: whole = '', failed = '0' } = attributesOf(run);
  if (result.failures.length === 0 && (whole.startsWith('Failed') || Number(failed) > 0)) {
    result.failures.push({
      message: 'the run failed outside a single test: look at set-up and tear-down in the report',
    });
  }
  return result;
}

/** Finds in an editor or player log what a test result does not show. */
export function readLog(log, { allow = [], player = false } = {}) {
  const found = new Map();
  const add = (entry) => {
    const key = `${entry.file}:${entry.line}:${entry.message}`;
    if (!allow.some((text) => entry.message.includes(text))) found.set(key, entry);
  };
  const lines = log.split(/\r?\n/);
  lines.forEach((line, index) => {
    const compiler = line.match(/^(.+?\.cs)\((\d+),\d+\): (error|warning) (\w+): (.*)$/);
    if (compiler) {
      const [, file, number, level, code, text] = compiler;
      // UAL warnings name static values that survive into the next Play.
      if (level === 'error' || (code.startsWith('UAL') && /^Assets[\\/]/.test(file))) {
        add({
          file: file.replaceAll('\\', '/'), line: Number(number), message: `${code}: ${text}`,
        });
      }
    } else if (/^Shader error in /.test(line)) {
      add({ message: line });
    } else if (/^(?:[\w.]+\.)?\w*Exception(?::|$)/.test(line)) {
      const end = lines.findIndex((next, at) => at > index && next.trim() === '');
      const place = placeIn(lines.slice(index, end === -1 ? index + 30 : end).join('\n'));
      // The editor logs exceptions of its own. Only those that touch the project count.
      if (player || place.file) add({ ...place, message: line });
    }
  });
  return [...found.values()];
}

/** What kept Unity from trying at all. Undefined if nothing known did. */
function blockedBy(log) {
  if (/already open|another Unity instance|Multiple Unity instances/i.test(log)) {
    return 'the project is open in an editor: close it, or test through the running editor';
  }
  if (/no valid Unity Editor license|license.*(?:not found|expired)/i.test(log)) {
    return 'no valid Unity license: the person signs in with "unity auth login"';
  }
  return undefined;
}

/** Why a run gave no verdict, in words a person can act on. */
function reasonFor({ status, error, stderr, late }, log) {
  // "unity test" ends with 6 after its time limit, the same code as for a crash.
  if (error?.code === 'ETIMEDOUT' || late || status === 14) return 'the time limit ran out';
  if (error) return `could not be started: ${error.message}`;
  const blocked = blockedBy(log);
  if (blocked) return blocked;
  if (status === 11) return 'the editor version of this project is not installed';
  const hint = stderr?.trim().split(/\r?\n/).at(-1);
  return `ended with code ${status} and without a result${hint ? `: ${hint}` : ''}`;
}

// ---------- starting programs ----------

/** Unity's command line tool on PATH. Skips editor folders, whose Unity.exe has the same name. */
export function findCli(path = process.env.PATH ?? '', platform = process.platform) {
  const windows = platform === 'win32';
  for (const folder of path.split(windows ? ';' : ':').filter(Boolean)) {
    const file = join(folder, windows ? 'unity.exe' : 'unity');
    try {
      // lstat also sees the app alias that winget creates; existsSync does not.
      lstatSync(file);
    } catch {
      continue;
    }
    if (!existsSync(join(folder, 'Data')) && !/Unity\.app/.test(folder)) return file;
  }
  return undefined;
}

/** A program given as an .mjs file is started with Node. The tests use that. */
function start(program, args, { cwd, seconds }) {
  const script = program.endsWith('.mjs');
  return spawnSync(script ? process.execPath : program, script ? [program, ...args] : args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    timeout: seconds * 1000,
    env: { ...process.env, UNITY_NON_INTERACTIVE: '1', UNITY_CLI_DEPRECATIONS: 'error' },
  });
}

const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');

/** Runs the tool once and returns everything it wrote. An old report or log never survives. */
function runCli(context, args, files) {
  for (const file of files) rmSync(file, { force: true });
  const begun = Date.now();
  const ended = start(context.cli, args, { cwd: context.project, seconds: context.timeout + 60 });
  ended.late = Date.now() - begun >= context.timeout * 1000;
  const log = [read(files[0]), ended.stdout, ended.stderr].join('\n');
  return { ended, log };
}

// ---------- the three checks ----------

function checkTests(context, { mode, filter }) {
  const sum = { what: 'Unity tests', passed: 0, total: 0, failures: [], notRun: [] };
  for (const platform of MODES[mode]) {
    const log = join(context.out, `${platform}.log`);
    const xml = join(context.out, `${platform}.xml`);
    const run = runCli(context, [
      'test', context.project, '--mode', platform, '--output', xml, '--log-file', log,
      '--timeout', String(context.timeout), ...(filter ? ['--filter', filter] : []),
    ], [log, xml]);
    sum.log = log;
    const fromLog = readLog(run.log, context);
    if (!existsSync(xml)) {
      sum.failures.push(...fromLog);
      // Errors already say why. Without one the run is open, not failed.
      if (fromLog.length === 0) sum.notRun.push(`${platform}: ${reasonFor(run.ended, run.log)}`);
      if (fromLog.some(({ message }) => /^CS\d+/.test(message))) break;
      continue;
    }
    const results = readResults(read(xml));
    const places = new Set(results.failures.map(({ file, line }) => `${file}:${line}`));
    const news = fromLog.filter(({ file, line }) => !places.has(`${file}:${line}`));
    sum.passed += results.passed;
    sum.total += results.total;
    sum.failures.push(...results.failures, ...news);
    sum.notRun.push(...results.notRun);
    if (results.total === 0) sum.notRun.push(`${platform}: no test ran`);
    if (run.ended.status !== 0 && results.failures.length === 0) {
      sum.failures.push({
        message: `${platform}: ended with code ${run.ended.status ?? run.ended.signal}, `
          + 'although no test failed',
      });
    }
  }
  return sum;
}

function projectTexts(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(?:asset|json)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}

function checkBuild(context, { build, target, profile, force }) {
  const output = resolve(build);
  const sum = { what: 'Unity build', passed: 0, total: 4, failures: [], notRun: [] };
  sum.log = join(context.out, 'build.log');
  if (existsSync(output) && !force) {
    return {
      ...sum, total: 0, notRun: [`${output} exists: choose a new folder or pass --force`],
    };
  }
  const begun = Date.now();
  const run = runCli(context, [
    'build', context.project, ...(profile ? ['--profile', profile] : ['--target', target]),
    '--output', output, '--log-file', sum.log, '--timeout', String(context.timeout),
  ], [sum.log]);
  const errors = readLog(run.log, context);
  const noTry = run.ended.error || [2, 3, 4, 7, 11, 14].includes(run.ended.status)
    || (run.ended.status !== 0 && (run.ended.late || blockedBy(run.log)));
  if (noTry && errors.length === 0) {
    return { ...sum, total: 0, notRun: [reasonFor(run.ended, run.log)] };
  }
  const open = [join(context.project, 'ProjectSettings'), join(context.project, 'Assets/Settings')]
    .flatMap(projectTexts)
    .find((file) => read(file).includes('ENABLE_RUNTIME_PIPELINE'));
  // One second of room, because some disks store times only in whole seconds.
  const fresh = existsSync(output) && newestIn(output) >= begun - 1000;
  const checks = [
    run.ended.status === 0 || [{ message: reasonFor(run.ended, run.log) }],
    errors.length === 0 || errors,
    fresh || [{ message: `no new file at ${output}, whatever the log says` }],
    !open || [{ file: open, message: 'ENABLE_RUNTIME_PIPELINE is set: never ship this build' }],
  ];
  sum.passed = checks.filter((check) => check === true).length;
  sum.failures = checks.filter((check) => check !== true).flat();
  return sum;
}

/** A macOS app or a web build is a folder, whose own time can be older than its files. */
function newestIn(path) {
  const own = statSync(path);
  if (!own.isDirectory()) return own.mtimeMs;
  return Math.max(own.mtimeMs, ...readdirSync(path).map((name) => newestIn(join(path, name))));
}

function programIn(path) {
  const folder = join(path, 'Contents', 'MacOS');
  return path.endsWith('.app') && existsSync(folder)
    ? join(folder, readdirSync(folder)[0])
    : path;
}

/** Starts the exported game twice, because the second start reads what the first one saved. */
function checkPlayer(context, { player, seconds }) {
  const sum = { what: 'Unity player', passed: 0, total: 0, failures: [], notRun: [] };
  const program = programIn(resolve(player));
  for (const number of [1, 2]) {
    sum.log = join(context.out, `player-${number}.log`);
    rmSync(sum.log, { force: true });
    const ended = start(program, ['-logFile', sum.log, '-smoke', String(seconds)], {
      cwd: dirname(program), seconds: seconds + 60,
    });
    const log = read(sum.log);
    const errors = readLog(log, { ...context, player: true });
    const late = ended.error?.code === 'ETIMEDOUT';
    if (ended.error && !late) {
      sum.notRun.push(`start ${number} ${reasonFor(ended, log)}`);
      break;
    }
    sum.total++;
    if (!log.includes('SMOKE START') && errors.length === 0 && (late || ended.status === 0)) {
      sum.total--;
      sum.notRun.push('no "SMOKE START" in the player log: the game has no smoke run');
      break;
    }
    if (ended.status === 0 && errors.length === 0 && log.includes('SMOKE PASS')) {
      sum.passed++;
      continue;
    }
    const verdict = log.match(/^SMOKE FAIL.*$/m)?.[0];
    const end = late ? `still running after ${seconds + 60} seconds`
      : `ended with code ${ended.status ?? ended.signal}`;
    sum.failures.push({ message: `start ${number}: ${verdict ?? end}` }, ...errors);
  }
  return sum;
}

// ---------- command line ----------

const wholeNumber = (text, name) => {
  if (!/^[1-9]\d*$/.test(text)) throw new Error(`--${name} needs a whole number above 0`);
  return Number(text);
};

function readArguments(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      mode: { type: 'string', default: 'all' },
      minimum: { type: 'string', default: '1' },
      filter: { type: 'string' },
      build: { type: 'string' },
      target: { type: 'string' },
      profile: { type: 'string' },
      player: { type: 'string' },
      seconds: { type: 'string', default: '60' },
      cli: { type: 'string', default: process.env.UNITY_CLI },
      timeout: { type: 'string', default: '1200' },
      allow: { type: 'string', multiple: true, default: [] },
      force: { type: 'boolean', default: false },
    },
  });
  if (positionals.length !== 1) throw new Error('name one project folder');
  if (!Object.hasOwn(MODES, values.mode)) throw new Error('--mode is edit, play or all');
  if (values.build && values.player) throw new Error('--build and --player are separate runs');
  if (values.build && !values.target === !values.profile) {
    throw new Error('--build needs either --target or --profile');
  }
  for (const name of ['minimum', 'seconds', 'timeout']) {
    values[name] = wholeNumber(values[name], name);
  }
  const project = resolve(positionals[0]);
  const version = read(join(project, 'ProjectSettings', 'ProjectVersion.txt'))
    .match(/^m_EditorVersion: (\S+)/m)?.[1];
  if (!version) throw new Error(`${project} is no Unity project: no ProjectVersion.txt`);
  return { ...values, project, version };
}

export function main(argv) {
  let options;
  try {
    options = readArguments(argv);
  } catch (error) {
    console.error(`NOT RUN  Unity  0/0\n${error.message}`);
    return 2;
  }
  const out = join(options.project, 'Logs', 'unity-check');
  mkdirSync(out, { recursive: true });
  rmSync(join(out, 'check-result.json'), { force: true });
  const { project, timeout, allow } = options;
  const context = { project, out, timeout, allow, cli: options.cli ?? findCli() };
  let sum;
  if (options.player) {
    sum = checkPlayer(context, options);
  } else if (!context.cli) {
    sum = {
      what: 'Unity', passed: 0, total: 0, log: out,
      notRun: ['Unity\'s command line tool was not found: pass --cli or set UNITY_CLI'],
    };
  } else {
    sum = options.build ? checkBuild(context, options) : checkTests(context, options);
  }
  // The smallest number of tests counts for a whole test run only.
  const minimum = sum.what === 'Unity tests' ? options.minimum : Math.min(1, sum.total);
  return report({
    ...sum, minimum, tool: 'unity-check', engine: 'Unity', engineVersion: options.version,
    project,
  }, out);
}

if (process.argv[1]
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
