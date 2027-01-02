// Keeps a copy of the last build that passed its check, and puts it back when a later change made
// play worse. For projects where nobody asked for a commit; a clean commit does the same.
//
// Start:  node best-build.mjs keep <project> --result <check-result.json> [--replay <file>]
//         node best-build.mjs back <project>         shows what it would change, changes nothing
//         node best-build.mjs back <project> --yes   does what the call before has shown
// Needs:  Node 22 or later, no packages. Close the engine's editor before "back --yes".
// Writes: <project>/.best/ and, with "back --yes", the project's own files. What that replaces or
//         takes out is moved to .best/undone-<time>/. If a step fails, all steps are taken back.
//         Never follows a link. Files it does not cover are named, and those that changed listed.
//         Exit 0 done, 1 refused, 2 nothing done: a plan to confirm, a wrong call or no copy.

import { createHash } from 'node:crypto';
import {
  constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmSync, rmdirSync, statSync, utimesSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildOf, LEFT_OUT, otherFiles, projectFiles } from './game-files.mjs';
import { isFromGame } from './report.mjs';

const MOST_MEGABYTES = 2000; // judgment: above this, version control is the better copy

class Refused extends Error {}
const need = (holds, message) => { if (!holds) throw new Refused(message); };
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** What stands at a path, a link as a link, or undefined; also where a file stands above it. */
function entryAt(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes(error.code)) return undefined;
    throw error;
  }
}

/** Refuses a path that is a link, or that lies behind one. Windows junctions count as links. */
function refuseLinks(project, path) {
  const parts = path.split('/');
  parts.forEach((_, index) => {
    const part = parts.slice(0, index + 1).join('/');
    need(!entryAt(join(project, part))?.isSymbolicLink(),
      `${part} is a link and may lead outside the project; nothing was changed`);
  });
}

function copy(from, to, file) {
  const target = join(to, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(from, file), target, constants.COPYFILE_FICLONE);
}

const listed = (title, files) => (files.length ? [`${title}:`, ...files.map((f) => `  ${f}`)] : []);
const notCovered = () => listed('Not covered, neither kept nor put back', LEFT_OUT);

function keep(project, { result, replay }) {
  need(result && existsSync(result), 'keep needs --result <check-result.json> of a passed run');
  const run = readJson(result);
  const { verdict, build } = run;
  need(verdict === 'PASS' && isFromGame(run), `no passed run of the game: ${run.tool} ${verdict}`);
  const now = buildOf(project);
  need(build === now, `the check saw build ${build}, the game is now ${now}: run it again`);
  need(!replay || existsSync(replay), `no such replay: ${replay}`);
  const files = projectFiles(project);
  const size = files.reduce((sum, file) => sum + statSync(join(project, file)).size, 0) / 1e6;
  need(size <= MOST_MEGABYTES, `${Math.round(size)} MB are too much to copy: ask for a commit`);

  const fresh = join(project, '.best', 'new');
  rmSync(fresh, { recursive: true, force: true });
  for (const file of files) copy(project, join(fresh, 'files'), file);
  copyFileSync(result, join(fresh, 'check-result.json'));
  if (replay) copyFileSync(replay, join(fresh, basename(replay)));
  writeFileSync(join(fresh, 'kept.json'),
    `${JSON.stringify({ build, files, others: otherFiles(project) })}\n`);
  const kept = join(project, '.best', 'kept');
  rmSync(kept, { recursive: true, force: true });
  renameSync(fresh, kept);
  console.log([`KEPT  build ${now}, ${files.length} files, ${size.toFixed(1)} MB in ${kept}`,
    ...notCovered()].join('\n'));
  return 0;
}

// ---- What "back" would do --------------------------------------------------------------------

const isSame = (a, b) => statSync(a).size === statSync(b).size
  && readFileSync(a).equals(readFileSync(b));

/** Files left out of the copy that are new, gone or changed since "keep". */
function changedOthers(project, before) {
  const now = otherFiles(project);
  return [...new Set([...Object.keys(before), ...Object.keys(now)])].sort()
    .filter((path) => before[path] !== now[path])
    .map((path) => {
      if (!(path in now)) return `${path} (gone)`;
      return path in before ? path : `${path} (new)`;
    });
}

/** Names are compared exactly, so that Rules.js and rules.js are two files on every disk. */
function planBack(project, kept) {
  const { build, files, others } = readJson(join(kept, 'kept.json'));
  const source = join(kept, 'files');
  need(buildOf(source) === build && projectFiles(source).join('\n') === files.join('\n'),
    'the kept copy itself was changed; nothing was changed');
  const current = new Set(projectFiles(project));
  const wanted = new Set(files);
  const plan = {
    build,
    replaced: files.filter((f) => current.has(f) && !isSame(join(source, f), join(project, f))),
    missing: files.filter((file) => !current.has(file)),
    added: [...current].filter((file) => !wanted.has(file)),
  };
  for (const file of [...files, ...plan.added]) refuseLinks(project, file);
  const seen = [...plan.replaced, ...plan.added].map((file) => {
    const { size, mtimeMs } = statSync(join(project, file));
    return [file, size, mtimeMs];
  });
  const id = createHash('sha256').update(JSON.stringify([plan, seen])).digest('hex');
  return { ...plan, id, others: changedOthers(project, others) };
}

const describe = ({ replaced, missing, added, others }) => [
  ...listed('Replaced by the kept version', replaced),
  ...listed('Missing now, put back', missing),
  ...listed('Added since "keep", taken out, perhaps somebody\'s own work', added),
  ...notCovered(),
  ...listed('Of these, changed since "keep" and left as they are', others),
];

