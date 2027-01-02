// Start: node --test "<this folder>/doctor.test.mjs"
// The computers here are simulated, so Windows is tested on any system.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  examine, findGodot, findProgram, judge, judgePort, lines, PROGRAMS, WORK,
} from './doctor.mjs';
import { compareVersions, readProject } from './project-version.mjs';
import { canLink, powershellProblems, temporaryFolder } from './test-tools.mjs';

const SCRIPT = fileURLToPath(new URL('./doctor.mjs', import.meta.url));
const FIRST_STEP = fileURLToPath(new URL('./first-step.ps1', import.meta.url));
const root = temporaryFolder();
const TOOLS = 'C:\\Tools';
const VSWHERE = 'C:\\Program Files (x86)\\Microsoft Visual Studio\\Installer\\vswhere.exe';
const STUDIO = 'C:\\VS\\2026';

const HARDWARE = {
  system: 'windows', systemVersion: 'Microsoft Windows 11 Pro build 26200',
  cpu: { name: 'AMD Ryzen 7', cores: 8, threads: 16 }, ramGB: 64,
  gpus: [{ name: 'NVIDIA GeForce RTX 4070', vramGB: 12 }],
  drives: [{ name: 'C:', fileSystem: 'NTFS', sizeGB: 1862, freeGB: 900 }],
  disks: ['SSD NVMe'], longPaths: true,
};
const ANSWERS = {
  git: 'git version 2.56.1.windows.2', lfs: 'git-lfs/3.8.1 (GitHub; windows amd64)',
  gh: 'gh version 2.108.0 (2026-12-01)', claude: '2.1.356 (Claude Code)',
  pwsh: 'PowerShell 7.7.1', py: 'Python 3.14.11', ffmpeg: 'ffmpeg version 9.1-full_build',
  godot_console: '4.8.stable.official.abc', blender: 'Blender 5.3.1',
};

/** A simulated Windows PC with everything on it; `changes` breaks it. */
function windowsPC({ answers = {}, hardware = {}, files = [], folders = {}, filter = true,
  env = {}, calls = [] } = {}) {
  const say = { ...ANSWERS, ...answers };
  const present = new Set([...Object.keys(say).filter((name) => say[name] !== null)
    .map((name) => `${TOOLS}\\${name}.exe`), ...files]);
  return {
    platform: 'win32', release: '10.0.26200', nodeVersion: '26.15.1', home: 'C:\\Users\\secretname',
    env: { PATH: `${TOOLS};relative;`, ...env },
    exists: (file) => present.has(file),
    list: (folder) => folders[folder] ?? [],
    run(file, args) {
      calls.push([file, ...args]);
      if (file.endsWith('powershell.exe')) {
        return hardware === null ? { ok: false, text: 'blocked' }
          : { ok: true, text: JSON.stringify({ ...HARDWARE, ...hardware }) };
      }
      if (file === VSWHERE) {
        return { ok: true, text: JSON.stringify(
          [{ installationPath: STUDIO, installationVersion: '18.13.2' }]) };
      }
      if (args[0] === 'config') return { ok: filter, text: '' };
      const name = args[0] === 'lfs' ? 'lfs' : path.win32.basename(file, '.exe');
      return say[name] ? { ok: true, text: say[name] } : { ok: false, text: 'not found' };
    },
  };
}

const check = (changes, work = []) => judge(examine(windowsPC(changes), work), work);
const has = (texts, part) => assert.ok(texts.some((text) => text.includes(part)),
  `"${part}" is missing in ${JSON.stringify(texts)}`);

test('compares versions by number, not by letter', () => {
  assert.equal(compareVersions('2.9', '2.50.1'), -1);
  assert.equal(compareVersions('5.3.1', '5.3'), 1);
  assert.equal(compareVersions('22', '22.0.0'), 0);
});

test('a complete PC passes', () => {
  const result = check({}, ['godot', 'blender']);
  assert.equal(result.verdict, 'PASS', JSON.stringify(result));
  assert.equal(result.passed, result.total);
});

