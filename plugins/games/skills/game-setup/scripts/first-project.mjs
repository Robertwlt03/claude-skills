// Proves that an engine really works. For Godot it makes a tiny project, imports it, starts it
// without a window and judges the log. For Unity and Unreal it only reads a log that is there.
//
//   node first-project.mjs godot <new folder> [--godot <program>]
//   node first-project.mjs read <godot|unity|unreal> <log file> --built <file> --started <time>
//   node first-project.mjs read <godot|unity|unreal> <log file> --ready <text>
//
// --godot  the Godot program; otherwise GODOT_BIN, PATH and the usual folders
// --ready  a line the game prints once it runs, instead of the line the engine prints
// --built    a file the run had to write, such as the game's data; with --started, the local time
//            the run began, such as "2027-01-15 14:30". Without one of the two ways: NOT RUN
// --code     exit code of the run, if known: another one than 0 is a failure, 0 proves nothing
// --allow  text of an error line known to be harmless, may be repeated
// Needs Node 22 or later. Writes only into the folder named (log: .godot/first-project.log) and
// replaces nothing. `read` writes nothing. Installs and uploads nothing.
// Exit codes: 0 it works, 1 an error was found, 2 not run, or the log proves nothing.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { findGodot, startedDirectly } from './doctor.mjs';
import { decodeLog, ENGINES, judgeLog } from './engine-log.mjs';

const READY = 'FIRST PROJECT READY';
const LIMIT_MS = 300_000;
const DAY_MS = 86_400_000;
const CLOCK_MS = 2000; // some drives keep times only to two seconds
const MAX_ERRORS = 12;

