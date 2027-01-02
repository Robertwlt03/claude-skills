#!/usr/bin/env node
// Scans, builds, tests, packages and starts an Unreal project and prints one short verdict.
// Reads report and log instead of trusting an exit code.
//
// Start:  node unreal-check.mjs <scan|build|test|package|smoke|log> <project folder> [options]
// Needs:  Node 22 or later; every action except scan and log needs Unreal 5.8 or 5.9.
//         The Unreal commands come from the documentation and have not yet run on Windows.
//
//   --engine <folder>   engine root; otherwise UE_ROOT, the launcher's list, the usual folders
//   --out <folder>      logs and check-result.json, default <project>/Saved/Checks/<action>
//   --minutes <n>       time limit, default 60 (smoke: see --seconds)
//   --accept <file>     known harmless log lines, one "part of the line # reason" each
//   build:   --target game|editor (default editor)   --config Development|Test|Shipping
//   test:    --filter <name>, default the project's name   --minimum <n>, default counted in Source
//   package: --config, default Shipping
//   smoke:   --game <folder or program>   --seconds <n>, default 60   --expect <text in the log>
//            --args "<more arguments for the game>"
//   log:     --file <log>
//
// Starts only Unreal's own tools and the packaged game, stops only what it started, deletes only
// its own earlier reports, and sends nothing anywhere.

import { spawn } from 'node:child_process';
import {
  closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmSync,
  statSync, writeFileSync,
} from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { report } from './report.mjs';

const ALLOW = 'unreal-check: allow';
const SKIPPED_FOLDERS = new Set([
  'Binaries', 'DerivedDataCache', 'Intermediate', 'Saved', 'ThirdParty', '.git', 'node_modules',
]);
const EDITOR_MODULES = new Set(['Editor', 'EditorNoCommandlet', 'DeveloperTool', 'UncookedOnly']);
// Deleted before each test run, so its name must not meet a folder of the project.
const REPORT_FOLDER = 'unreal-check-report';
const AGENT_PLUGINS = new Set(['ModelContextProtocol', 'AllToolsets', 'PythonScriptPlugin']);

const POINTER = String.raw`(?:TObjectPtr<[^;]+>|(?:class\s+)?[UA][A-Z]\w*\s*\*)`;
const CONTAINER = String.raw`T(?:Array|Set|Map)<[^;()]*(?:TObjectPtr<|\b[UA][A-Z]\w*\s*\*)[^;()]*>`;
const START_VALUE = String.raw`(?:=\s*nullptr\s*|\{[^}]*\}\s*)?`;
const MEMBER = new RegExp(
  String.raw`^\s*(?:mutable\s+)?(?:${POINTER}|${CONTAINER})\s*\w+\s*${START_VALUE};`,
);
const ALWAYS_DEFINED = String.raw`(?:WITH_EDITOR|UE_BUILD_)\w*`;
const WRONG_IF = new RegExp(
  String.raw`^\s*#\s*(?:ifn?def\s+|(?:el)?if\b.*\bdefined\s*\(?\s*)${ALWAYS_DEFINED}`,
);