// ---- Doing it, and taking it back ------------------------------------------------------------

/** Does steps that can be taken back in reverse order. */
class Steps {
  #undo = [];

  move(from, to) {
    renameSync(from, to);
    this.#undo.push(() => renameSync(to, from));
  }

  makeFolder(path) {
    mkdirSync(path);
    this.#undo.push(() => rmdirSync(path));
  }

  /** Removes a folder that became empty; one that still holds something stays. */
  dropEmpty(path) {
    if (readdirSync(path).length > 0) return false;
    rmdirSync(path);
    this.#undo.push(() => mkdirSync(path));
    return true;
  }

  takeBack() {
    while (this.#undo.length > 0) {
      this.#undo.at(-1)();
      this.#undo.pop();
    }
  }
}

/** Moves a file aside and removes the folders that are empty without it. */
function moveAside(steps, { project, aside, file }) {
  mkdirSync(dirname(join(aside, file)), { recursive: true });
  steps.move(join(project, file), join(aside, file));
  let folder = dirname(file);
  while (folder !== '.' && steps.dropEmpty(join(project, folder))) folder = dirname(folder);
}

/** Makes sure that a folder exists with exactly this spelling. */
function ensureFolder(steps, project, folder) {
  if (folder === '.') return;
  const above = dirname(folder);
  ensureFolder(steps, project, above);
  const names = readdirSync(join(project, above));
  const name = basename(folder);
  if (names.includes(name)) return;
  const path = join(project, folder);
  if (!entryAt(path)) {
    steps.makeFolder(path);
    return;
  }
  // The disk ignores case, and the folder is there with other capitals.
  const plain = (text) => text.normalize().toLowerCase();
  const other = names.find((one) => plain(one) === plain(name));
  steps.move(join(project, above, other), path);
}

function putBack(steps, { project, stage, file }) {
  ensureFolder(steps, project, dirname(file));
  const target = join(project, file);
  if (entryAt(target)) throw new Error(`something else stands at ${file}`);
  steps.move(join(stage, file), target);
}

function exchange(steps, { project, plan, aside, stage }) {
  for (const file of [...plan.replaced, ...plan.added]) moveAside(steps, { project, aside, file });
  for (const file of [...plan.replaced, ...plan.missing]) putBack(steps, { project, stage, file });
  need(buildOf(project) === plan.build,
    'the result is not the kept build: a hidden or .gdignore file may differ');
}

function carryOut(project, plan, places) {
  const steps = new Steps();
  const { stage, aside } = places;
  rmSync(stage, { recursive: true, force: true });
  // New file times on purpose: compilers skip a source that is older than what they built from it.
  for (const file of [...plan.replaced, ...plan.missing]) {
    copy(places.source, stage, file);
    utimesSync(join(stage, file), new Date(), new Date());
  }
  try {
    exchange(steps, { project, plan, aside, stage });
  } catch (error) {
    try {
      steps.takeBack();
    } catch (second) {
      throw new Refused(`${error.message}; taking it back stopped too: ${second.message}. `
        + `The project is half changed, its own files lie in ${aside}`);
    }
    throw new Refused(`${error.message}; everything is as it was before`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function back(project, { yes }) {
  const best = join(project, '.best');
  const kept = join(best, 'kept');
  if (!existsSync(join(kept, 'kept.json'))) throw new Error('no build was kept in .best');
  const plan = planBack(project, kept);
  const count = plan.replaced.length + plan.missing.length + plan.added.length;
  const note = join(best, 'plan.txt');
  if (count === 0) {
    console.log([`SAME  the covered files are those of build ${plan.build}, nothing to put back`,
      ...describe(plan)].join('\n'));
    return 0;
  }
  const isShown = existsSync(note) && readFileSync(note, 'utf8') === plan.id;
  if (!yes || !isShown) {
    writeFileSync(note, plan.id);
    const why = yes ? 'no plan was shown for this state of the files; ' : '';
    console.log([`PLAN  back to build ${plan.build}: ${why}nothing was changed yet`,
      ...describe(plan), 'Ask the person. After a yes: the same call with --yes.'].join('\n'));
    return 2;
  }
  rmSync(note);
  const aside = join(best, `undone-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  carryOut(project, plan, { source: join(kept, 'files'), stage: join(best, 'stage'), aside });
  console.log([`BACK  the covered files are those of build ${plan.build} again`, ...describe(plan),
    ...(existsSync(aside) ? [`The undone version lies in ${aside}`] : []),
    'Run the check again: older proofs do not count.'].join('\n'));
  return 0;
}

function main(args) {
  const { values, positionals: [action, folder] } = parseArgs({
    args,
    allowPositionals: true,
    options: { result: { type: 'string' }, replay: { type: 'string' }, yes: { type: 'boolean' } },
  });
  if (!['keep', 'back'].includes(action) || !folder) throw new Error('say keep or back, and where');
  const project = realpathSync(resolve(folder));
  for (const name of ['kept', 'new', 'stage', 'plan.txt']) refuseLinks(project, `.best/${name}`);
  return action === 'keep' ? keep(project, values) : back(project, values);
}

if (process.argv[1]
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.on('SIGINT', () => {}); // Ctrl+C waits for the end instead of leaving half a project
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`${error instanceof Refused ? 'REFUSED' : 'NOT RUN'}  ${error.message}`);
    process.exitCode = error instanceof Refused ? 1 : 2;
  }
}
