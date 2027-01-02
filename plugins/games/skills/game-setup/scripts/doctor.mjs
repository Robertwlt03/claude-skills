// Checks a PC for making games: hardware, programs, versions. Reads and prints. It installs
// nothing, changes nothing and writes no file.
//
//   node doctor.mjs [--for godot,blender] [--project folder] [--drive D:] [--port 6005]
//                   [--json] [--machine machine.json]
//
// --for      what the PC should do: browser, godot, unity, unreal, blender (default: the base only)
// --project  compares the engine version a project was made with to the installed one
// --drive    where the engine and the game will go, if not on the system drive
// --port     asks whether a program on this computer answers on these ports (6005,6006)
// --json     prints everything as one JSON object, to be kept as machine.json
// --machine  judges a saved machine.json instead of this computer
// Exit codes: 0 everything needed is there, 1 something is missing, too old or too small,
//             2 something needed could not be read, or the call was wrong.
import { spawnSync } from 'node:child_process';
import {
  existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statfsSync,
} from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { judgedDrives, judgeDrives, judgeSize } from './drives.mjs';
import { compareVersions, judgeProject, readProject } from './project-version.mjs';

const FIRST_STEP = fileURLToPath(new URL('./first-step.ps1', import.meta.url));
const GB = 1024 ** 3;
const MAX_LINES = 18;
const HELP_TIME_MS = 30_000; // the first PowerShell after a start is slow
const PORT_TIME_MS = 2000;

// `min` has a hard reason and fails below it. `current` is what this skill was written for:
// older is only a note, because a running project keeps its version.
export const PROGRAMS = {
  git: { winget: 'Git.Git', min: '2.50.1', why: 'fixes the security holes of July 2025' },
  'git-lfs': { winget: 'GitHub.GitLFS', min: '3.7.1', why: 'fixes CVE-2025-26625' },
  node: { winget: 'OpenJS.NodeJS.LTS', min: '22', current: '26', why: 'the scripts need it' },
  gh: { winget: 'GitHub.cli' },
  claude: { winget: 'Anthropic.ClaudeCode' },
  pwsh: { winget: 'Microsoft.PowerShell' },
  python: { winget: 'Python.Python.3.14', min: '3.11', why: 'older ones get no security fixes' },
  ffmpeg: { winget: 'Gyan.FFmpeg' },
  godot: { winget: 'GodotEngine.GodotEngine', current: '4.8' },
  'unity-editor': {
    how: 'through the Unity CLI, winget id Unity.CLI: unity install lts', current: '6000.7',
    label: 'unity-editor in its usual folder',
  },
  unreal: {
    how: 'through the Epic Games Launcher', current: '5.8', label: 'unreal in its usual folder',
  },
  'visual-studio': {
    label: 'visual-studio with the C++ workloads', winget: 'Microsoft.VisualStudio.Community',
    min: '17.14', why: 'Unreal 5.8 and 5.9 need it',
  },
  blender: { winget: 'BlenderFoundation.Blender', current: '5.2' },
};

const BASE = ['git', 'git-lfs', 'node'];
const FROM_ENV = { godot: 'GODOT_BIN', blender: 'BLENDER_BIN' };
const USEFUL = ['gh', 'claude', 'pwsh', 'python', 'ffmpeg'];

// Gigabytes: [least, comfortable]. Starting values from judgment, except that Epic recommends
// 32 GB memory and 8 GB graphics memory for Unreal, and Unity at least 8 GB memory.
export const WORK = {
  browser: { programs: [], ram: [8, 16], vram: [0, 0], disk: [20, 100] },
  godot: { programs: ['godot'], ram: [8, 16], vram: [0, 4], disk: [20, 100] },
  unity: { programs: ['unity-editor'], ram: [16, 32], vram: [4, 8], disk: [100, 250] },
  unreal: { programs: ['unreal'], ram: [32, 64], vram: [8, 12], disk: [250, 500], ssd: true },
  blender: { programs: ['blender'], ram: [16, 32], vram: [4, 8], disk: [20, 100] },
};

