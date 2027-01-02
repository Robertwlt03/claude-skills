// Checks a Roblox project on the disk in one go: build, the tree of objects it makes, format, lint,
// types and tests. A tool that is missing is NOT RUN and never a pass; zero tests is a failure.
//
// Start:  node check-game.mjs [project folder] [options], list: node check-game.mjs --help
// Needs:  Node 22 or later and the tools that rokit.toml pins. Starts only those. Writes only to
//         <project>/build. Nothing here runs Roblox: a playtest in Studio stays necessary.

import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, join, resolve } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { filesBelow, isStarted, writeMark } from './build-mark.mjs';

const HELP = `node check-game.mjs [project folder] [options]
  --minimum <n>         fewest tests that count as a pass (default 1)
  --tools <folder>      take the tools from here only; else ROBLOX_TOOLS, PATH and ~/.rokit/bin
  --definitions <file>  Roblox's type definitions (default globalTypes.d.luau in the project)
  --limit <seconds>     longest time for one tool (default 120)`;

const EXIT = { PASS: 0, FAIL: 1, 'NOT RUN': 2 };
const MAX_LINES = 18;
const DEFINITIONS = 'https://luau-lsp.pages.dev/type-definitions/globalTypes.None.d.luau';

// ------------------------------------------------------------------------------------- the tools

/** The path of a tool, or null. A named folder is the only place then: no silent replacement. */
export function findTool(name, folder, env = process.env) {
  const only = folder ?? env.ROBLOX_TOOLS;
  const folders = only ? [resolve(only)]
    : [...(env.PATH ?? env.Path ?? '').split(delimiter), join(homedir(), '.rokit', 'bin')];
  return folders.filter(Boolean)
    .flatMap((each) => [name, `${name}.exe`, `${name}.mjs`].map((file) => join(each, file)))
    .find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
}

/** Runs a program without a shell. A .mjs file is started with Node: the tests use stand-ins. */
function run(program, args, { cwd, seconds }) {
  const [command, all] = program.endsWith('.mjs')
    ? [process.execPath, [program, ...args]] : [program, args];
  const { status, stdout, stderr, error } = spawnSync(command, all, {
    cwd, encoding: 'utf8', timeout: seconds * 1000, maxBuffer: 64 * 1024 * 1024,
  });
  const output = `${stdout ?? ''}${stderr ?? ''}`;
  return { ok: status === 0, output, problem: error?.message ?? `ended with code ${status}` };
}

// ------------------------------------------ the tree of objects, which the disk does not show

/** Every object of a Rojo sourcemap with its parent. */
function objectsOf(root) {
  const found = [];
  const visit = (node, parent) => {
    const object = { ...node, parent, file: node.filePaths?.find((path) => /\.luau?$/.test(path)) };
    found.push(object);
    object.children = (node.children ?? []).map((child) => visit(child, object));
    return object;
  };
  visit(root, null);
  return found;
}

const childOf = (object, name) => object?.children.find((child) => child.name === name);

/** The object a path such as "./Data" means for this script, or null when there is none. */
function target(script, path, root) {
  const [start, ...rest] = path.split('/');
  const starts = {
    '.': script.parent, '..': script.parent?.parent, '@self': script, '@game': root,
  };
  const step = (object, name) => (name === '..' ? object?.parent : childOf(object, name));
  return rest.reduce(step, starts[start]) ?? null;
}

