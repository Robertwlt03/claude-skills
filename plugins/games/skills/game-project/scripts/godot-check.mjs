// Checks a Godot 4 project: files, import, tests and a short run of the game. The verdict comes
// from the log and the lines the game must print, because Godot ends with 0 after many failures.
//
// Start:  node godot-check.mjs <project folder> [options], list: node godot-check.mjs --help
// Needs:  Node 22 or later and Godot 4. Writes only to <project>/reports/godot-check, apart from
//         what Godot itself generates, and stops only the Godot it started.

import { spawn, spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, extname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { report } from './report.mjs';

const HELP = `node godot-check.mjs <project folder> [options]
  --godot <file>     Godot program; else GODOT_BIN, GODOT, PATH, the usual folders
  --minimum <n>      fewest tests that count as a pass (default 1)
  --tests <kind>     auto, own, gdunit4, gut or none (default auto)
  --ready <text>     line the game prints once it runs (default "GAME READY")
  --scene <path>     scene for the short run (default: the main scene)
  --game <file>      also start this exported program
  --allow <text>     known harmless error line, may be repeated
  --limit <seconds>  longest time for one step (default 300)`;

const REPORT_FOLDER = ['reports', 'godot-check'];
const SKIPPED_FOLDERS = new Set(['addons', 'reports', 'build', 'android', 'node_modules']);
const ERROR_LINE = /^(?:USER )?(?:(?:SCRIPT|SHADER|UNKNOWN) )?ERROR: (.*)$/;
const PLACE = /\((res:\/\/[^()]+?):(\d+)\)/;

// ---------------------------------------------------------------- finding and starting Godot

const consoleTwin = (file) => {
  // The plain Windows program can return at once without a line of output.
  const twin = file.replace(/(?<!console)\.exe$/i, '_console.exe');
  return twin !== file && existsSync(twin) ? twin : file;
};

const namesIn = (folder) => {
  // PATH often names folders that are gone, are files or must not be read.
  try { return readdirSync(folder); } catch { return []; }
};

const godotsIn = (folder) => (
  namesIn(folder)
    .filter((name) => /^godot(_console|4)?(\.exe)?$|^godot_v4.*(win64|arm64).*\.exe$/i.test(name))
    .sort((a, b) => Number(/console/i.test(b)) - Number(/console/i.test(a))
      || b.localeCompare(a, 'en', { numeric: true }))
    .map((name) => join(folder, name))
);

export function findGodot(flag, env = process.env) {
  const named = flag ?? env.GODOT_BIN ?? env.GODOT;
  if (named) return existsSync(named) ? consoleTwin(resolve(named)) : null;
  const folders = [
    ...(env.PATH ?? env.Path ?? '').split(delimiter),
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'),
    join(homedir(), 'scoop', 'shims'),
    '/Applications/Godot.app/Contents/MacOS',
  ];
  return folders.filter(Boolean).flatMap(godotsIn)[0] ?? null;
}

/** Ends a program this script started. Waiting for its output would wait for its children too. */
function stop(child) {
  if (process.platform === 'win32') {
    // What PATH names can be a launcher that leaves the real Godot running.
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  }
  child.kill('SIGKILL');
  child.stdout.destroy();
  child.stderr.destroy();
}

/** Runs one program without a shell. A .mjs file is started with Node: that is the stand-in. */
function run(program, args, { cwd, seconds }) {
  const [command, all] = extname(program) === '.mjs'
    ? [process.execPath, [program, ...args]] : [program, args];
  return new Promise((done) => {
    const chunks = [];
    let isLate = false;
    const child = spawn(command, all, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    const clock = setTimeout(() => { isLate = true; stop(child); }, seconds * 1000);
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    const finish = (code, text = '') => {
      clearTimeout(clock);
      done({ code, isLate, output: Buffer.concat(chunks).toString('utf8') + text });
    };
    child.on('error', (error) => finish(-1, `ERROR: ${error.message}\n`));
    child.on('close', (code) => finish(code ?? -1));
  });
}

// ---------------------------------------------------------------------------- reading the log

/** Every error of a log once, with the first place inside the project that belongs to it. */
export function errorsIn(log, allowed = []) {
  const lines = log.split(/\r?\n/);
  const found = new Map();
  lines.forEach((line, index) => {
    const message = ERROR_LINE.exec(line)?.[1];
    if (message === undefined || allowed.some((text) => line.includes(text))) return;
    let next = index + 1;
    while (next < lines.length && /^\s/.test(lines[next])) next += 1;
    const place = PLACE.exec(lines.slice(index + 1, next).join('\n'));
    const failure = place
      ? { file: place[1], line: Number(place[2]), message } : { message };
    found.set(JSON.stringify(failure), failure);
  });
  return [...found.values()];
}

/** The lines of the small runner that references/godot/loop.md describes. */
export function ownTests(log) {
  const good = log.match(/^CHECK ok .+$/gm) ?? [];
  const bad = [...log.matchAll(/^CHECK FAIL (.+)$/gm)]
    .map(([, text]) => ({ message: text.trim() }));
  const total = good.length + bad.length;
  const promised = /^CHECKS DONE (\d+)/m.exec(log)?.[1];
  const failures = [...bad];
  if (promised === undefined) failures.push({ message: 'the tests never reached CHECKS DONE' });
  else if (Number(promised) !== total) {
    const message = `${total} checks printed, ${promised} promised: one was not awaited`;
    failures.push({ message });
  }
  return { passed: good.length, total, failures, skipped: 0 };
}

const attribute = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? '';

/** The JUnit file that gdUnit4 and GUT write. */
export function junitTests(xml) {
  const result = { passed: 0, total: 0, failures: [], skipped: 0 };
  for (const [, tag, body = ''] of xml.matchAll(
    /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g,
  )) {
    if (/<skipped\b/.test(body)) { result.skipped += 1; continue; }
    result.total += 1;
    const problem = /<(?:failure|error)\b([^>]*)>([\s\S]*)/.exec(body);
    if (!problem) { result.passed += 1; continue; }
    const detail = problem[2].replace(/<!\[CDATA\[|]]>[\s\S]*/g, '').trim().split('\n')[0];
    const summary = attribute(problem[1], 'message');
    const place = /res:\/\/(.+):(\d+)$/.exec(summary); // gdUnit4 names the line here
    result.failures.push({
      file: place?.[1] ?? (attribute(tag, 'classname') || undefined),
      ...(place && { line: Number(place[2]) }),
      message: `${attribute(tag, 'name')}: ${detail || summary}`,
    });
  }
  return result;
}

// --------------------------------------------------- faults that show only in the exported game

function filesOf(project, folder = '') {
  const entries = readdirSync(join(project, folder), { withFileTypes: true });
  if (folder && entries.some(({ name }) => name === '.gdignore')) return [];
  return entries.flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (!entry.isDirectory()) return [path.normalize('NFC')];
    const isSkipped = entry.name.startsWith('.') || (!folder && SKIPPED_FOLDERS.has(entry.name));
    return isSkipped ? [] : filesOf(project, path);
  });
}