/** This computer. The tests put a simulated one in its place. */
export const thisComputer = {
  platform: process.platform,
  env: process.env,
  home: os.homedir(),
  nodeVersion: process.versions.node,
  release: os.release(),
  cpus: () => os.cpus(),
  memory: () => os.totalmem(),
  // Programs from the Microsoft Store are links that existsSync may not follow.
  exists(file) {
    try {
      return existsSync(file) || Boolean(lstatSync(file, { throwIfNoEntry: false }));
    } catch {
      return false;
    }
  },
  list(folder) {
    try {
      return readdirSync(folder);
    } catch {
      return [];
    }
  },
  disk(folder) {
    const { bsize, blocks, bavail } = statfsSync(folder);
    return { size: bsize * blocks, free: bsize * bavail };
  },
  run(file, args) {
    const { status, stdout, stderr } = spawnSync(file, args, {
      encoding: 'utf8', timeout: HELP_TIME_MS, windowsHide: true, cwd: os.tmpdir(),
    });
    return { ok: status === 0, text: `${stdout ?? ''}\n${stderr ?? ''}`.trim() };
  },
};

const versionIn = (text) => text.match(/\d+(?:\.\d+)+/)?.[0] ?? null;
const newest = (versions) => versions.toSorted(compareVersions).at(-1) ?? null;
const rounded = (bytes) => Math.round((bytes / GB) * 10) / 10;

/**
 * Full path of a program on PATH. Looked up here and not by the system, because Windows would
 * look into the current folder first and start whatever lies there under that name.
 */
export function findProgram(name, computer = thisComputer) {
  const windows = computer.platform === 'win32';
  const paths = windows ? path.win32 : path.posix;
  const folders = (computer.env.PATH ?? computer.env.Path ?? '').split(paths.delimiter)
    .map((each) => each.replaceAll('"', ''));
  const endings = windows ? ['.exe', '.cmd', '.bat'] : [''];
  for (const folder of folders.filter((each) => paths.isAbsolute(each))) {
    for (const ending of endings) {
      const file = paths.join(folder, name + ending);
      if (computer.exists(file)) return file;
    }
  }
  return null;
}

/** Where a program usually sits, for the case that this terminal does not know it yet. */
function usualPlaces(computer) {
  if (computer.platform === 'darwin') {
    return {
      godot: ['/Applications/Godot.app/Contents/MacOS/Godot'],
      blender: ['/Applications/Blender.app/Contents/MacOS/Blender'],
    };
  }
  if (computer.platform !== 'win32') return {};
  const programs = computer.env.ProgramFiles ?? 'C:\\Program Files';
  const blenders = `${programs}\\Blender Foundation`;
  const newestFirst = computer.list(blenders)
    .toSorted((a, b) => compareVersions(versionIn(b) ?? '0', versionIn(a) ?? '0'));
  return {
    godot: [`${computer.env.LOCALAPPDATA}\\Microsoft\\WinGet\\Links\\godot_console.exe`],
    git: [`${programs}\\Git\\cmd\\git.exe`],
    'git-lfs': [`${programs}\\Git\\cmd\\git.exe`],
    gh: [`${programs}\\GitHub CLI\\gh.exe`],
    pwsh: [`${programs}\\PowerShell\\7\\pwsh.exe`],
    blender: newestFirst.map((folder) => `${blenders}\\${folder}\\blender.exe`),
  };
}

const fromEnvironment = (computer, name) => {
  const named = computer.env[FROM_ENV[name]];
  return named && computer.exists(named) ? named : null;
};
const fromUsualPlace = (computer, name) => (usualPlaces(computer)[name] ?? [])
  .find((file) => computer.exists(file)) ?? null;

/** Full path of Godot, the program that prints to the terminal where there are two. */
export const findGodot = (computer = thisComputer) => fromEnvironment(computer, 'godot')
  ?? findProgram('godot_console', computer) ?? findProgram('godot', computer)
  ?? fromUsualPlace(computer, 'godot');

