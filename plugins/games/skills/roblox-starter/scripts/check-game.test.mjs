// Checks check-game.mjs and build-mark.mjs with stand-ins for the tools: every planted fault must
// fail in its own step, and a tool that is missing must never count as a pass.
//
// Start:  node --test check-game.test.mjs
// Needs:  Node 22 or later, no Roblox tools and no network. Writes one folder into the system's
//         temp folder and removes it.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { compare, writeMark } from './build-mark.mjs';
import { problemsIn, testsIn, treeFailures } from './check-game.mjs';

const SCRIPT = fileURLToPath(new URL('./check-game.mjs', import.meta.url));
const MARK_SCRIPT = fileURLToPath(new URL('./build-mark.mjs', import.meta.url));
const TOOLS = ['rojo', 'stylua', 'selene', 'luau-lsp', 'lune'];
const root = mkdtempSync(join(tmpdir(), 'check game \u00e4 '));
after(() => rmSync(root, { recursive: true, force: true }));

// Answers as the plan in STAND_IN says, and writes the file named after -o unless told not to.
const STAND_IN = `import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
const args = process.argv.slice(2);
const tool = basename(process.argv[1], '.mjs');
const isVersion = args[0] === '--version';
const plan = JSON.parse(process.env.STAND_IN);
const key = isVersion ? tool + ' --version' : [tool + ' ' + args[0], tool].find((k) => plan[k]);
const { status = 0, out = '', file = 'x' } = plan[key] ?? {};
const target = args[args.indexOf('-o') + 1];
if (args.includes('-o') && file !== null) writeFileSync(target, file);
if (out) console.log(out);
process.exitCode = status;
`;

let made = 0;
const folder = (name) => {
  made += 1;
  const path = join(root, `${name} ${made}`);
  mkdirSync(path);
  return path;
};

function write(base, files) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(base, name)), { recursive: true });
    writeFileSync(join(base, name), text);
  }
  return base;
}

const toolFolder = (names = TOOLS) => write(folder('tools'),
  Object.fromEntries(names.map((name) => [`${name}.mjs`, STAND_IN])));

const script = (name, file, children) => (
  { name, className: 'ModuleScript', filePaths: [file], children });
const treeOf = (...server) => ({
  name: 'T', className: 'DataModel', children: [
    { name: 'ServerScriptService', className: 'ServerScriptService', children: [
      { name: 'Server', className: 'Folder', children: server }] },
    { name: 'ReplicatedStorage', className: 'ReplicatedStorage', children: [
      { name: 'Shared', className: 'Folder', children: [script('Rules', 'src/shared/Rules.luau')] },
    ] }],
});
const SOUND_TREE = treeOf(
  script('Main', 'src/server/Main.luau'), script('Data', 'src/server/Data.luau'),
);
const SOUND_PLAN = {
  'rojo sourcemap': { file: JSON.stringify(SOUND_TREE) },
  lune: { out: 'ok    a.test: one\nok    a.test: two\nTESTS DONE 2/2' },
};
const SOUND = {
  'default.project.json': '{}',
  'globalTypes.d.luau': '',
  'src/server/Main.luau': 'local Data = require("./Data")\n',
  'src/server/Data.luau': 'return require("@game/ReplicatedStorage/Shared/Rules")\n',
  'src/shared/Rules.luau': 'return {}\n',
  'tests/run.luau': '',
};

function start({ plan = {}, files = {}, tools = toolFolder(), args = [], project } = {}) {
  const path = project ?? write(folder('game'), { ...SOUND, ...files });
  const env = { ...process.env, STAND_IN: JSON.stringify({ ...SOUND_PLAN, ...plan }) };
  const { status, stdout, stderr } = spawnSync(
    process.execPath, [SCRIPT, path, '--tools', tools, ...args], { encoding: 'utf8', env },
  );
  return { status, stdout, stderr, path };
}

test('a sound project passes and the result is saved', () => {
  const { status, stdout, path } = start({ args: ['--minimum', '2'] });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS {2}game \d+ {2}7\/7\nlog: /);
  const saved = JSON.parse(readFileSync(join(path, 'build', 'check-result.json'), 'utf8'));
  assert.equal(saved.verdict, 'PASS');
});

test('a planted fault in each step fails in that step', () => {
  const faults = {
    build: { 'rojo build': { status: 1, out: '[ERROR rojo] Unknown property Part.Anchorred' } },
    'build: rojo build wrote no place': { 'rojo build': { file: null } },
    tree: { 'rojo sourcemap': { status: 1, out: 'broken' } },
    format: { stylua: { status: 1, out: 'src/server/Main.luau' } },
    lint: { selene: { status: 1, out: 'src/a.luau:3:7: warning[unused_variable]: x is unused' } },
    types: { 'luau-lsp': { status: 1, out: '/x/src/a.luau [game/a](4,2): TypeError: wrong' } },
    'tests: a.test: two: 1 is not 2': {
      lune: { status: 1, out: 'ok    a.test: one\nFAIL  a.test: two: 1 is not 2\nTESTS DONE 1/2' },
    },
  };
  for (const [step, plan] of Object.entries(faults)) {
    const { status, stdout } = start({ plan });
    assert.equal(status, 1, stdout);
    const [verdict, first, ...rest] = stdout.trim().split('\n');
    assert.match(verdict, /^FAIL/);
    assert.ok(first.startsWith(step), `${step} expected, got ${first}`);
    assert.equal(rest.length, 1, `only ${step} may fail: ${stdout}`);
  }
});