const filesFor = (name, version) => ({
  'project.godot': `config_version=5

[application]

config/name=${JSON.stringify(name)}
run/main_scene="res://main.tscn"
config/features=PackedStringArray("${version}", "GL Compatibility")
config/icon="res://icon.svg"

[rendering]

renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
`,
  'main.tscn': `[gd_scene format=3]

[ext_resource type="Script" path="res://main.gd" id="1"]
[ext_resource type="Texture2D" path="res://icon.svg" id="2"]

[node name="Main" type="Node2D"]
script = ExtResource("1")

[node name="Icon" type="Sprite2D" parent="."]
position = Vector2(576, 324)
texture = ExtResource("2")
`,
  'main.gd': `extends Node2D
## Proves the workshop: the script runs and its picture was imported. Replace it with the game.


func _ready() -> void:
	if $Icon.texture == null:
		push_error("the picture was not imported")
		return
	print("${READY} ", Engine.get_version_info().string)


func _process(delta: float) -> void:
	$Icon.rotation += delta
`,
  'icon.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">
<rect width="128" height="128" rx="24" fill="#16130F"/>
<path d="M44 32 L100 64 L44 96 Z" fill="#D8F24A"/>
</svg>
`,
});

/** Starts a program and waits for its end. The tests put a simulated one in its place. */
function start(program, args) {
  const { status, error, stdout, stderr } = spawnSync(program, args, {
    timeout: LIMIT_MS, windowsHide: true, maxBuffer: 64 * 1024 * 1024,
  });
  const text = [stdout, stderr].map((part) => decodeLog(part ?? Buffer.alloc(0))).join('\n');
  return { code: status, late: error?.code === 'ETIMEDOUT', text };
}

function judgeRun(title, { code, late, text }, ready) {
  const { errors, doubts, reason } = judgeLog('godot', text, { ready });
  const problems = errors.map((line) => `${title}: ${line}`);
  if (late) problems.push(`${title}: hung and was stopped after ${LIMIT_MS / 1000} seconds`);
  else if (code !== 0) problems.push(`${title}: ended with code ${code}`);
  if (ready && reason && errors.length === 0) {
    problems.push(`${title}: ${reason}, so the game never started`);
  }
  return { problems, notes: doubts.map((line) => `note: ${title}: ${line}`) };
}

const isImported = (folder) => {
  const cache = path.join(folder, '.godot', 'imported');
  return existsSync(cache) && readdirSync(cache).some((name) => /^icon\.svg-.*\.ctex$/.test(name));
};

const notRun = (reason) => ({ verdict: 'NOT RUN', passed: 0, total: 3, details: [reason] });

/** Makes the project and proves it. Refuses a folder that already has one of its files. */
export function proveGodot(folder, program, run = start) {
  if (!program) return notRun('Godot was not found: name it with --godot <program>');
  const version = run(program, ['--version']).text.match(/^(\d+)\.\d+/m);
  if (!version) {
    return notRun('the program does not report a Godot version: on Windows name the file with '
      + '"console" in its name');
  }
  if (version[1] !== '4') return notRun(`this project is for Godot 4, found was ${version[0]}`);
  const files = filesFor(path.basename(folder), version[0]);
  const there = Object.keys(files).filter((name) => existsSync(path.join(folder, name)));
  if (there.length > 0) return notRun(`already there: ${there.join(', ')}. Name a new folder`);

  mkdirSync(folder, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(folder, name), text, { flag: 'wx' });
  }
  const base = ['--headless', '--path', folder];
  const imported = run(program, [...base, '--import']);
  const played = run(program, [...base, '--quit-after', '60']);
  const log = path.join(folder, '.godot', 'first-project.log');
  mkdirSync(path.dirname(log), { recursive: true });
  writeFileSync(log, `== import\n${imported.text}\n== game\n${played.text}\n`);

  const [importing, playing] = [
    judgeRun('import', imported, null), judgeRun('game', played, READY),
  ];
  const steps = [
    importing.problems,
    isImported(folder) ? [] : ['import: Godot wrote no imported picture, whatever it reported'],
    playing.problems,
  ];
  const failures = steps.flat();
  return {
    verdict: failures.length > 0 ? 'FAIL' : 'PASS',
    passed: steps.filter((problems) => problems.length === 0).length, total: steps.length,
    details: [...failures, ...importing.notes, ...playing.notes], log,
  };
}

/** Was this file, and the log, written by the run that began at `started`? */
export function checkBuilt(built, started, logTime) {
  const begin = new Date(started).getTime() - CLOCK_MS;
  if (Number.isNaN(begin)) throw new Error('--started needs a time such as "2027-01-15 14:30"');
  if (logTime.getTime() < begin) return { problem: 'the log is older than the run' };
  const file = statSync(built, { throwIfNoEntry: false });
  if (!file?.isFile()) return { problem: `the run did not write ${built}` };
  const when = file.mtime.toLocaleString('sv-SE');
  if (file.size === 0) return { problem: `${built} is empty` };
  if (file.mtime.getTime() < begin) {
    return { problem: `${built} is from ${when}, before this run` };
  }
  return { problem: null, text: `written by this run: ${built}, ${file.size} bytes, ${when}` };
}

function readLog(engine, file, { ready, allow, built, started, code }) {
  const written = statSync(file).mtime;
  if (Boolean(built) !== Boolean(started)) {
    throw new Error('--built and --started belong together: an old file proves nothing');
  }
  const found = built ? checkBuilt(path.resolve(built), started, written) : null;
  const proof = /^0?$/.test(code ?? '') ? found : { problem: `the run ended with code ${code}` };
  const { verdict, errors, doubts, reason } = judgeLog(engine, decodeLog(readFileSync(file)),
    { ready, allow, proof });
  const isOld = Date.now() - written.getTime() > DAY_MS;
  const age = isOld ? [`note: this log is from ${written.toISOString().slice(0, 10)}, is it the `
    + 'run you mean?'] : [];
  return {
    verdict, passed: verdict === 'PASS' ? 1 : 0, total: 1, log: file,
    details: [...errors, ...[reason, proof?.text].filter(Boolean),
      ...doubts.map((line) => `note, look it up: ${line}`), ...age],
  };
}

function say(what, { verdict, passed, total, details, log }) {
  const shown = details.slice(0, MAX_ERRORS);
  if (details.length > shown.length) shown.push(`and ${details.length - shown.length} more`);
  console.log([`${verdict}  ${what}  ${passed}/${total}`, ...shown,
    `log: ${log ?? 'none, nothing was written'}`].join('\n'));
  return { PASS: 0, FAIL: 1, 'NOT RUN': 2 }[verdict];
}

function main(args) {
  const { values, positionals: [task, first, second] } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      godot: { type: 'string' }, ready: { type: 'string' },
      built: { type: 'string' }, started: { type: 'string' }, code: { type: 'string' },
      allow: { type: 'string', multiple: true, default: [] },
    },
  });
  if (task === 'godot' && first && !second) {
    const named = values.godot && path.resolve(values.godot);
    return say('first Godot project', proveGodot(path.resolve(first), named ?? findGodot()));
  }
  if (task === 'read' && ENGINES.includes(first) && second) {
    return say(`${first} log`, readLog(first, path.resolve(second), values));
  }
  throw new Error('usage: first-project.mjs godot <new folder>  or  '
    + `first-project.mjs read <${ENGINES.join('|')}> <log file>`);
}

if (startedDirectly(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  first project  0/0\n${error.message}`);
    process.exitCode = 2;
  }
}