function includeFilters(project) {
  const presets = join(project, 'export_presets.cfg');
  if (!existsSync(presets)) return null;
  return [...readFileSync(presets, 'utf8').matchAll(/^include_filter="([^"]*)"/gm)]
    .map(([, filter]) => filter.split(',').map((part) => part.trim()).filter(Boolean));
}

const matches = (pattern, path) => new RegExp(
  `^${pattern.replace(/^res:\/\//, '').replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replaceAll('*', '.*').replaceAll('?', '.')}$`, 'i',
).test(path);

/** Faults the editor on Windows or a Mac hides, because they break only after the export. */
export function fileFailures(project) {
  const files = filesOf(project);
  const exact = new Set(files);
  const byLowerCase = new Map(files.map((file) => [file.toLowerCase(), file]));
  const filters = includeFilters(project);
  const failures = files
    .filter((file) => file.endsWith('.uid') && !exact.has(file.slice(0, -4)))
    .map((file) => ({ file, message: 'its script is gone: move or delete both together' }));

  for (const file of files.filter((name) => /\.(gd|tscn|tres)$|^project\.godot$/.test(name))) {
    const text = readFileSync(join(project, file), 'utf8');
    const isShipped = !/^(tests|tools)\//.test(file) && !/^@tool\b/m.test(text);
    text.split(/\r?\n/).forEach((content, index) => {
      if (file.endsWith('.gd') && /^\s*#/.test(content)) return;
      const add = (message) => failures.push({ file, line: index + 1, message });
      for (const [, found] of content.matchAll(/["*]res:\/\/([^"%{}*]+\.\w+)"/g)) {
        const path = found.normalize('NFC');
        const real = byLowerCase.get(path.toLowerCase());
        if (real && real !== path) add(`capitals differ, the file is ${real}: fails after export`);
        const isPlainData = /\.(json|csv|txt)$/i.test(path) && file.endsWith('.gd');
        const isLeftOut = filters?.some((list) => !list.some((part) => matches(part, path)));
        if (isShipped && isPlainData && isLeftOut) {
          add(`${path} is missing in include_filter of an export preset`);
        }
      }
      if (isShipped && /\bDirAccess\.\w+\(\s*"res:\/\//.test(content)) {
        add('file names differ after export: use ResourceLoader.list_directory() and sort');
      }
    });
  }
  return failures;
}

// -------------------------------------------------------------------------------- the whole run

function testKind(project, asked) {
  if (asked !== 'auto') return asked;
  if (existsSync(join(project, 'tests', 'run.tscn'))) return 'own';
  if (existsSync(join(project, 'addons', 'gdUnit4', 'plugin.cfg'))) return 'gdunit4';
  return existsSync(join(project, 'addons', 'gut', 'plugin.cfg')) ? 'gut' : 'none';
}

// gdUnit4's options are those of its runtest.cmd, which is not started because it needs a shell.
const TEST_ARGS = {
  own: ['--headless', '--fixed-fps', '60', '--scene', 'res://tests/run.tscn'],
  gdunit4: ['--headless', '-s', '-d', '--remote-debug', 'tcp://127.0.0.1:0',
    'res://addons/gdUnit4/bin/GdUnitCmdTool.gd', '-a', 'res://tests', '-c',
    '-rd', `res://${REPORT_FOLDER.join('/')}/junit`, '--ignoreHeadlessMode'],
  gut: ['--headless', '-s', 'res://addons/gut/gut_cmdln.gd', '-gdir=res://tests',
    '-ginclude_subdirs', '-gexit',
    `-gjunit_xml_file=res://${REPORT_FOLDER.join('/')}/junit/gut.xml`],
};

// Port 0 keeps gdUnit4 out of the debugger's prompt, and Godot logs these two errors about it.
const EXPECTED_ERRORS = {
  gdunit4: ['The remote port number must be between 1 and 65535',
    "Remote Debugger: Unable to connect to host '127.0.0.1:0'"],
};

function readJunit(folder) {
  const files = readdirSync(folder, { recursive: true }).filter((name) => /\.xml$/.test(name));
  return junitTests(files.map((name) => readFileSync(join(folder, name), 'utf8')).join('\n'));
}

export async function check(project, options) {
  const folder = join(project, ...REPORT_FOLDER);
  rmSync(folder, { recursive: true, force: true }); // an old report must never count as a new one
  mkdirSync(join(folder, 'junit'), { recursive: true });
  writeFileSync(join(folder, '.gdignore'), '');
  const log = join(folder, 'godot-check.log');
  writeFileSync(log, '');

  const failures = fileFailures(project);
  const notRun = [];
  const counts = { passed: failures.length ? 0 : 1, total: 1 };
  const result = (engineVersion) => report({
    what: basename(project), tool: 'godot-check', engine: 'Godot', engineVersion, ...counts,
    minimum: counts.total - (counts.tests ?? 0) + options.minimum, failures, notRun, log, project,
  }, folder);

  const step = async (title, program, args, { ready, cwd = project, expected = [] } = {}) => {
    const own = join(folder, `${title}.log`);
    const { code, isLate, output } = await run(
      program, [...args, '--log-file', own], { cwd, seconds: options.limit },
    );
    // The file also covers an exported program without a console, the output the first moments.
    const text = `${output}\n${existsSync(own) ? readFileSync(own, 'utf8') : ''}`;
    writeFileSync(log, `===== ${title}: ${args.join(' ')}\n${text}\n`, { flag: 'a' });
    const found = errorsIn(text, [...options.allow, ...expected]).map((failure) => (
      { ...failure, file: failure.file?.replace('res://', '') }));
    if (isLate) found.push({ message: `${title} hung and was stopped after ${options.limit} s` });
    else if (code !== 0) found.push({ message: `${title} ended with code ${code}` });
    if (ready && !text.includes(ready)) {
      found.push({ message: `${title} never printed "${ready}": it may not have run at all` });
    }
    return { text: output || text, found };
  };
  const countStep = ({ found }) => {
    counts.total += 1;
    counts.passed += found.length ? 0 : 1;
    failures.push(...found);
  };

  const godot = findGodot(options.godot);
  const version = godot && (await run(godot, ['--version'], { cwd: project, seconds: 60 }))
    .output.match(/^\d+\.\d+\S*/m)?.[0];
  if (!version) {
    notRun.push(godot ? `${godot} does not report a version` : 'Godot not found: use --godot');
    return result('unknown');
  }

  const base = ['--path', project];
  countStep(await step('import', godot, ['--headless', ...base, '--import']));

  const kind = testKind(project, options.tests);
  if (kind === 'none') {
    counts.tests = 0;
    notRun.push('no tests: neither tests/run.tscn nor gdUnit4 nor GUT is there');
  } else {
    const ran = await step('tests', godot, [...base, ...TEST_ARGS[kind]], {
      expected: EXPECTED_ERRORS[kind],
    });
    const tests = kind === 'own' ? ownTests(ran.text) : readJunit(join(folder, 'junit'));
    counts.tests = tests.total;
    counts.total += tests.total;
    counts.passed += tests.passed;
    // A failed test ends the program with a code of its own; naming both says nothing new.
    const isKnown = tests.failures.length > 0;
    failures.push(...tests.failures,
      ...ran.found.filter(({ message }) => !(isKnown && /^tests ended with/.test(message))));
    if (tests.skipped) notRun.push(`${tests.skipped} tests were skipped`);
  }

  const scene = options.scene ? ['--scene', options.scene] : [];
  const short = ['--headless', '--fixed-fps', '60', '--quit-after', '600'];
  countStep(await step('run', godot, [...base, ...scene, ...short], { ready: options.ready }));

  if (options.game) {
    const game = resolve(options.game);
    if (existsSync(game)) {
      countStep(await step('exported', game, short, { ready: options.ready, cwd: dirname(game) }));
    } else notRun.push(`exported program not found: ${game}`);
  }
  return result(version);
}

function optionsFrom(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      godot: { type: 'string' }, scene: { type: 'string' }, game: { type: 'string' },
      minimum: { type: 'string', default: '1' }, limit: { type: 'string', default: '300' },
      tests: { type: 'string', default: 'auto' }, ready: { type: 'string', default: 'GAME READY' },
      allow: { type: 'string', multiple: true, default: [] }, help: { type: 'boolean' },
    },
  });
  const options = { ...values, minimum: Number(values.minimum), limit: Number(values.limit) };
  if (!Number.isInteger(options.minimum) || options.minimum < 1) {
    throw new Error('--minimum needs a whole number from 1');
  }
  if (!(options.limit > 0)) throw new Error('--limit needs seconds above 0');
  if (!['auto', 'none', ...Object.keys(TEST_ARGS)].includes(options.tests)) {
    throw new Error('--tests needs auto, own, gdunit4, gut or none');
  }
  return { options, project: positionals[0] };
}

async function main(args) {
  const { options, project } = optionsFrom(args);
  if (options.help || !project) {
    console.log(HELP);
    return options.help ? 0 : 2;
  }
  const folder = resolve(project);
  if (!existsSync(join(folder, 'project.godot'))) {
    throw new Error(`no project.godot in ${folder}`);
  }
  return check(folder, options);
}

// Real paths, because skills are often reached through a linked folder.
const isStarted = Boolean(process.argv[1]) && existsSync(process.argv[1])
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));

if (isStarted) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error) => {
    console.error(`godot-check: ${error.message}`);
    process.exitCode = 2;
  });
}
