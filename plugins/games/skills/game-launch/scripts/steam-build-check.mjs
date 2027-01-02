// Checks the files of a Steam build before a person uploads it: scripts, folders, what each depot
// would hold, leftovers of development, keys, and a build that would go live by itself.
//
// Start:  node steam-build-check.mjs <app_build.vdf> --app <App ID> --launch <program in depot>
//         Options: --launch may be given again for each system, --out <folder for the log>
// Needs:  Node 22 or later, no packages, no network, no login. Reads the script, the depots'
//         scripts, all files they name, and scripts and settings (.bat, .json, .env ...) beside
//         the script and one folder up. Prints no secret it finds, only kind, file and line.
//         Writes steam-build-check.log and check-result.json into
//         launch-check/steam-build-check beside the script. Uploads nothing, starts nothing.
// Exit:   0 clean, 1 findings, 2 not readable or something could not be checked.
import { Buffer } from 'node:buffer';
import { closeSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { folderFrom, readBuild } from './depot-files.mjs';
import { clearOld, Findings, finish, orRefuse, startedDirectly } from './result.mjs';
import { KNOWN_KINDS, secretsInCommands, secretsInGame } from './secrets.mjs';
import { checkScripts } from './vdf-rules.mjs';

const MB = 1_000_000;
const SEARCHED = 20 * MB; // larger files are not searched for keys, and the result says so
const SAMPLE_APPS = new Set(['480', '1000']); // from Valve's example game and example scripts
const SAMPLE_DEPOTS = new Set(['1001', '1002']);

const LEFTOVERS = [
  [/(^|\/)steam_appid\.txt$/i, 'is for development only, Valve asks to leave it out'],
  [/\.(pdb|ilk)$|\.dSYM\//i, 'is debug data'],
  [/(DoNotShip|DontShipItWithYourGame)[^/]*\//i, 'is debug data of Unity, its folder says so'],
  [/(^|\/)((vcruntime|msvcp|concrt)\d+(_\w+?)?d|ucrtbased)\.dll$/i,
    'belongs to a debug build, which does not start on players\' computers'],
  [/(^|\/)(\.git|\.svn|\.claude|node_modules)\//i, 'is part of the workshop, not of the game'],
  [/(^|\/)(app|depot)_build[^/]*\.vdf$/i, 'is a build script'],
];
const KEY_FILES = new RegExp(String.raw`(^|/)(\.env[^/]*|config\.vdf|loginusers\.vdf|ssfn\d+|`
  + String.raw`[^/]+\.(p12|pfx|jks|keystore|ppk))$`, 'i');
const START_FILE = /\.(bat|cmd|ps1|sh|txt|ya?ml|json|toml|ini|cfg|env|py|m?js|vdf)$/i;
const PROGRAMS = ['4d5a', '7f454c46', 'cffaedfe', 'cafebabe']; // Windows, Linux, macOS, macOS

function isProgram({ file, size }) {
  if (size < 4) return false;
  const start = Buffer.alloc(4);
  const handle = openSync(file, 'r');
  try {
    readSync(handle, start, 0, 4, 0);
  } finally {
    closeSync(handle);
  }
  return PROGRAMS.some((magic) => start.toString('hex').startsWith(magic));
}

function checkApp(found, build, wanted) {
  found.expect(/^\d+$/.test(build.id), `"AppID" is "${build.id}", it must be a number`);
  found.expect(!SAMPLE_APPS.has(build.id), `"AppID" ${build.id} is the number of Valve's example`);
  if (wanted === undefined) {
    found.notRun.push(`App ID ${build.id} was not compared, start with --app <your App ID>`);
  } else {
    found.expect(build.id === wanted, `"AppID" is ${build.id}, your game is ${wanted}`);
  }
  const toAll = /^(default|public)$/i.test(build.setLive.trim());
  found.expect(!toAll, `"SetLive" is "${build.setLive}": an upload never goes straight to all `
    + 'players, leave it empty or name a test branch');
  if (build.setLive && !toAll) {
    found.hints.push(`the upload goes live on branch "${build.setLive}" at once: is it private?`);
  }
  if (build.local) found.hints.push('"Local" is set: this run uploads nothing to Steam');
  if (build.preview) found.hints.push('"Preview" is 1: this run uploads nothing');
  found.expect(build.depots.length > 0, 'the script names no depot');
}

/** Steam's own cache in the content folder would be uploaded with the game. */
function checkOutput(found, build) {
  const output = build.output && folderFrom(build.base, build.output);
  if (!output) return;
  const roots = new Set(build.depots.map(({ root }) => root).filter(Boolean));
  for (const root of roots) {
    found.expect(!isInside(root, output),
      `"BuildOutput" lies inside the content folder ${root}, its logs would ship`);
  }
}

function isInside(folder, place) {
  const way = path.relative(folder, place);
  return way === '' || (!way.startsWith('..') && !path.isAbsolute(way));
}

/** At most one message per kind and depot, so a thousand debug files do not hide the rest. */
function expectNone(found, name, files, problem) {
  const [one] = files;
  const more = files.length > 1 ? ` (and ${files.length - 1} more)` : '';
  found.expect(files.length === 0, `${name}: ${one?.name}${more} ${problem}`);
}

function checkKeys(found, name, files) {
  expectNone(found, name, files.filter((file) => KEY_FILES.test(file.name)),
    'can hold keys or a login');
  const hits = new Map();
  for (const file of files.filter(({ size }) => size <= SEARCHED)) {
    for (const { kind, line } of secretsInGame(file.name, readFileSync(file.file, 'latin1'))) {
      hits.set(kind, [...hits.get(kind) ?? [], { name: `${file.name}, line ${line},` }]);
    }
  }
  found.total += 1; // the search itself, which passes if it finds nothing
  for (const [kind, list] of hits) {
    expectNone(found, name, list, `holds ${kind}: take it out and replace the key`);
  }
  const large = files.filter(({ size }) => size > SEARCHED).length;
  if (large > 0) found.hints.push(`${name}: ${large} file(s) over 20 MB not searched for keys`);
}

function checkDepot(found, depot) {
  const name = `depot ${depot.id}`;
  found.expect(/^\d+$/.test(depot.id) && !SAMPLE_DEPOTS.has(depot.id),
    `${name}: take the number from your game's SteamPipe page`);
  if (depot.foreign) {
    found.notRun.push(`${name}: "${depot.foreign}" is on a Windows computer, run this there`);
    return;
  }
  if (!found.expect(!depot.problem, `${name}: ${depot.problem}`)) return;
  for (const local of depot.emptyMappings) {
    found.expect(false, `${name}: "LocalPath" "${local}" matches no file in ${depot.root}`);
  }
  for (const text of depot.unusedExclusions) {
    found.hints.push(`${name}: "FileExclusion" "${text}" matches nothing, is it spelled right?`);
  }
  if (!found.expect(depot.files.length > 0, `${name}: is empty`)) return;
  for (const [wanted, problem] of LEFTOVERS) {
    expectNone(found, name, depot.files.filter((file) => wanted.test(file.name)), problem);
  }
  checkKeys(found, name, depot.files);
}

function checkLaunch(found, files, launch) {
  if (files.length === 0) return;
  found.expect(files.some(isProgram), 'no depot holds a program for Windows, macOS or Linux');
  if (launch.length === 0) {
    found.notRun.push('launch options were not compared, start with --launch <program in depot>');
  }
  const targets = files.map(({ target }) => target);
  for (const option of launch) {
    const wanted = option.replaceAll('\\', '/').replace(/^\.\//, '');
    const exact = targets.includes(wanted) || targets.some((one) => one.startsWith(`${wanted}/`));
    const similar = targets.find((one) => one.toLowerCase().endsWith(
      path.posix.basename(wanted).toLowerCase()));
    const withArguments = targets.some((one) => wanted.startsWith(`${one} `));
    found.expect(exact, `launch option "${option}" is in no depot`
      + `${withArguments ? ', give --launch the program without its arguments' : ''}`
      + `${similar ? `, but "${similar}" is` : ''}`);
  }
}

/** Files around the build often hold the login. What was found is never printed. */
function checkStartFiles(found, folder) {
  for (const place of [folder, path.dirname(folder)]) {
    const files = readdirSync(place, { withFileTypes: true })
      .filter((entry) => entry.isFile() && START_FILE.test(entry.name))
      .map((entry) => path.join(place, entry.name))
      .filter((file) => statSync(file).size < MB);
    for (const file of files) {
      const hits = secretsInCommands(file, readFileSync(file, 'utf8'));
      found.expect(hits.length === 0, `${file}, line ${hits[0]?.line}, holds ${hits[0]?.kind} in `
        + 'clear text: take it out and replace it');
    }
  }
}

function describe(depot) {
  const size = depot.files.reduce((sum, file) => sum + file.size, 0);
  const newest = Math.max(...depot.files.map(({ changed }) => changed));
  return `depot ${depot.id}: ${depot.files.length} files, ${(size / MB).toFixed(1)} MB, newest `
    + `from ${new Date(newest).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** Files that no depot takes, which often means a folder was forgotten in a mapping. */
function leftBehind(depots) {
  const touched = new Set(depots.flatMap((depot) => [...depot.touched]));
  const every = new Set(depots.flatMap((depot) => depot.all.map(({ file }) => file)));
  return [...every].filter((file) => !touched.has(file));
}

export function checkBuild(build, { app, launch = [] } = {}) {
  const found = new Findings();
  checkApp(found, build, app);
  checkScripts(found, build);
  checkOutput(found, build);
  for (const depot of build.depots) checkDepot(found, depot);
  const read = build.depots.filter(({ root }) => root);
  checkLaunch(found, read.flatMap(({ files }) => files), launch);
  checkStartFiles(found, build.base);
  const filled = read.filter(({ files }) => files.length > 0).map(describe);
  const behind = leftBehind(read);
  if (behind.length > 0) {
    found.hints.push(`${behind.length} file(s) go into no depot, first: ${behind[0]}`);
  }
  found.hints.push(`the search for keys knows ${KNOWN_KINDS} kinds and some names, `
    + 'it is no guarantee', ...filled);
  const list = read.flatMap(({ id, files }) => files.map(({ target }) => `  ${id}  ${target}`));
  return { found, details: [...NOT_SEEN, '', 'Files per depot:', ...list] };
}

const NOT_SEEN = ['Not checked, a person has to look in Steamworks:',
  '- whether every depot is in the store package and the Developer Comp package',
  '- launch options, redistributables and branches as published there',
  '- what Steam\'s own preview says: this script only imitates its rules for files',
  '- what is packed inside archives such as .pck, .pak or .assets',
  '- whether the game starts from Steam on a computer without tools'];

function run(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    app: { type: 'string' }, launch: { type: 'string', multiple: true }, out: { type: 'string' },
  } });
  if (positionals.length !== 1) {
    throw new Error('usage: steam-build-check.mjs <app_build.vdf> --app <id> --launch <program>');
  }
  const folder = path.resolve(values.out
    ?? path.join(path.dirname(positionals[0]), 'launch-check', 'steam-build-check'));
  clearOld(folder);
  const build = readBuild(positionals[0]);
  if (build.depots.some(({ root }) => root && isInside(root, folder))) {
    throw new Error('the log would land in the content folder and ship: choose another --out');
  }
  const { found, details } = checkBuild(build, values);
  return finish({ tool: 'steam-build-check', what: 'Steam build files', found, details, folder });
}

if (startedDirectly(import.meta.url)) process.exitCode = orRefuse('Steam build files', run);
