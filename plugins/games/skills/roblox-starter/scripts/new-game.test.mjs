// Checks new-game.mjs: what it writes, what it refuses, and with the real tools whether the project
// is clean and whether its own tests notice a broken module. Without the tools those are skipped.
//
// Start:  node --test new-game.test.mjs
// Needs:  Node 22 or later. For the part with real tools: rojo, stylua, selene, luau-lsp and lune
//         in the folder ROBLOX_TOOLS, or installed by Rokit in any version. Writes one folder into
//         the system's temp folder and removes it.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { filesBelow } from './build-mark.mjs';
import { slugOf } from './new-game.mjs';

const SCRIPT = fileURLToPath(new URL('./new-game.mjs', import.meta.url));
const SUBSET = fileURLToPath(new URL('./fixtures/roblox-subset.d.luau', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'new game \u00e4 '));
after(() => rmSync(root, { recursive: true, force: true }));

const node = (...args) => spawnSync(process.execPath, args, { encoding: 'utf8' });
const generate = (folder, ...args) => node(SCRIPT, folder, ...args);

// ------------------------------------------------------------------------------- the generator

test('a new folder gets the whole project with its name in it', () => {
  const folder = join(root, 'Tower Friends');
  const { status, stdout } = generate(folder);
  assert.equal(status, 0, stdout);
  const files = filesBelow(folder);
  const expected = ['CLAUDE.md', '.gitignore', '.github/workflows/ci.yml', 'rokit.toml',
    'src/server/PlayerData.luau', 'tests/run.luau', 'tools/check-game.mjs', 'build/BuildMark.txt'];
  for (const name of expected) {
    assert.ok(files.includes(name), `${name} is missing`);
  }
  assert.ok(!files.includes('CLAUDE.template.md'));
  const text = files.map((name) => readFileSync(join(folder, name), 'utf8')).join('\n');
  assert.doesNotMatch(text, /\{\{/);
  const project = JSON.parse(readFileSync(join(folder, 'default.project.json'), 'utf8'));
  assert.equal(project.name, 'Tower Friends');
  assert.match(text, /name = "game\/tower-friends"/);
  const { $properties, ...map } = project.tree.Workspace;
  assert.equal($properties.StreamingEnabled, true);
  assert.equal(map.$ignoreUnknownInstances, true, 'or a sync deletes the map built in Studio');
});

test('a folder that holds anything is refused and stays as it is', () => {
  const folder = join(root, 'mine');
  mkdirSync(folder);
  writeFileSync(join(folder, 'notes.txt'), 'mine');
  const { status, stderr } = generate(folder);
  assert.equal(status, 2);
  assert.match(stderr, /^NOT RUN[\s\S]*already holds notes\.txt/);
  assert.deepEqual(readdirSync(folder), ['notes.txt']);
  assert.equal(generate(join(folder, 'notes.txt')).status, 2, 'a file is no folder');
});

test('a second run refuses and changes nothing', () => {
  const folder = join(root, 'twice');
  generate(folder);
  writeFileSync(join(folder, 'CLAUDE.md'), 'my own rules');
  const mark = readFileSync(join(folder, 'build', 'BuildMark.txt'), 'utf8');
  assert.equal(generate(folder).status, 2);
  assert.equal(readFileSync(join(folder, 'CLAUDE.md'), 'utf8'), 'my own rules');
  assert.equal(readFileSync(join(folder, 'build', 'BuildMark.txt'), 'utf8'), mark);
});

test('an empty repository is fine, and names that break files are not', () => {
  const folder = join(root, 'repo');
  mkdirSync(join(folder, '.git'), { recursive: true });
  assert.equal(generate(folder).status, 0);
  for (const name of ['a "b"', 'a\\b', '{{GAME}}', ' ']) {
    const target = join(root, 'never');
    assert.equal(generate(target, '--name', name).status, 2, name);
    assert.ok(!existsSync(target), `${name} left a folder behind`);
  }
  assert.equal(node(SCRIPT).status, 2, 'without a folder');
  assert.equal(slugOf('Gl\u00fccks-Turm 2!'), 'glucks-turm-2');
  assert.equal(slugOf('\u5854'), 'game');
});

// --------------------------------------------------------------------------- with the real tools

/** One folder with every tool, or null. Rokit's own stand-ins only start inside a project. */
function realTools() {
  if (process.env.ROBLOX_TOOLS) return process.env.ROBLOX_TOOLS;
  const storage = join(homedir(), '.rokit', 'tool-storage');
  if (!existsSync(storage)) return null;
  const files = filesBelow(storage);
  const folder = join(root, 'tools');
  mkdirSync(folder);
  for (const tool of ['rojo', 'stylua', 'selene', 'luau-lsp', 'lune']) {
    const newest = files.filter((file) => basename(file).replace(/\.exe$/, '') === tool)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
    if (!newest) return null;
    // Windows allows links only to some accounts.
    const place = process.platform === 'win32' ? copyFileSync : symlinkSync;
    place(join(storage, newest), join(folder, basename(newest)));
  }
  return folder;
}

/** What the template pins must be what the sources say was run, not merely the newest release. */
test('the pinned tools are the ones that were tried', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const ran = read('../SOURCES.md').split('## What was run')[1].split('\n\n')[1];
  const pins = [...read('../assets/template/rokit.toml').matchAll(/^(\S+) = ".+@(.+)"$/gm)];
  assert.equal(pins.length, 6);
  for (const [, tool, version] of pins) {
    assert.ok(ran.includes(version), `${tool} ${version} was not tried`);
  }
});

const tools = realTools();
const real = { skip: tools ? false : 'the Roblox tools are not installed' };

function project(name) {
  const folder = join(root, name);
  generate(folder);
  writeFileSync(join(folder, 'globalTypes.d.luau'), readFileSync(SUBSET));
  return folder;
}

const check = (folder) => node(
  join(folder, 'tools', 'check-game.mjs'), folder, '--tools', tools, '--minimum', '34',
);

/** Changes one place of a file, runs `work` and puts the file back. */
function withFault(folder, [file, from, to], work) {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  assert.equal(text.split(from).length, 2, `"${from}" must occur once in ${file}`);
  writeFileSync(path, text.replace(from, () => to));
  try {
    work();
  } finally {
    writeFileSync(path, text);
  }
}

test('the new project passes its own check, and each real tool can fail', real, () => {
  const folder = project('real');
  const clean = check(folder);
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  const main = 'src/server/Main.server.luau';
  const ready = 'print("SERVER READY")';
  const faults = {
    'build:': ['src/inputs/MenuContext.model.json', '"Type": "Bool"', '"Typ": "Bool"'],
    'tree:': [main, 'require("./Purchases")', 'require("../server/Purchases")'],
    'format:': [main, ready, `  ${ready}`],
    'lint:': [main, ready, `${ready}\nlocal unused = 1`],
    'types:': [main, ready, `${ready}\nlocal count: number = "a"\nprint(count)`],
    'tests:': ['tests/rules.test.luau', '"the third request"', '"the third request", error("x")'],
  };
  for (const [step, fault] of Object.entries(faults)) {
    withFault(folder, fault, () => {
      const { status, stdout } = check(folder);
      assert.equal(status, 1, `${step} ${stdout}`);
      assert.ok(stdout.split('\n').some((line) => line.startsWith(step)), `${step} ${stdout}`);
    });
  }
});

test('the tree check finds twins that Rojo builds without a word', real, () => {
  const folder = project('twins');
  mkdirSync(join(folder, 'src', 'server', 'Purchases'));
  writeFileSync(join(folder, 'src', 'server', 'Purchases', 'List.luau'), '--!strict\nreturn {}\n');
  const { status, stdout } = check(folder);
  assert.equal(status, 1, stdout);
  assert.match(stdout, /tree: .*Server has two children named Purchases/);
  assert.doesNotMatch(stdout, /^build:/m);
});

// What is broken on purpose, and the test of the project that must notice it.
const DATA = 'src/server/PlayerData.luau';
const BOUGHT = 'src/server/Purchases.luau';
const BROKEN = [
  ['a second server waits', [DATA, 'locked = owner ~= nil', 'locked = false']],
  ['data from a newer version', [DATA, '(stored.version or 0) > VERSION', 'false']],
  ['a load whose answer is lost', [DATA, 'task.spawn(unlock, session)', '']],
  ['saves on leave', [DATA, 'if released then {} else newLock(session)', 'newLock(session)']],
  ['saves every minute', [DATA, 'task.spawn(autosave, session)', '']],
  ['a shutdown saves everyone', [DATA, 'while next(sessions) do', 'while false do']],
  ['a server that lost its lock', [DATA, 'ours = lockOf(info) == session.lockId', 'ours = true']],
  ['a player who leaves while loading', [DATA, 'if session.leaving then\n\t\tclose(session)',
    'if false then\n\t\tclose(session)']],
  ['fields added later', [DATA, 'fillMissing(data, defaults())', '']],
  ['the same receipt twice', [BOUGHT, 'if not table.find(data.receipts, receipt.PurchaseId) then',
    'do']],
  ['a failed save is not reported', [BOUGHT, 'if PlayerData.save(player) then',
    'if PlayerData.save(player) or true then']],
  ['nothing is granted on data', [BOUGHT, 'or not PlayerData.waitForLoad(player)', '']],
  ['the server starts everything', ['src/server/Main.server.luau', 'Purchases.start()', '']],
  ['the rate limit allows', ['src/shared/RateLimit.luau', 'bucket.left -= 1', '']],
  ['settings that are not a number', ['src/shared/Settings.luau', 'if wanted == wanted then',
    'if true then']],
  ['too many messages', ['src/server/SettingsSync.luau', 'not limit:allow(player, os.clock())',
    'false']],
  ['every onboarding step', ['src/server/Onboarding.luau', 'steps[step] = true', '']],
  ['Reduce Motion stops', ['src/client/Preferences.luau',
    'current.shake and not Preferences.hasReducedMotion()', 'current.shake']],
  ['saved settings that arrive late', ['src/client/Preferences.luau', 'if not hasUnsent then',
    'do']],
];

test('the tests of the project notice each module that is broken on purpose', real, () => {
  const folder = project('broken');
  const program = [join(tools, 'lune'), join(tools, 'lune.exe')].find((file) => existsSync(file));
  for (const [name, fault] of BROKEN) {
    withFault(folder, fault, () => {
      const { stdout, status } = spawnSync(program, ['run', 'tests/run'],
        { cwd: folder, encoding: 'utf8', timeout: 20_000 });
      assert.equal(status, 1, `nothing noticed: ${name}`);
      assert.match(stdout, new RegExp(`^FAIL {2}\\S+ ${name}`, 'm'), stdout);
    });
  }
});