test('finds a missing and a too old program', () => {
  const missing = check({ answers: { git: null } });
  assert.equal(missing.verdict, 'FAIL');
  has(missing.failures, 'missing  git  (winget id Git.Git)');
  has(missing.failures, 'missing  git-lfs');
  const old = check({ answers: { git: 'git version 2.44.0.windows.1' } });
  assert.equal(old.verdict, 'FAIL');
  has(old.failures, 'too old  git 2.44.0');
});

test('Git LFS without its filter fails', () => {
  has(check({ filter: false }).failures, 'not set up  git-lfs');
});

test('a useful program that is missing is a note, no failure', () => {
  const result = check({ answers: { ffmpeg: null } });
  assert.equal(result.verdict, 'PASS');
  has(result.notes, 'missing  ffmpeg');
});

test('an older engine is a note, an unknown newer one is fine', () => {
  const older = check({ answers: { godot_console: '4.6.2.stable' } }, ['godot']);
  assert.equal(older.verdict, 'PASS');
  has(older.notes, 'godot 4.6.2 is older than 4.8');
  const newer = check({ answers: { godot_console: '5.0.stable' } }, ['godot']);
  assert.deepEqual([newer.verdict, newer.notes], ['PASS', []]);
});

test('what cannot be read is never a pass', () => {
  const blocked = check({ hardware: null }, ['unity']);
  assert.notEqual(blocked.verdict, 'PASS');
  has(blocked.unknown, 'memory could not be read');
  const card = { gpus: [{ name: 'Some card', vramGB: null }] };
  const unread = check({ hardware: card, answers: {} }, ['blender']);
  assert.equal(unread.verdict, 'NOT RUN');
  has(unread.unknown, 'graphics memory could not be read');
});

test('too little memory, graphics memory and disk fail', () => {
  const small = {
    ramGB: 16, gpus: [{ name: 'Small', vramGB: 4 }], disks: ['HDD SATA'],
    drives: [{ name: 'C:', freeGB: 60, sizeGB: 250 }],
  };
  const { verdict, failures } = check({ hardware: small }, ['unreal']);
  assert.equal(verdict, 'FAIL');
  for (const part of ['memory 16 GB', 'graphics memory 4 GB', 'disk space on C: 60 GB',
    'C: is no SSD']) {
    has(failures, part);
  }
});

const SYSTEM = { name: 'C:', system: true, bus: 'NVMe', media: 'SSD', sizeGB: 900, freeGB: 5 };
const INSIDE = { name: 'D:', bus: 'SATA', media: 'SSD', sizeGB: 1000, freeGB: 900 };
const STICK = { name: 'E:', bus: 'USB', media: 'HDD', sizeGB: 1000, freeGB: 900 };
/** The judgment of the drives alone, for Unreal. */
const placed = (drives, drive, disks = ['SSD NVMe', 'HDD USB']) => {
  const { failures, unknown, notes, place } = judge(
    examine(windowsPC({ hardware: { drives, disks } }), ['unreal']), ['unreal'], { drive });
  const about = (texts) => texts.filter((text) => /disk|drive|SSD/.test(text));
  return { failures: about(failures), unknown: about(unknown), notes: about(notes), place };
};

test('a full system drive fails beside an empty USB drive, also from an older saved file', () => {
  const old = ({ name, sizeGB, freeGB }) => ({ name, sizeGB, freeGB });
  for (const drives of [[SYSTEM, STICK], [old(SYSTEM), old(STICK)]]) {
    const { failures, place } = placed(drives);
    assert.deepEqual(failures,
      ['too small  free disk space on C: 5 GB, unreal wants 250 GB or more']);
    assert.deepEqual(place, ['judged: drive C: for the system, engine and game']);
  }
});

test('a drive named for the engine is judged beside the system drive', () => {
  const roomy = { ...SYSTEM, freeGB: 60 };
  const good = placed([roomy, INSIDE], 'D:');
  assert.deepEqual([good.failures, good.unknown, good.notes], [[], [], []]);
  assert.deepEqual(good.place, ['judged: drive D: for engine and game, C: for the system']);
  has(placed([SYSTEM, INSIDE], 'D:').failures, 'free disk space on C: 5 GB, Windows wants 20');
  has(placed([roomy, { ...INSIDE, freeGB: 40 }], 'D:').failures, 'on D: 40 GB');
  has(placed([roomy, { ...INSIDE, media: 'HDD' }], 'D:').failures, 'D: is no SSD');
  has(placed([roomy, { ...INSIDE, media: 'Unspecified' }], 'D:').unknown, 'D: is an SSD');
});