function askProgram(computer, name, attempts) {
  const calls = attempts.map(([command, ...args]) => [findProgram(command, computer), args]);
  const named = fromEnvironment(computer, name);
  if (named) calls.unshift([named, attempts[0].slice(1)]);
  const outside = fromUsualPlace(computer, name);
  if (outside) calls.push([outside, attempts[0].slice(1), true]);
  let unreadable = false;
  for (const [file, args, outsidePath] of calls) {
    if (!file) continue;
    if (/\.(cmd|bat)$/i.test(file)) { // Node refuses to start these without a shell
      unreadable = true;
      continue;
    }
    const answer = computer.run(file, args);
    const version = answer.ok ? versionIn(answer.text) : null;
    if (version) return { version, ...(outsidePath && { outsidePath }) };
    unreadable ||= answer.ok;
  }
  return unreadable ? { version: null } : null;
}

const foldersWith = (computer, folder, pattern) => computer.list(folder)
  .map((name) => name.match(pattern)?.[1]).filter(Boolean);

function visualStudio(computer) {
  const root = computer.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
  const vswhere = `${root}\\Microsoft Visual Studio\\Installer\\vswhere.exe`;
  if (!computer.exists(vswhere)) return null;
  const { ok, text } = computer.run(vswhere, ['-latest', '-products', '*', '-requires',
    'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-format', 'json', '-utf8']);
  if (!ok) return { version: null };
  try {
    const [found] = JSON.parse(text);
    if (!found) return null;
    const toolsets = computer.list(`${found.installationPath}\\VC\\Tools\\MSVC`);
    return { version: versionIn(found.installationVersion), toolsets };
  } catch {
    return { version: null };
  }
}

function findEngines(computer, work) {
  const windows = computer.platform === 'win32';
  const programs = computer.env.ProgramFiles ?? 'C:\\Program Files';
  const found = {};
  const folder = (name, place, pattern) => {
    const installed = foldersWith(computer, place, pattern);
    if (installed.length > 0) found[name] = { version: newest(installed), installed };
  };
  if (work.includes('unity')) {
    folder('unity-editor',
      windows ? `${programs}\\Unity\\Hub\\Editor` : '/Applications/Unity/Hub/Editor',
      /^(\d+\.\d+\.\d+)/);
  }
  if (work.includes('unreal')) {
    folder('unreal', windows ? `${programs}\\Epic Games` : '/Users/Shared/Epic Games',
      /^UE_(\d+\.\d+)$/);
    if (windows) found['visual-studio'] = visualStudio(computer);
  }
  return found;
}

function readPrograms(computer, work) {
  const version = ['--version'];
  const attempts = {
    git: [['git', ...version]],
    'git-lfs': [['git', 'lfs', 'version']], // Git for Windows brings it along, outside PATH
    gh: [['gh', ...version]],
    claude: [['claude', ...version]],
    pwsh: [['pwsh', ...version]],
    python: [['py', '-3', ...version], ['python3', ...version], ['python', ...version]],
    ffmpeg: [['ffmpeg', '-version']],
    // On Windows only the console program prints to the terminal.
    ...(work.includes('godot') && {
      godot: [['godot_console', ...version], ['godot', ...version]],
    }),
    ...(work.includes('blender') && { blender: [['blender', ...version]] }),
  };
  const programs = { node: { version: computer.nodeVersion } };
  for (const [name, calls] of Object.entries(attempts)) {
    programs[name] = askProgram(computer, name, calls);
  }
  Object.assign(programs, findEngines(computer, work));
  for (const name of Object.keys(programs)) if (!programs[name]) delete programs[name];
  const git = findProgram('git', computer)
    ?? fromUsualPlace(computer, 'git');
  if (git && programs['git-lfs']) {
    programs['git-lfs'].ready = computer.run(git, ['config', '--get', 'filter.lfs.clean']).ok;
  }
  return programs;
}