// Every rule sees one line without comments, plus where that line stands.
const LINE_RULES = [
  {
    name: 'constructor-helpers',
    hit: (line) => /\bConstructorHelpers\b/.test(line),
    message: 'ConstructorHelpers loads before the first frame; set a UPROPERTY in a child class',
  },
  {
    name: 'path-in-text',
    hit: (line, place) => !place.editorOnly && /"\/Game\//.test(line),
    message: 'asset path as text is invisible to the cook; use a soft reference in a UPROPERTY',
  },
  {
    name: 'always-true-ifdef',
    hit: (line) => WRONG_IF.test(line),
    message: 'this macro is always defined, as 0 or 1; write #if instead of #ifdef',
  },
  {
    name: 'unguarded-pointer',
    hit: (line, place) => place.header && MEMBER.test(line) && !place.afterProperty,
    message: 'object pointer without UPROPERTY can be collected while in use',
  },
  {
    name: 'constructor-work',
    hit: (line, place) => place.inConstructor && /\bAddDynamic\s*\(|\bGetWorld\s*\(/.test(line),
    message: 'constructors also run for the class default object; move this to BeginPlay',
  },
  {
    name: 'editor-only-call',
    hit: (line, place) => !place.editorOnly && /\bGetActorLabel\s*\(/.test(line),
    message: 'GetActorLabel does not exist in a packaged game; use a tag',
  },
];

const CRASH_LINES = [
  /\bFatal error\b/i, /Assertion failed:/, /Ensure condition failed:/, /Accessed None/,
  /=== Critical error: ===/,
];
const BAD_LINES = [
  ...CRASH_LINES, /missing usage flag/i, /PSO PRECACHING MISS/, /\bLog\w+: Error:/,
  /\bFailed to load\b/i,
];
const COMPILE_ERRORS = [
  /^\s*(?<file>.+?)\((?<line>\d+)(?:,\d+)?\)\s*:\s*(?:fatal )?error\s*(?<message>.*)$/i,
  /^\s*(?<file>.+?):(?<line>\d+):(?:\d+:)?\s*(?:fatal )?error:\s*(?<message>.*)$/i,
  /^\s*(?<file>\S+\.(?:obj|lib|dll|exe))\s*:\s*(?:fatal )?error\s+(?<message>LNK.*)$/i,
  /^(?<message>.*\b(?:LNK1104|Live Coding is active)\b.*)$/,
];

// ---------------------------------------------------------------- project and engine

/** Reads the .uproject in the folder; a path to the file itself works too. */
export function readProject(given) {
  const path = resolve(given);
  const isFile = path.endsWith('.uproject');
  const folder = isFile ? resolve(path, '..') : path;
  const all = existsSync(folder) ? readdirSync(folder) : [];
  const files = all.filter((f) => f.endsWith('.uproject'));
  const name = isFile ? basename(path) : files[0];
  if (!name || !files.includes(name)) throw new Error(`no .uproject in ${folder}`);
  if (!isFile && files.length > 1) throw new Error(`name one of ${files.join(', ')}`);
  const file = join(folder, name);
  return { file, folder, name: basename(name, '.uproject'), data: readJson(file) };
}

// Unreal writes some of its JSON with a byte order mark.
function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

/** Finds the engine and its version; `null` when there is none. */
export function findEngine(project, given, env = process.env, platform = process.platform) {
  const wanted = String(project.data.EngineAssociation ?? '');
  const usual = platform === 'win32'
    ? join(env.ProgramFiles ?? 'C:\\Program Files', 'Epic Games', `UE_${wanted}`)
    : join('/Users/Shared/Epic Games', `UE_${wanted}`);
  const folders = given ? [given] : [env.UE_ROOT, ...launcherEngines(wanted, env), usual];
  for (const folder of folders.filter(Boolean)) {
    const file = join(folder, 'Engine', 'Build', 'Build.version');
    if (!existsSync(file)) continue;
    const { MajorVersion, MinorVersion, PatchVersion } = readJson(file);
    return { folder: resolve(folder), version: `${MajorVersion}.${MinorVersion}.${PatchVersion}` };
  }
  return null;
}

function launcherEngines(wanted, env) {
  if (!env.ProgramData) return [];
  const list = join(env.ProgramData, 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat');
  if (!existsSync(list)) return [];
  const { InstallationList = [] } = readJson(list);
  return InstallationList.filter((e) => e.AppName === `UE_${wanted}`).map((e) => e.InstallLocation);
}

/** A project opened by another engine version is converted, and older engines cannot read it. */
function versionClash(project, engine) {
  const wanted = String(project.data.EngineAssociation ?? '');
  if (!/^\d+\.\d+$/.test(wanted) || engine.version.startsWith(`${wanted}.`)) return [];
  const message = `project is pinned to ${wanted}, engine is ${engine.version}`;
  return [{ file: basename(project.file), message }];
}

// ---------------------------------------------------------------- scan

function* filesBelow(folder) {
  if (!existsSync(folder)) return;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (SKIPPED_FOLDERS.has(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* filesBelow(path);
    else if (entry.isFile()) yield path;
  }
}

/** Blanks out comments and keeps strings and line numbers. */
export function withoutComments(text) {
  const parts = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  return text.replace(parts, (part) => (part[0] === '/' ? part.replace(/[^\n]/g, '') : part));
}

// Follows #if, #else and #endif, so code for the editor only is known as such.
function editorBlocks() {
  const open = [];
  return (line) => {
    if (/^\s*#\s*if/.test(line)) open.push(/^\s*#\s*if\s+WITH_EDITOR\w*\s*$/.test(line));
    else if (/^\s*#\s*(?:else|elif)/.test(line)) open[open.length - 1] = false;
    else if (/^\s*#\s*endif/.test(line)) open.pop();
    return open.some(Boolean);
  };
}

/** Findings of the line rules in one C++ file. */
export function scanCode(text, file) {
  const raw = text.split(/\r?\n/);
  const isEditorOnly = editorBlocks();
  const place = { header: /\.h(?:pp)?$/.test(file), inConstructor: false };
  const findings = [];
  let before = ''; // the text since the last finished statement
  withoutComments(text).split(/\r?\n/).forEach((line, index) => {
    place.editorOnly = isEditorOnly(line);
    place.afterProperty = /\bUPROPERTY\s*\(/.test(before);
    const starts = /^(?:\w[\w:<>*& ]*?\b)?(\w+)::(~?\w+)\s*\(/.exec(line);
    if (starts) place.inConstructor = starts[1] === starts[2];
    if (!raw[index].includes(ALLOW)) {
      for (const { name, hit, message } of LINE_RULES) {
        if (hit(line, place)) findings.push({ rule: name, file, line: index + 1, message });
      }
    }
    if (line.startsWith('}')) place.inConstructor = false;
    before = /[;{}]\s*$/.test(line) ? '' : `${before} ${line}`;
  });
  return findings;
}

function scanSettings(project) {
  const findings = [];
  const add = (rule, file, line, message) => findings.push({ rule, file, line, message });
  const own = basename(project.file);
  for (const plugin of project.data.Plugins ?? []) {
    const onlyEditor = String(plugin.TargetAllowList) === 'Editor';
    if (AGENT_PLUGINS.has(plugin.Name) && plugin.Enabled && !onlyEditor) {
      add('agent-plugin-in-game', own, undefined,
        `${plugin.Name} needs "TargetAllowList": ["Editor"] or it goes into the game`);
    }
  }
  const at59 = Number(String(project.data.EngineAssociation ?? '').split('.')[1]) >= 9;
  for (const path of filesBelow(join(project.folder, 'Config'))) {
    if (!path.endsWith('.ini')) continue;
    const file = relative(project.folder, path);
    readFileSync(path, 'utf8').split(/\r?\n/).forEach((line, index) => {
      if (/^\s*[+.]?(?:Action|Axis)Mappings\s*=/.test(line)) {
        add('old-input', file, index + 1, 'old input mapping; use Enhanced Input actions');
      }
      if (at59 && /^\s*r\.Lumen\.\w+\.HardwareRayTracing\s*=/.test(line)) {
        add('removed-setting', file, index + 1,
          'removed in 5.9; only r.Lumen.HardwareRayTracing is left');
      }
    });
  }
  return findings;
}

function scanModule(text, file) {
  const plain = withoutComments(text).split(/\r?\n/);
  const at = plain.findIndex((line) => /"(?:UnrealEd|Blutility|UMGEditor)"/.test(line));
  if (at < 0 || /\bbBuildEditor\b/.test(plain.slice(0, at + 1).join(' '))) return [];
  return [{
    rule: 'editor-module', file, line: at + 1,
    message: 'editor module in a game module; the packaged game will not build',
  }];
}

/** All findings in the project's own text files. */
export function scan(project) {
  const editorModules = new Set((project.data.Modules ?? [])
    .filter((m) => EDITOR_MODULES.has(m.Type)).map((m) => m.Name));
  const findings = scanSettings(project);
  let files = 0;
  for (const top of ['Source', 'Plugins']) {
    for (const path of filesBelow(join(project.folder, top))) {
      const file = relative(project.folder, path);
      if (file.split(/[\\/]/).some((part) => editorModules.has(part))) continue;
      const isModule = file.endsWith('.Build.cs');
      if (!isModule && !/\.(?:h|hpp|cpp|inl)$/.test(file)) continue;
      files += 1;
      const text = readFileSync(path, 'utf8');
      findings.push(...(isModule ? scanModule(text, file) : scanCode(text, file)));
    }
  }
  return { files, findings };
}

// ---------------------------------------------------------------- reading logs and reports

function acceptedLines(file) {
  if (!file) return [];
  return readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#')).map((line) => {
      const [part, reason] = line.split(/\s+#\s*/);
      if (!reason) throw new Error(`accepted line without "# reason": ${line}`);
      return part;
    });
}

/** Bad lines of a log, each text once, with the number of times it came up. */
export function readLog(text, { accepted = [], patterns = BAD_LINES } = {}) {
  const found = new Map();
  text.split(/\r?\n/).forEach((line, index) => {
    if (!patterns.some((p) => p.test(line)) || accepted.some((a) => line.includes(a))) return;
    // Timestamp and frame number differ for the same fault.
    const message = line.replace(/^(?:\[[^\]]*])+/, '').trim().slice(0, 200);
    const seen = found.get(message) ?? { line: index + 1, count: 0 };
    found.set(message, { ...seen, count: seen.count + 1 });
  });
  return [...found].map(([message, { line, count }]) => (
    { line, message: count > 1 ? `${message} (${count} times)` : message }));
}

/** Compiler, linker and header tool errors, each once. */
export function readBuildErrors(text) {
  const found = new Map();
  for (const line of text.split(/\r?\n/)) {
    const groups = COMPILE_ERRORS.map((p) => p.exec(line)?.groups).find(Boolean);
    if (!groups) continue;
    const message = groups.message.replace(/^[:\s]+/, '').trim();
    const number = groups.line ? Number(groups.line) : undefined;
    found.set(`${groups.file}:${number}:${message}`, { file: groups.file, line: number, message });
  }
  return [...found.values()];
}

/** Counts an automation report by its tests, never by its totals. */
export function readTestReport(data) {
  if (!Array.isArray(data?.tests)) {
    return { passed: 0, total: 0, failures: [], notRun: ['the report has no list of tests'] };
  }
  const result = { passed: 0, total: 0, failures: [], notRun: [] };
  for (const test of data.tests) {
    const name = test.fullTestPath ?? test.testDisplayName ?? 'unnamed test';
    const state = String(test.state ?? 'unknown').toLowerCase();
    if (['notrun', 'skipped'].includes(state)) {
      result.notRun.push(`${name} (${test.state})`);
      continue;
    }
    result.total += 1;
    if (state === 'success') result.passed += 1;
    else result.failures.push(testFailure(name, test));
  }
  return result;
}

function testFailure(name, test) {
  const entry = (test.entries ?? []).find((e) => /error/i.test(e.event?.type ?? ''));
  const why = entry?.event?.message ?? `ended as ${test.state ?? 'unknown'}, probably a crash`;
  const line = entry?.lineNumber > 0 ? entry.lineNumber : undefined;
  return { file: entry?.filename || undefined, line, message: `${name}: ${why}` };
}

/** How many tests the source declares below a name, so a misspelled filter cannot pass. */
export function declaredTests(project, filter) {
  const macro = /\bIMPLEMENT_(?:CUSTOM_)?(?:SIMPLE|COMPLEX)_AUTOMATION_TEST\s*\(([^)]*)/g;
  let count = 0;
  for (const path of filesBelow(join(project.folder, 'Source'))) {
    if (!path.endsWith('.cpp')) continue;
    for (const [, inside] of withoutComments(readFileSync(path, 'utf8')).matchAll(macro)) {
      const name = /"([^"]+)"/.exec(inside)?.[1] ?? '';
      if (name === filter || name.startsWith(`${filter}.`)) count += 1;
    }
  }
  return count;
}

// ---------------------------------------------------------------- starting Unreal

/**
 * One argument as Unreal reads it. On Windows Unreal looks at the raw command line and wants
 * the quotes after the equals sign, not around the whole argument as Node would set them.
 */
export function argument(key, value, platform = process.platform) {
  if (/["\r\n]/.test(value)) throw new Error(`quotes and line breaks are not allowed: ${value}`);
  return platform === 'win32' ? `-${key}="${value}"` : `-${key}=${value}`;
}

/** Program, arguments and options for one of the engine's batch files. */
export function batchCommand(file, args, platform = process.platform) {
  if (platform !== 'win32') return { program: file, args };
  const line = [`"${file}"`, ...args].join(' ');
  // cmd.exe replaces %NAME% even between quotes.
  if (line.includes('%')) throw new Error(`a percent sign in a path does not work here: ${line}`);
  return { program: 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], raw: true };
}

function projectArgument(project, platform) {
  return platform === 'win32' ? `"${project.file}"` : project.file;
}

const PLATFORMS = {
  win32: {
    target: 'Win64', build: ['Build.bat'], uat: 'RunUAT.bat', editor: 'UnrealEditor-Cmd.exe',
  },
  darwin: {
    target: 'Mac', build: ['Mac', 'Build.sh'], uat: 'RunUAT.sh', editor: 'UnrealEditor-Cmd',
  },
  linux: {
    target: 'Linux', build: ['Linux', 'Build.sh'], uat: 'RunUAT.sh', editor: 'UnrealEditor-Cmd',
  },
};

/** The command for build, test or package. */
export function commandFor(action, { project, engine, options, out, platform = process.platform }) {
  const names = PLATFORMS[platform];
  const batch = join(engine.folder, 'Engine', 'Build', 'BatchFiles');
  if (action === 'build') {
    const target = options.target === 'game' ? project.name : `${project.name}Editor`;
    const args = [target, names.target, options.config ?? 'Development',
      argument('Project', project.file, platform), '-WaitMutex'];
    return batchCommand(join(batch, ...names.build), args, platform);
  }
  if (action === 'package') {
    return batchCommand(join(batch, names.uat), [
      'BuildCookRun', argument('project', project.file, platform), `-platform=${names.target}`,
      `-clientconfig=${options.config ?? 'Shipping'}`, '-build', '-cook', '-stage', '-pak',
      '-iostore', '-prereqs', '-archive', argument('archivedirectory', options.archive, platform),
      '-unattended', '-utf8output',
    ], platform);
  }
  const commands = `Automation RunTest ${options.filter};Quit`;
  return {
    program: join(engine.folder, 'Engine', 'Binaries', names.target, names.editor),
    args: [
      projectArgument(project, platform), argument('ExecCmds', commands, platform),
      argument('ReportExportPath', join(out, REPORT_FOLDER), platform),
      '-unattended', '-nopause', '-nosplash', '-NullRHI', '-stdout', '-FullStdOutLogOutput',
    ],
    raw: platform === 'win32',
  };
}

/** Runs one program with its output in a file; stops it at the time limit. */
export function run({ program, args, raw = false }, { log, milliseconds }) {
  const output = openSync(log, 'w');
  const started = Date.now();
  return new Promise((done) => {
    let timer;
    const end = (result) => {
      clearTimeout(timer);
      closeSync(output);
      done({ seconds: (Date.now() - started) / 1000, timedOut: false, code: null, ...result });
    };
    const child = spawn(program, args, {
      stdio: ['ignore', output, output], windowsVerbatimArguments: raw,
      // Raw means that Node quotes nothing, not even the program's own path with its spaces.
      argv0: raw ? `"${program}"` : undefined,
    });
    let timedOut = false;
    timer = setTimeout(() => { timedOut = true; child.kill(); }, milliseconds);
    child.once('error', (error) => end({ error: error.message }));
    child.once('exit', (code) => end({ code, timedOut }));
  });
}

function endedBadly({ error, timedOut, seconds }) {
  if (error) return [`could not start: ${error}`];
  return timedOut ? [`stopped after ${Math.round(seconds)} seconds without an end`] : [];
}

// ---------------------------------------------------------------- actions

// What did not run is no failed check, so it does not count into the total.
function oneStep(failures, notRun) {
  const isDone = failures.length > 0 || notRun.length === 0;
  return { passed: isDone && !failures.length ? 1 : 0, total: isDone ? 1 : 0, failures, notRun };
}

function scanAction({ project, out }) {
  const { files, findings } = scan(project);
  const log = join(out, 'scan.log');
  const lines = findings.map((f) => `${f.file}:${f.line ?? ''} [${f.rule}] ${f.message}\n`);
  writeFileSync(log, lines.join(''));
  const notRun = files ? [] : ['no C++ in Source or Plugins; Blueprint graphs are not text'];
  const failures = findings.map(({ file, line, message }) => ({ file, line, message }));
  return { passed: failures.length ? 0 : files, total: files, failures, notRun, log };
}

async function buildAction(context) {
  const log = join(context.out, 'build.log');
  const ended = await context.start(commandFor('build', context), { ...context, log });
  const text = readFileSync(log, 'utf8');
  const failures = readBuildErrors(text);
  const notRun = endedBadly(ended);
  if (!failures.length && !notRun.length && ended.code !== 0) {
    failures.push({ message: `build ended with code ${ended.code}, no error line found` });
  }
  if (!failures.length && !notRun.length && !text.includes('Result: Succeeded')) {
    notRun.push('no "Result: Succeeded" in the log although the exit code is 0');
  }
  return { ...oneStep(failures, notRun), log };
}

async function testAction(context) {
  const { project, options, out, start } = context;
  const filter = options.filter ?? project.name;
  const declared = declaredTests(project, filter);
  const minimum = Number(options.minimum ?? Math.max(1, declared));
  const folder = join(out, REPORT_FOLDER);
  rmSync(folder, { recursive: true, force: true });
  const log = join(out, 'test.log');
  const command = commandFor('test', { ...context, options: { ...options, filter } });
  const ended = await start(command, { ...context, log });
  const file = join(folder, 'index.json');
  const result = existsSync(file) ? readTestReport(readJson(file))
    : { passed: 0, total: 0, failures: [], notRun: ['no report was written'] };
  const crashes = readLog(readFileSync(log, 'utf8'), {
    accepted: context.accepted, patterns: CRASH_LINES,
  });
  result.failures.push(...crashes.map((c) => ({ file: 'test.log', ...c })));
  result.notRun.push(...endedBadly(ended));
  if (ended.code && !result.failures.length && !result.notRun.length) {
    result.notRun.push(`the report is clean but the editor ended with code ${ended.code}`);
  }
  return { ...result, minimum, log };
}

async function packageAction(context) {
  const { project, options, out, start } = context;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archive = join(out, `${options.config ?? 'Shipping'}-${stamp}`);
  const log = join(out, 'package.log');
  const command = commandFor('package', { ...context, options: { ...options, archive } });
  const ended = await start(command, { ...context, log });
  const text = readFileSync(log, 'utf8');
  const failures = [
    ...readBuildErrors(text),
    ...readLog(text, { accepted: context.accepted }).map((f) => ({ file: 'package.log', ...f })),
  ];
  const notRun = endedBadly(ended);
  if (!notRun.length && !text.includes('BUILD SUCCESSFUL')) {
    failures.push({ message: `no "BUILD SUCCESSFUL" in the log, exit code ${ended.code}` });
  }
  if (!notRun.length && !findGame(archive, project.name)) {
    failures.push({ message: `no program for ${project.name} in ${archive}` });
  }
  return { ...oneStep(failures, notRun), log };
}

/** The real game program, not the small starter beside it; the newest one wins. */
export function findGame(folder, name) {
  if (!folder || !existsSync(folder)) return null;
  if (statSync(folder).isFile()) return folder;
  const inside = /(?:[\\/]Binaries[\\/](?:Win64|Linux)|\.app[\\/]Contents[\\/]MacOS)[\\/][^\\/]+$/;
  const programs = [...everyFile(folder)].filter((path) => {
    const file = basename(path);
    const rest = file.slice(name.length).replace(/\.exe$/, '');
    return inside.test(path) && file.startsWith(name) && /^(?:-\w+-(?:Shipping|Test))?$/.test(rest);
  });
  return programs.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null;
}

// A package contains folders called Binaries, which the scan of the source leaves out.
function* everyFile(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* everyFile(path);
    else if (entry.isFile()) yield path;
  }
}

async function smokeAction(context) {
  const { project, options, out, start } = context;
  const log = join(out, 'game.log');
  rmSync(log, { force: true });
  const packages = join(project.folder, 'Saved', 'Checks', 'package');
  const program = findGame(options.game ? resolve(options.game) : packages, project.name);
  if (!program) return { ...oneStep([], ['no packaged game found; run package first']), log };
  // Without the cleared cache the driver hides shader stutter from the second start on.
  const args = [argument('abslog', log), '-unattended', '-clearPSODriverCache',
    ...(options.args ?? '').split(/\s+/)]
    .filter(Boolean);
  const seconds = Number(options.seconds ?? 60);
  const ended = await start({ program, args, raw: process.platform === 'win32' },
    { log: join(out, 'output.log'), milliseconds: seconds * 1000 });
  const text = existsSync(log) ? readFileSync(log, 'utf8') : '';
  return { ...judgeSmoke({ ended, text, options, accepted: context.accepted }), log };
}

/** Judges a started game by how it ended and by its log. */
export function judgeSmoke({ ended, text, options, accepted = [] }) {
  const failures = readLog(text, { accepted }).map((f) => ({ file: 'game.log', ...f }));
  const notRun = ended.error ? [`could not start: ${ended.error}`] : [];
  const { expect } = options;
  const met = Boolean(expect) && text.includes(expect);
  if (!text && !ended.error) {
    notRun.push('the game wrote no log; Shipping does not, use Development');
  }
  if (text && expect && !met) failures.push({ message: `"${expect}" never came up in the log` });
  if (!ended.error && !ended.timedOut && (ended.code !== 0 || !met)) {
    failures.push({
      message: `the game closed after ${Math.round(ended.seconds)} seconds, code ${ended.code}`,
    });
  }
  return oneStep(failures, notRun);
}

function logAction({ options, accepted }) {
  if (!options.file) throw new Error('log needs --file <log>');
  const text = readFileSync(options.file, 'utf8');
  const notRun = text.trim() ? [] : ['the log is empty'];
  const failures = readLog(text, { accepted }).map((f) => ({ file: basename(options.file), ...f }));
  return { ...oneStep(failures, notRun), log: resolve(options.file) };
}

const ACTIONS = {
  scan: scanAction, build: buildAction, test: testAction, package: packageAction,
  smoke: smokeAction, log: logAction,
};
const NEEDS_ENGINE = new Set(['build', 'test', 'package']);

const OPTIONS = Object.fromEntries([
  'engine', 'out', 'minutes', 'accept', 'target', 'config', 'filter', 'minimum', 'game', 'seconds',
  'expect', 'args', 'file',
].map((name) => [name, { type: 'string' }]));

/** Runs one action and returns the exit code: 0 pass, 1 fail, 2 not run or incomplete. */
export async function main(argv, { start = run, env = process.env } = {}) {
  // parseArgs refuses a separate value that starts with a dash, as every --args value does.
  const at = argv.indexOf('--args');
  const given = at < 0 || at + 1 >= argv.length ? argv
    : [...argv.slice(0, at), `--args=${argv[at + 1]}`, ...argv.slice(at + 2)];
  const { values: options, positionals: [action, folder] } = parseArgs({
    args: given, options: OPTIONS, allowPositionals: true,
  });
  if (!Object.hasOwn(ACTIONS, action ?? '') || !folder) {
    throw new Error(`give an action (${Object.keys(ACTIONS).join(', ')}) and a project folder`);
  }
  for (const key of ['minutes', 'minimum', 'seconds']) {
    if (options[key] && !(Number(options[key]) > 0)) throw new Error(`--${key} needs a number`);
  }
  const project = readProject(folder);
  const out = resolve(options.out ?? join(project.folder, 'Saved', 'Checks', action));
  mkdirSync(out, { recursive: true });
  rmSync(join(out, 'check-result.json'), { force: true });
  const engine = findEngine(project, options.engine, env);
  const context = {
    project, engine, options, out, start, accepted: acceptedLines(options.accept),
    milliseconds: Number(options.minutes ?? 60) * 60000,
  };
  const blocked = NEEDS_ENGINE.has(action) && blockedBy(context);
  const result = blocked || await ACTIONS[action](context);
  return report({
    what: `unreal ${action}`, tool: 'unreal-check', engine: 'unreal',
    engineVersion: engine?.version ?? String(project.data.EngineAssociation ?? 'unknown'),
    project: project.folder, ...result,
  }, out);
}

// A missing engine or a wrong version stops the action before the project could be converted.
function blockedBy({ project, engine, out }) {
  const log = join(out, 'check-result.json');
  if (!engine) return { ...oneStep([], ['no engine found; give --engine or set UE_ROOT']), log };
  const clash = versionClash(project, engine);
  return clash.length ? { ...oneStep(clash, []), log } : null;
}

const isStarted = process.argv[1]
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (isStarted) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  ${error.message}`);
    process.exitCode = 2;
  }
}