test('an external, unknown or missing drive is no place for an engine', () => {
  const roomy = { ...SYSTEM, freeGB: 600 };
  has(placed([roomy, STICK], 'E:').failures, 'E: is external (USB)');
  has(placed([roomy, { ...INSIDE, bus: '' }], 'D:').unknown, 'D: is an external drive');
  has(placed([roomy], 'X:').failures, 'no drive X:');
  has(placed([STICK, INSIDE]).unknown, 'system drive could not be read');
});

test('names another large drive only if it is inside the computer', () => {
  has(placed([SYSTEM, STICK, INSIDE]).failures, 'check again with --drive D:');
  assert.ok(!placed([SYSTEM, STICK]).failures.some((text) => text.includes('E:')));
});

test('the larger of two graphics cards counts', () => {
  const gpus = [{ name: 'Inside', vramGB: 0.5 }, { name: 'Card', vramGB: 12 }];
  assert.equal(check({ hardware: { gpus } }, ['blender']).verdict, 'PASS');
});

test('asks the NVIDIA tool about the one card Windows could not read', () => {
  const gpus = [{ name: 'Inside', vramGB: 0.5 }, { name: 'RTX 4070', vramGB: null }];
  const answers = { 'nvidia-smi': 'RTX 4070, 12282' };
  assert.equal(check({ hardware: { gpus } }, ['blender']).verdict, 'NOT RUN');
  assert.equal(check({ hardware: { gpus }, answers }, ['blender']).verdict, 'PASS');
});

test('a program named in the environment is found', () => {
  const file = 'E:\\Engines\\godot_console.exe';
  const result = check({ answers: { godot_console: '4.8.stable' }, files: [file],
    env: { PATH: '', GODOT_BIN: file } }, ['godot']);
  assert.ok(!result.failures.some((text) => text.includes('godot')), JSON.stringify(result));
});

test('Unreal needs toolset 14.50 in Visual Studio 2026', () => {
  const unreal = (toolset) => ({
    files: [VSWHERE],
    folders: {
      'C:\\Program Files\\Epic Games': ['Launcher', 'UE_5.8', 'UE_5.9'],
      [`${STUDIO}\\VC\\Tools\\MSVC`]: [toolset],
    },
  });
  assert.equal(check(unreal('14.50.35723'), ['unreal']).verdict, 'PASS');
  assert.equal(check(unreal('14.44.35211'), ['unreal']).verdict, 'PASS', 'the least that works');
  has(check(unreal('14.51.36000'), ['unreal']).failures, 'toolset 14.50');
});

/** A project folder made with `text` in the file that names the engine version. */
function projectFolder(name, file, text) {
  const folder = path.join(root, name);
  mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
  writeFileSync(path.join(folder, file), text);
  return folder;
}
const UNITY_FILE = path.join('ProjectSettings', 'ProjectVersion.txt');
const madeWith = (work, version, changes = {}) => judge(examine(windowsPC(changes), [work]), [work],
  { project: { work, version } });

test('reads the engine version of a project', () => {
  const godot = projectFolder('a', 'project.godot',
    'config_version=5\n[application]\nconfig/features=PackedStringArray("4.6", "Forward Plus")\n');
  const unity = projectFolder('b', UNITY_FILE, 'm_EditorVersion: 6000.7.1f1\n');
  const unreal = projectFolder('c', 'Game.uproject', '\uFEFF{"EngineAssociation": "5.9"}');
  assert.deepEqual(readProject(godot), { work: 'godot', version: '4.6' });
  assert.deepEqual(readProject(unity), { work: 'unity', version: '6000.7.1' });
  assert.deepEqual(readProject(unreal), { work: 'unreal', version: '5.9' });
});