function windowsHardware(computer) {
  const root = computer.env.SystemRoot ?? 'C:\\Windows';
  const { text } = computer.run(`${root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-File', FIRST_STEP,
      '-Json']);
  const nothing = {
    system: 'windows', systemVersion: computer.release, gpus: [], drives: [], disks: [],
  };
  try {
    return { ...nothing, ...JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) };
  } catch {
    return nothing;
  }
}

function otherHardware(computer) {
  const cpus = computer.cpus();
  const name = cpus[0]?.model ?? 'unknown';
  const { size, free } = computer.disk(computer.home);
  return {
    system: computer.platform === 'darwin' ? 'macos' : computer.platform,
    systemVersion: computer.release,
    cpu: { name, threads: cpus.length },
    ramGB: rounded(computer.memory()),
    gpus: name.startsWith('Apple') ? [{ name, vramGB: null, sharedMemory: true }] : [],
    drives: [{ name: 'home', system: true, sizeGB: rounded(size), freeGB: rounded(free) }],
    disks: [],
  };
}

function nvidiaCards(computer) {
  const file = findProgram('nvidia-smi', computer);
  if (!file) return [];
  const answer = computer.run(file,
    ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits']);
  if (!answer.ok) return [];
  return answer.text.split(/\r?\n/).map((line) => line.split(','))
    .filter(([name, megabytes]) => name && Number(megabytes) > 0)
    .map(([name, megabytes]) => ({
      name: name.trim(), vramGB: Math.round(Number(megabytes) / 102.4) / 10,
    }));
}

/** Everything found out about the computer. Holds no names of people and no paths. */
export function examine(computer = thisComputer, work = []) {
  const windows = computer.platform === 'win32';
  const hardware = windows ? windowsHardware(computer) : otherHardware(computer);
  if (hardware.gpus.every(({ vramGB }) => !vramGB)) {
    const cards = nvidiaCards(computer);
    if (cards.length > 0) hardware.gpus = cards;
  } else if (hardware.gpus.some(({ vramGB }) => !vramGB)) {
    const cards = nvidiaCards(computer);
    hardware.gpus = hardware.gpus
      .map((gpu) => (gpu.vramGB ? gpu : cards.find(({ name }) => name === gpu.name) ?? gpu));
  }
  return {
    format: 'machine/1',
    checkedOn: new Date().toISOString().slice(0, 10),
    ...hardware,
    examinedFor: work,
    programs: readPrograms(computer, work),
  };
}

function judgeProgram(name, { programs, system }, needed) {
  const { winget, how, min, current, why, label = name } = PROGRAMS[name];
  const found = programs[name];
  const hint = winget ? `winget id ${winget}` : how;
  const source = system === 'windows' ? `  (${hint})` : '';
  if (!found) return { level: needed ? 'fail' : 'note', text: `missing  ${label}${source}` };
  if (!found.version) {
    return {
      level: needed ? 'unknown' : 'note', text: `${name} is there, its version is not readable`,
    };
  }
  if (min && compareVersions(found.version, min) < 0) {
    return {
      level: needed ? 'fail' : 'note',
      text: `too old  ${name} ${found.version}, needs ${min}: ${why}${source}`,
    };
  }
  if (found.outsidePath) {
    return {
      level: 'note',
      text: `${name} is installed, but this terminal does not know it: open a new one`,
    };
  }
  if (current && compareVersions(found.version, current) < 0) {
    return {
      level: 'note',
      text: `${name} ${found.version} is older than ${current}: fine for a running project`,
    };
  }
  return { level: 'ok' };
}

function judgeGraphics(gpus, sizes, kind) {
  if (gpus.some(({ sharedMemory }) => sharedMemory)) return { level: 'ok' };
  const known = gpus.map(({ vramGB }) => vramGB).filter((size) => size != null);
  const most = known.length > 0 ? Math.max(...known) : null;
  const incomplete = known.length < gpus.length;
  return judgeSize('graphics memory', incomplete && most < sizes[0] ? null : most, sizes, kind);
}

function judgeHardware(machine, kind, drive) {
  const { ram, vram } = WORK[kind];
  return [
    judgeSize('memory', machine.ramGB, ram, kind),
    judgeGraphics(machine.gpus, vram, kind),
    ...judgeDrives(machine, WORK[kind], kind, drive),
  ];
}

function judgeToolset({ toolsets = [], version }) {
  if (compareVersions(version ?? '0', '18') < 0) return [];
  const works = (each) => compareVersions(each, '14.44.35211') >= 0
    && compareVersions(each, '14.51') < 0;
  if (toolsets.some(works)) return [{ level: 'ok' }];
  return [{
    level: 'fail',
    text: 'missing  C++ toolset 14.50 in Visual Studio 2026: Unreal 5.9 does not support 14.51',
  }];
}

function judgeMadeWith(project, programs) {
  const [name] = WORK[project.work].programs;
  const found = programs[name];
  if (found && !found.version) return []; // already said: its version is not readable
  return [judgeProject(project, found?.installed ?? (found ? [found.version] : []))];
}

/** True if something on this computer accepts a connection. Sends nothing. */
function answers(host, port) {
  return new Promise((done) => {
    const socket = net.connect({ host, port, timeout: PORT_TIME_MS });
    const end = (open) => { socket.destroy(); done(open); };
    socket.on('connect', () => end(true));
    socket.on('timeout', () => end(false));
    socket.on('error', () => end(false));
  });
}

/** An open port is only half the proof: it does not say which program answered. */
export async function judgePort(port) {
  const open = (await Promise.all(['127.0.0.1', '::1'].map((host) => answers(host, port))))
    .includes(true);
  return open ? { level: 'note', text: `port ${port} answers: now let the agent read one thing `
      + 'from the open project, because another program may sit there' }
    : { level: 'fail', text: `no answer  port ${port} on this computer: is the editor open, the `
      + 'plugin switched on and the port number the same there?' };
}

/** Judges a machine for the wanted work. `total` counts only what is needed. */
export function judge(machine, work = [], { project = null, ports = [], drive = null } = {}) {
  const { programs } = machine;
  const needed = [...BASE, ...work.flatMap((kind) => WORK[kind].programs)];
  if (work.includes('unreal') && machine.system === 'windows') needed.push('visual-studio');
  const results = needed.map((name) => judgeProgram(name, machine, true));
  if (programs['git-lfs'] && !programs['git-lfs'].ready) {
    results.push({
      level: 'fail',
      text: 'not set up  git-lfs: big files would be committed whole, without a warning  '
        + '(git lfs install)',
    });
  }
  if (needed.includes('visual-studio') && programs['visual-studio']) {
    results.push(...judgeToolset(programs['visual-studio']));
  }
  results.push(...work.flatMap((kind) => judgeHardware(machine, kind, drive)),
    ...ports);
  if (project) results.push(...judgeMadeWith(project, programs));
  const useful = USEFUL.filter((name) => name !== 'pwsh' || machine.system === 'windows')
    .map((name) => judgeProgram(name, machine, false));
  const texts = (level) => [...new Set([...results, ...useful]
    .filter((each) => each.level === level).map(({ text }) => text))];
  const count = (level) => results.filter((each) => each.level === level).length;
  const unknown = texts('unknown');
  let verdict = 'PASS';
  if (unknown.length > 0) verdict = 'NOT RUN';
  if (texts('fail').length > 0) verdict = 'FAIL';
  return {
    verdict, passed: count('ok') + count('note'), total: results.length,
    failures: texts('fail'), unknown, notes: texts('note'),
    place: work.length > 0 ? [judgedDrives(machine.drives, drive)] : [],
  };
}

function hardwareLines({ checkedOn, systemVersion, cpu, ramGB, gpus, drives, disks }) {
  const cards = gpus.map(({ name, vramGB, sharedMemory }) => {
    if (sharedMemory) return 'shares the memory';
    return `${name} ${vramGB ? `${vramGB} GB` : '(memory not readable)'}`;
  });
  const space = drives.map(({ name, freeGB, sizeGB }) => `${name} ${freeGB} of ${sizeGB} GB free`);
  return [
    `computer, checked ${checkedOn}: ${systemVersion}, `
      + `${cpu?.name ?? 'processor not readable'}, ${ramGB ?? '?'} GB memory`,
    `graphics: ${cards.join(', ') || 'not readable'}`,
    `disks: ${[...space, ...disks].join(', ') || 'not readable'}`,
  ];
}

/** The lines for the terminal: failures first, at most 18 between the first and the last. */
export function lines(machine, work, check) {
  const good = Object.entries(machine.programs)
    .filter(([, { version }]) => version).map(([name, { version }]) => `${name} ${version}`);
  const notes = [...check.notes];
  if (machine.longPaths === false) notes.push('long paths are switched off in Windows');
  const body = [
    ...check.failures,
    ...check.unknown.map((text) => `not run: ${text}`),
    ...hardwareLines(machine),
    ...check.place,
    `found: ${good.join(', ')}`,
    ...notes.map((text) => `note: ${text}`),
  ];
  const shown = body.slice(0, MAX_LINES);
  if (body.length > MAX_LINES) {
    shown[MAX_LINES - 1] = `and ${body.length - MAX_LINES + 1} more, see --json`;
  }
  return [
    `${check.verdict}  workshop for ${work.join(', ') || 'the base'}  `
      + `${check.passed}/${check.total}`,
    ...shown,
    'log: none, this check writes no file',
  ];
}

function readArguments(args) {
  const options = { work: [], json: false, machine: null, project: null, ports: [],
    drive: null };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--json') options.json = true;
    else if (args[i] === '--for' && args[i + 1]) {
      options.work = args[++i].split(',').filter(Boolean);
    } else if (args[i] === '--machine' && args[i + 1]) options.machine = args[++i];
    else if (args[i] === '--project' && args[i + 1]) options.project = readProject(args[++i]);
    else if (args[i] === '--drive' && args[i + 1]) options.drive = args[++i].toUpperCase();
    else if (args[i] === '--port' && args[i + 1]) options.ports = args[++i].split(',').map(Number);
    else throw new Error(`unknown or incomplete: ${args[i]}`);
  }
  const strange = options.work.filter((kind) => !Object.hasOwn(WORK, kind));
  if (strange.length > 0) {
    throw new Error(`--for knows ${Object.keys(WORK).join(', ')}, not ${strange.join(', ')}`);
  }
  if (!options.ports.every((port) => Number.isInteger(port) && port > 0 && port < 65536)) {
    throw new Error('--port needs numbers from 1 to 65535, such as 6005,6006');
  }
  if (options.ports.length > 0 && options.machine) {
    throw new Error('--port asks this computer, --machine judges another one: use one of them');
  }
  if (options.drive && !/^[A-Z]:$/.test(options.drive)) {
    throw new Error('--drive needs a letter with a colon, such as D:');
  }
  const made = options.project?.work;
  if (made && !options.work.includes(made)) options.work.push(made);
  return options;
}

function readMachine(file, work) {
  const machine = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  if (machine.format !== 'machine/1') throw new Error(`${file} is no machine.json of this check`);
  const lists = [machine.gpus, machine.drives, machine.disks, machine.examinedFor];
  if (!lists.every(Array.isArray) || !machine.programs) {
    throw new Error(`${file} is incomplete: run the check there again with --json`);
  }
  const unseen = work.filter((kind) => !machine.examinedFor.includes(kind));
  if (unseen.length > 0) {
    throw new Error(`that computer was not examined for ${unseen.join(', ')}: run --for there`);
  }
  return machine;
}

async function main(args) {
  let options;
  let machine;
  try {
    options = readArguments(args);
    machine = options.machine
      ? readMachine(options.machine, options.work) : examine(thisComputer, options.work);
  } catch (error) {
    console.error(`NOT RUN  workshop  0/0\n${error.message}`);
    return 2;
  }
  const ports = await Promise.all(options.ports.map(judgePort));
  const check = judge(machine, options.work, { ...options, ports });
  if (options.json) {
    const { verdict, passed, total, failures, unknown, place } = check;
    const result = {
      tool: 'doctor', engine: options.work.join(','), engineVersion: '', verdict, passed, total,
      minimum: total, failures: failures.map((message) => ({ message })), notRun: unknown, place,
      log: null,
    };
    console.log(JSON.stringify({ ...machine, check: result }, null, 2));
  } else {
    console.log(lines(machine, options.work, check).join('\n'));
  }
  return { PASS: 0, FAIL: 1, 'NOT RUN': 2 }[check.verdict];
}

/** True when this file was started itself, also through a symbolic link. */
export function startedDirectly(moduleUrl) {
  return Boolean(process.argv[1])
    && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(moduleUrl));
}

if (startedDirectly(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