test('each missing tool is NOT RUN, and so is one that does not start', () => {
  for (const tool of TOOLS) {
    const tools = toolFolder(TOOLS.filter((name) => name !== tool));
    const { status, stdout } = start({ tools });
    assert.equal(status, 2, stdout);
    assert.match(stdout, new RegExp(`^NOT RUN[\\s\\S]*not run: \\w+: ${tool} was not found`));
  }
  const { status, stdout } = start({ plan: { 'selene --version': { status: 1 } } });
  assert.equal(status, 2, stdout);
  assert.match(stdout, /not run: lint: selene does not start/);
});

test('missing or unreadable type definitions are NOT RUN', () => {
  const unreadable = start({
    plan: { 'luau-lsp': { out: '[ERROR] Failed to read definitions file x' } },
  });
  assert.equal(unreadable.status, 2, unreadable.stdout);
  const missing = start({ args: ['--definitions', 'nowhere.d.luau'] });
  assert.equal(missing.status, 2, missing.stdout);
  assert.match(missing.stdout, /not run: types: .*globalTypes\.None\.d\.luau as nowhere/);
});

test('no tests, too few tests and a run that broke off fail', () => {
  const none = start({ plan: { lune: { status: 1, out: 'TESTS DONE 0/0' } } });
  assert.equal(none.status, 1);
  assert.match(none.stdout, /tests: 0 tests ran, at least 1 expected/);
  const few = start({ args: ['--minimum', '3'] });
  assert.equal(few.status, 1);
  assert.match(few.stdout, /tests: 2 tests ran, at least 3 expected/);
  const broken = start({ plan: { lune: { out: 'ok    a.test: one' } } });
  assert.match(broken.stdout, /broke off before TESTS DONE/);
  const noFolder = start();
  rmSync(join(noFolder.path, 'tests'), { recursive: true });
  const again = start({ project: noFolder.path });
  assert.equal(again.status, 1);
  assert.match(again.stdout, /tests: 0 tests ran/);
});

test('a tool that hangs is stopped and fails', () => {
  const tools = toolFolder(TOOLS.filter((name) => name !== 'selene'));
  const hangs = "if (process.argv[2] !== '--version') setInterval(() => {}, 1000);";
  write(tools, { 'selene.mjs': hangs });
  const { status, stdout } = start({ tools, args: ['--limit', '2'] });
  assert.equal(status, 1, stdout);
  assert.match(stdout, /lint: selene .*ETIMEDOUT/);
});

test('the wrong folder and wrong options are NOT RUN', () => {
  const empty = start({ project: folder('empty') });
  assert.equal(empty.status, 2);
  assert.match(empty.stderr, /^NOT RUN[\s\S]*no default\.project\.json/);
  const noCode = start({ project: write(folder('bare'), { 'default.project.json': '{}' }) });
  assert.match(noCode.stderr, /no Luau files/);
  assert.match(start({ args: ['--minimum', '0'] }).stderr, /whole number/);
});

test('the tree shows what builds without a word and breaks in the game', () => {
  const read = (code) => (file) => (file === 'src/server/Main.luau' ? code : 'return {}');
  const messages = (code, tree = SOUND_TREE) => treeFailures(tree, read(code))
    .map(({ file, line, message }) => `${file}:${line ?? ''} ${message}`);
  assert.deepEqual(messages('require("./Data")\nrequire("../Server/Data")\n-- require("./Gone")\n'
    + '--[[ require("./Gone") ]]\nrequire("@game/ReplicatedStorage/Shared/Rules")'), []);
  assert.match(messages('\nrequire("../shared/Rules")')[0], /Main\.luau:2 .*finds no module/);
  assert.match(messages('require("@Shared/Rules")')[0], /finds no module/);
  const aliased = treeOf(script('Main', 'src/server/Main.luau'),
    script('.config', 'src/server/.config.luau'));
  assert.deepEqual(messages('require("@Shared/Rules")', aliased), []);
  const twins = treeOf(
    script('Data', 'src/server/Data.luau'), { name: 'Data', className: 'Folder' },
  );
  assert.match(messages('', twins)[0], /two children named Data/);
  const capital = treeOf(script('Shop', 'src/server/Shop/Init.luau'));
  assert.match(messages('', capital)[0], /init in small letters/);
});

test('output without places keeps its first words', () => {
  assert.deepEqual(problemsIn('\n[INFO] hello\nno such file\n', 'rojo ended with code 1'),
    [{ message: 'rojo ended with code 1: no such file' }]);
  assert.equal(testsIn('ok    a: b\nTESTS DONE 2/2').failures.length, 1);
});

test('the mark tells an old build and changed files apart from the current ones', async () => {
  const project = write(folder('marked'), SOUND);
  const first = writeMark(project);
  await sleep(5); // the mark counts milliseconds
  assert.equal(compare(project, `  21:14:03  BUILD ${first}  -  Server`)[0], 'PASS');
  const second = writeMark(project);
  assert.notEqual(first, second, 'two builds need different marks');
  assert.equal(first.split(' ')[0], second.split(' ')[0], 'the same code has one fingerprint');
  assert.match(compare(project, `BUILD ${first}`).join(), /^FAIL,Studio runs build/);
  write(project, { 'src/shared/Rules.luau': 'return {}\r\n' });
  assert.equal(compare(project, `BUILD ${second}`)[0], 'PASS', 'line endings do not count');
  write(project, { 'src/shared/Rules.luau': 'return { 1 }\n' });
  assert.match(compare(project, `BUILD ${second}`).join(), /^FAIL,src has changed/);
  assert.equal(compare(project, 'BUILD without a mark')[0], 'NOT RUN');
  const { status, stdout } = spawnSync(process.execPath,
    [MARK_SCRIPT, project, '--seen', `BUILD ${first}`], { encoding: 'utf8' });
  assert.equal(status, 1, stdout);
});