test('a project that does not say its version is not run, never a pass', () => {
  for (const [name, file, text] of [['d', 'project.godot', 'config_version=5\n'],
    ['e', UNITY_FILE, ''], ['f', 'G.uproject', '{"EngineAssociation": "{1B2C-3D}"}'],
    ['g', 'G.uproject', '{broken']]) {
    assert.equal(readProject(projectFolder(name, file, text)).version, null, file);
  }
  const result = madeWith('godot', null);
  assert.equal(result.verdict, 'NOT RUN');
  has(result.unknown, 'does not say which godot version');
  assert.throws(() => readProject(root), /no Godot, Unity or Unreal project/);
});

test('compares a project with the installed engine', () => {
  assert.equal(madeWith('godot', '4.8').verdict, 'PASS');
  const converts = madeWith('godot', '4.6');
  assert.equal(converts.verdict, 'FAIL');
  has(converts.failures, 'opening it there converts it');
  has(madeWith('godot', '4.9').failures, 'an older engine cannot open it');
  has(madeWith('unreal', '5.9').failures, 'the project needs unreal 5.9, none was found');
});

test('any installed Unity counts, another patch is a note', () => {
  const folders = { 'C:\\Program Files\\Unity\\Hub\\Editor': ['6000.3.20f1', '6000.7.1f1'] };
  const unity = (version) => madeWith('unity', version, { folders });
  const quiet = (result) => !result.notes.some((text) => text.includes('exact one'));
  assert.ok(unity('6000.3.20').verdict === 'PASS' && quiet(unity('6000.3.20')));
  has(unity('6000.3.5').notes, 'install the exact one');
  assert.equal(unity('6000.5.1').verdict, 'FAIL');
});

test('an open port is found, a closed one fails', async () => {
  const server = net.createServer();
  const port = await new Promise((done) => {
    server.listen(0, '127.0.0.1', () => done(server.address().port));
  });
  const open = await judgePort(port);
  await new Promise((done) => { server.close(done); });
  const closed = await judgePort(port);
  assert.deepEqual([open.level, closed.level], ['note', 'fail']);
  const machine = examine(windowsPC());
  assert.equal(judge(machine, [], { ports: [open] }).verdict, 'PASS');
  const failed = judge(machine, [], { ports: [closed] });
  assert.equal(failed.verdict, 'FAIL');
  has(failed.failures, `no answer  port ${port}`);
});

test('a wrong port or a port of another computer is refused', () => {
  const ask = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  assert.equal(ask('--port', 'abc').status, 2);
  assert.equal(ask('--port', '70000').status, 2);
  assert.match(ask('--drive', 'games').stderr, /a letter with a colon/);
  assert.match(ask('--port', '80', '--machine', 'x.json').stderr, /judges another one/);
});

test('Godot installed by winget is found before the terminal knows it', () => {
  const local = 'C:\\Users\\secretname\\AppData\\Local';
  const file = `${local}\\Microsoft\\WinGet\\Links\\godot_console.exe`;
  const computer = windowsPC({ files: [file], env: { PATH: '', LOCALAPPDATA: local } });
  assert.equal(findGodot(computer), file);
});

test('finds the newest Unity editor in the usual folder', () => {
  const folders = { 'C:\\Program Files\\Unity\\Hub\\Editor': ['6000.3.20f1', '6000.7.1f1'] };
  const machine = examine(windowsPC({ folders }), ['unity']);
  assert.equal(machine.programs['unity-editor'].version, '6000.7.1');
});

test('a program outside PATH means: open a new terminal', () => {
  const git = 'C:\\Program Files\\Git\\cmd\\git.exe';
  const result = check({ files: [git], env: { PATH: 'C:\\Nowhere' } });
  assert.deepEqual(result.failures, []);
  has(result.notes, 'git is installed, but this terminal does not know it');
  const known = check({ files: [git], env: { PATH: 'C:\\Program Files\\Git\\cmd' } });
  assert.ok(!known.notes.some((text) => text.startsWith('git')));
});

test('the placeholder for Python from the Store does not count as Python', () => {
  const store = 'C:\\Users\\secretname\\AppData\\Local\\Microsoft\\WindowsApps';
  const result = check({ answers: { py: null }, files: [`${store}\\python3.exe`],
    env: { PATH: `${TOOLS};${store}` } });
  has(result.notes, 'missing  python');
});