function requireFailures(script, text, root, hasAliases) {
  const code = text.replace(/--\[(=*)\[[\s\S]*?]\1]/g, (part) => part.replace(/[^\n]/g, ''))
    .replace(/--.*$/gm, '');
  return [...code.matchAll(/\brequire\s*\(?\s*["']([^"']+)["']/g)].flatMap((match) => {
    const [, path] = match;
    const line = code.slice(0, match.index).split('\n').length;
    const isAlias = path.startsWith('@') && !/^@(self|game)\//.test(path);
    if (isAlias && hasAliases) return [];
    const reached = isAlias ? null : target(script, path, root);
    if (reached?.className === 'ModuleScript') return [];
    return [{ file: script.file, line, message: `require("${path}") finds no module in the game` }];
  });
}

/** What builds without a word and still breaks in the game. */
export function treeFailures(sourcemap, read) {
  const objects = objectsOf(sourcemap);
  const [root] = objects;
  const scripts = objects.filter(({ file }) => file);
  const hasAliases = scripts.some(({ name }) => name === '.config');
  const twins = objects.flatMap(({ name: parent, children }) => children
    .filter(({ name }, index) => children.findIndex((each) => each.name === name) !== index)
    .map(({ name, filePaths }) => ({
      file: filePaths?.[0],
      message: `${parent} has two children named ${name}: a script finds only one of them`,
    })));
  const isInit = (file, flags) => new RegExp('(^|/)init\\.', flags).test(file);
  const capitals = scripts.filter(({ file }) => isInit(file, 'i') && !isInit(file))
    .map(({ file }) => ({
      file, message: 'write init in small letters, or the script exists twice',
    }));
  const requires = scripts.filter(({ file }) => file.startsWith('src/'))
    .flatMap((script) => requireFailures(script, read(script.file), root, hasAliases));
  return [...twins, ...capitals, ...requires];
}

// ---------------------------------------------------------------------------- reading the output

/** The lines of a tool that name a place in a file, or its first words when there are none. */
export function problemsIn(output, fallback) {
  const lines = output.replace(/\u001b\[[\d;]*m/g, '').split(/\r?\n/).map((line) => line.trim());
  const place = /^(.+?\.luau?)(?: \[[^\]]*])?[:(](\d+)[:,]\d+\)?:? (.+)$/;
  const placed = lines.map((line) => place.exec(line)).filter(Boolean).map((found) => ({
    file: found[1].replaceAll('\\', '/').replace(/^.*\/(?=(src|tests)\/)/, ''),
    line: Number(found[2]),
    message: found[3],
  }));
  if (placed.length > 0) return placed;
  const words = lines.filter((line) => line && !/^\[?(INFO|WARN)/.test(line)).slice(0, 3);
  return [{ message: [fallback, ...words].join(': ') }];
}

/** Reads the output of tests/run.luau. Without its last line the run broke off. */
export function testsIn(output) {
  const good = output.match(/^ok {4}\S/gm)?.length ?? 0;
  const failures = [...output.matchAll(/^FAIL {2}(.+)$/gm)].map(([, text]) => ({ message: text }));
  const end = /^TESTS DONE (\d+)\/(\d+)$/m.exec(output);
  const total = good + failures.length;
  if (!end) failures.push({ message: 'the tests broke off before TESTS DONE' });
  else if (Number(end[1]) !== good || Number(end[2]) !== total) {
    failures.push({ message: `${total} tests printed, TESTS DONE says ${end[1]}/${end[2]}` });
  }
  return { passed: good, total, failures };
}

// ------------------------------------------------------------------------------------- the steps

/** Each step returns failures, or notRun with the reason. `use` starts a tool. */
const STEPS = [
  ['build', ['rojo'], ({ project, use }) => {
    const place = join(project, 'build', 'game.rbxl');
    rmSync(place, { force: true }); // an old place must never count as a new one
    writeMark(project);
    const { ok, output, problem } = use('rojo', ['build', 'default.project.json', '-o', place]);
    if (!ok) return { failures: problemsIn(output, `rojo build ${problem}`) };
    const isThere = existsSync(place) && statSync(place).size > 0;
    return { failures: isThere ? [] : [{ message: 'rojo build wrote no place' }] };
  }],
  ['tree', ['rojo'], ({ project, use }) => {
    const map = join(project, 'build', 'sourcemap.json');
    rmSync(map, { force: true });
    const { ok, output, problem } = use('rojo', ['sourcemap', 'default.project.json',
      '--include-non-scripts', '-o', map]);
    if (!ok || !existsSync(map)) {
      return { failures: problemsIn(output, `rojo sourcemap ${problem}`) };
    }
    const sourcemap = JSON.parse(readFileSync(map, 'utf8').replaceAll('\\\\', '/'));
    const read = (file) => readFileSync(join(project, file), 'utf8');
    return { failures: treeFailures(sourcemap, read) };
  }],
  ['format', ['stylua'], ({ use, folders }) => {
    const { ok, output } = use('stylua', ['--check', '--output-format=summary', ...folders]);
    return { failures: ok ? [] : problemsIn(output, 'run "stylua src tests"') };
  }],
  ['lint', ['selene'], ({ use, folders }) => {
    const { ok, output, problem } = use('selene', ['--display-style=quiet', ...folders]);
    return { failures: ok ? [] : problemsIn(output, `selene ${problem}`) };
  }],
  ['types', ['rojo', 'luau-lsp'], ({ project, use, options }) => {
    const definitions = resolve(project, options.definitions);
    if (!existsSync(definitions)) {
      return { notRun: `Roblox's type definitions are missing: save ${DEFINITIONS} as `
        + `${basename(definitions)} in the project` };
    }
    const { ok, output, problem } = use('luau-lsp', ['analyze',
      '--flag:LuauSolverV2=true', // the new solver, which older versions leave off
      `--definitions:@roblox=${definitions}`, '--sourcemap=build/sourcemap.json', 'src']);
    const isBlind = /Failed to read definitions|No definitions file/.test(output);
    if (isBlind) return { notRun: 'luau-lsp could not read the type definitions' };
    return { failures: ok ? [] : problemsIn(output, `luau-lsp ${problem}`) };
  }],
  ['tests', ['lune'], ({ project, use }) => {
    if (!existsSync(join(project, 'tests', 'run.luau'))) {
      return { failures: [], tests: { passed: 0, total: 0 } };
    }
    const { ok, output, problem } = use('lune', ['run', 'tests/run']);
    const { failures, ...tests } = testsIn(output);
    if (!ok && failures.length === 0) failures.push({ message: `lune ${problem}` });
    return { failures, tests };
  }],
];

function say({ name, passed, total, failures, notRun, log }) {
  let verdict = notRun.length > 0 ? 'NOT RUN' : 'PASS';
  if (failures.length > 0) verdict = 'FAIL';
  const shown = [
    ...failures.map(({ step, file, line, message }) => (
      `${step}: ${file ? `${[file, line].filter(Boolean).join(':')} ` : ''}${message}`)),
    ...notRun.map(({ step, message }) => `not run: ${step}: ${message}`),
  ];
  const lines = shown.slice(0, MAX_LINES);
  if (shown.length > MAX_LINES) {
    lines[MAX_LINES - 1] = `and ${shown.length - MAX_LINES + 1} more, see the log`;
  }
  console.log([`${verdict}  ${name}  ${passed}/${total}`, ...lines, `log: ${log}`].join('\n'));
  return verdict;
}

export function check(project, options) {
  const folder = join(project, 'build');
  mkdirSync(folder, { recursive: true });
  const log = join(folder, 'check-game.log');
  const saved = join(folder, 'check-result.json');
  rmSync(saved, { force: true });
  writeFileSync(log, '');

  const use = (tool, args) => {
    const limits = { cwd: project, seconds: options.limit };
    const result = run(findTool(tool, options.tools), args, limits);
    writeFileSync(log, `===== ${tool} ${args.join(' ')}\n${result.output}\n`, { flag: 'a' });
    return result;
  };
  // Rokit puts a stand-in for every tool on the PATH, also for one that is not installed.
  const missing = (tool) => {
    if (!findTool(tool, options.tools)) return `${tool} was not found: run "rokit install"`;
    return use(tool, ['--version']).ok ? null : `${tool} does not start: run "rokit install"`;
  };

  const folders = ['src', 'tests'].filter((name) => existsSync(join(project, name)));
  const absent = new Map(STEPS.flatMap(([, tools]) => tools).map((tool) => [tool, null]));
  for (const tool of absent.keys()) absent.set(tool, missing(tool));
  const failures = [];
  const notRun = [];
  let passed = 0;
  let total = 0;
  for (const [step, tools, work] of STEPS) {
    const reason = tools.map((tool) => absent.get(tool)).find(Boolean);
    const result = reason ? { notRun: reason } : work({ project, use, options, folders });
    const counts = result.tests ?? { passed: result.failures?.length === 0 ? 1 : 0, total: 1 };
    passed += counts.passed;
    total += counts.total;
    failures.push(...(result.failures ?? []).map((failure) => ({ step, ...failure })));
    if (result.notRun) notRun.push({ step, message: result.notRun });
    if (result.tests && counts.total < options.minimum) {
      const message = `${counts.total} tests ran, at least ${options.minimum} expected`;
      failures.push({ step, message });
    }
  }
  const name = basename(project);
  const verdict = say({ name, passed, total, failures, notRun, log });
  writeFileSync(saved, `${JSON.stringify({
    tool: 'check-game', engine: 'Roblox', engineVersion: 'none: nothing ran in Roblox', verdict,
    passed, total, minimum: options.minimum, failures, notRun, log,
  }, null, 2)}\n`);
  return EXIT[verdict];
}

function main(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      minimum: { type: 'string', default: '1' }, limit: { type: 'string', default: '120' },
      tools: { type: 'string' }, help: { type: 'boolean' },
      definitions: { type: 'string', default: 'globalTypes.d.luau' },
    },
  });
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const options = { ...values, minimum: Number(values.minimum), limit: Number(values.limit) };
  if (!Number.isInteger(options.minimum) || options.minimum < 1) {
    throw new Error('--minimum needs a whole number from 1');
  }
  if (!(options.limit > 0)) throw new Error('--limit needs seconds above 0');
  const project = resolve(positionals[0] ?? '.');
  if (!existsSync(join(project, 'default.project.json'))) {
    throw new Error(`no default.project.json in ${project}`);
  }
  const source = join(project, 'src');
  if (!existsSync(source) || !filesBelow(source).some((name) => /\.luau?$/.test(name))) {
    throw new Error(`no Luau files in ${source}`);
  }
  return check(project, options);
}

if (isStarted(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  check-game\n${error.message}`);
    process.exitCode = EXIT['NOT RUN'];
  }
}