test('never starts a program from the current folder, and no .cmd', () => {
  const calls = [];
  const result = examine(windowsPC({ calls, answers: { claude: null },
    files: [`${TOOLS}\\claude.cmd`, 'relative\\gh.exe', 'gh.exe'] }));
  assert.ok(calls.every(([file]) => path.win32.isAbsolute(file)));
  assert.ok(calls.every(([file]) => !/\.(cmd|bat)$/i.test(file)));
  assert.deepEqual(result.programs.claude, { version: null });
});

test('only ever asks for versions and settings', () => {
  const calls = [];
  examine(windowsPC({ calls, files: [VSWHERE] }), Object.keys(WORK));
  const harmless = /^(-?-version|version|-latest|config|-3|lfs|-NoProfile)$/;
  for (const [file, first] of calls) assert.match(first, harmless, file);
});

test('the result names no user and no path', () => {
  const text = JSON.stringify(examine(windowsPC(), Object.keys(WORK)));
  assert.doesNotMatch(text, /secretname|C:\\\\/);
});

test('prints at most 20 lines, the verdict first, failures before the rest', () => {
  const nothing = Object.fromEntries(Object.keys(ANSWERS).map((name) => [name, null]));
  const work = Object.keys(WORK);
  const machine = examine(windowsPC({ answers: nothing, hardware: null }), work);
  const printed = lines(machine, work, judge(machine, work));
  assert.ok(printed.length <= 20);
  assert.match(printed[0], /^FAIL {2}workshop for .* \d+\/\d+$/);
  assert.match(printed[1], /^missing/);
  assert.match(printed.at(-1), /^log: /);
});

test('every wanted program has a source', () => {
  for (const [name, { winget, how }] of Object.entries(PROGRAMS)) assert.ok(winget ?? how, name);
});

test('finds programs on macOS and Linux too', () => {
  const computer = { platform: 'darwin', env: { PATH: 'bin:/opt/bin' },
    exists: (file) => file === '/opt/bin/git' || file === 'bin/git' };
  assert.equal(findProgram('git', computer), '/opt/bin/git');
});

test('judges a saved machine, from a folder with a space and through a link', (t) => {
  const file = path.join(root, 'machine.json');
  const link = path.join(root, 'doctor link.mjs');
  const isLinked = canLink(SCRIPT, link);
  if (!isLinked) t.diagnostic('no right to make links here, tried without one');
  const ask = (machine, ...args) => {
    writeFileSync(file, `\uFEFF${JSON.stringify(machine)}`);
    return spawnSync(process.execPath,
      [isLinked ? link : SCRIPT, '--machine', file, ...args], { encoding: 'utf8' });
  };
  const good = examine(windowsPC(), ['godot']);
  assert.equal(ask(good, '--for', 'godot').status, 0);
  delete good.programs.git;
  const bad = ask(good, '--for', 'godot', '--json');
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stdout).check.verdict, 'FAIL');
  assert.equal(ask(good, '--for', 'unity').status, 2, 'was never examined for Unity');
  assert.equal(ask({}).status, 2);
  assert.equal(ask({ format: 'machine/1' }).status, 2, 'incomplete, not failed');
  assert.equal(ask(good, '--for', 'roblox').status, 2);
});

// There is no PowerShell in this test, so the script is read, not run.
const READS_ONLY = new Set(['ConvertTo-Ascii', 'ConvertTo-GB', 'ConvertTo-Json', 'ForEach-Object',
  'Get-CimInstance', 'Get-Command', 'Get-DiskBelow', 'Get-ItemProperty', 'Get-Partition',
  'Get-PhysicalDisk', 'Measure-Object',
  'Select-Object', 'Sort-Object', 'Where-Object']);

test('first-step.ps1 reads only, in words Windows PowerShell 5.1 knows', () => {
  const source = readFileSync(FIRST_STEP, 'utf8');
  assert.deepEqual(powershellProblems(source, READS_ONLY), []);
  for (const planted of ['Set-ItemProperty x y', "'\u00fc'", '$a ?? $b', 'irm https://x | iex',
    '$system.CSName', '"x" > file.txt']) {
    assert.notDeepEqual(powershellProblems(`${source}\n${planted}`, READS_ONLY), [], planted);
  }
});
