// Checks the requirement list in PLAN.md: every line marked "proven" needs a proof file that a
// check of the running game wrote, for this build, after the last change to the game. A line
// that is "never run" (only written) keeps the plan from passing; a second one is a failure.
//
// Start:  node plan-check.mjs <project> [--plan PLAN.md] [--finished]
//         --finished: a line that is not proven fails too; use it before the word "finished".
// Needs:  Node 22 or later, no packages. Starts nothing and never changes the plan.
// Writes: <project>/.check/plan/ (log, check-result.json), nothing else.
//         Exit 0 pass, 1 fail, 2 not run or incomplete.
// It finds stale, missing and hand-written proofs, not a check result forged on purpose, and it
// does not judge whether the quoted test really shows what the requirement says.

import {
  closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, rmSync,
  statSync, writeFileSync,
} from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildOf, gameFiles, lastChange } from './game-files.mjs';
import { isFromGame, report } from './report.mjs';
import { testIn, testNames } from './test-names.mjs';

const NEVER_RUN = 'never run';
const STATES = new Set(['open', NEVER_RUN, 'built', 'proven']);
const TEXT = new Set(['.log', '.txt', '.json', '.jsonl', '.xml', '.csv']);
// First bytes of PNG, JPEG, GIF, WebP and AVI, MP4, WebM.
const PICTURE =
  /^(?:89504e47|ffd8ff|47494638|52494646.{8}(?:57454250|41564920)|.{8}66747970|1a45dfa3)/;
const PICTURES = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avi', '.mp4', '.webm']);
const RESULT = 'check-result.json';
const ROOM = 2000; // milliseconds: some disks store times only in steps of two seconds

// ---- Reading the plan ------------------------------------------------------------------------

const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/)
  .map((cell) => cell.replaceAll('\\|', '|').trim());
const bare = (cell = '') => cell.replace(/[*_`]/g, '').trim().toLowerCase();

/** The lines of a text, empty where they belong to a code block or an HTML comment. */
function visibleLines(text) {
  let fence = null;
  let isComment = false;
  return text.split(/\r?\n/).map((line) => {
    if (isComment) {
      isComment = !line.includes('-->');
      return '';
    }
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (mark?.startsWith(fence)) fence = null;
      return '';
    }
    if (mark) {
      fence = mark;
      return '';
    }
    const shown = line.replace(/<!--.*?-->/g, '');
    isComment = shown.replace(/`[^`]*`/g, '').includes('<!--');
    return isComment ? '' : shown;
  });
}

/** Every line of each visible table with the columns "State" and "Proof". */
export function requirementsIn(text) {
  const found = [];
  let columns = null;
  visibleLines(text).forEach((line, index) => {
    if (!line.trim().startsWith('|')) {
      columns = null;
      return;
    }
    const cells = cellsOf(line);
    if (!columns) {
      columns = cells.map(bare);
      return;
    }
    const isRuler = cells.every((cell) => /^:?-+:?$/.test(cell));
    if (isRuler || !columns.includes('state') || !columns.includes('proof')) return;
    const cell = (name) => cells[columns.indexOf(name)] ?? '';
    found.push({
      line: index + 1, number: cells[0], check: cell('check'), state: bare(cell('state')),
      proof: cell('proof'),
    });
  });
  return found;
}

/** Files, quoted words and build that a proof cell names. */
export function proofIn(text) {
  const cell = text.replace(/[\u201c-\u201f]/g, '"');
  const quotes = [...cell.matchAll(/"([^"]+)"/g)].map(([, text]) => text);
  const rest = cell.replace(/"[^"]*"/g, ' ');
  const isFile = (text) => /\.[a-z]\w{1,4}$/i.test(text) && !/^\w+:\/\//.test(text);
  const marked = [...rest.matchAll(/`([^`]+)`|]\(([^)]+)\)/g)].map(([, a, b]) => a ?? b);
  const words = rest.replace(/`[^`]*`|\[[^\]]*]\([^)]*\)/g, ' ').split(/[\s,;()]+/);
  return {
    files: [...marked, ...words].filter(isFile),
    quotes,
    build: /\bbuild\s+`?([0-9a-f]{10})\b/i.exec(rest)?.[1].toLowerCase(),
  };
}

// ---- Judging one proof -----------------------------------------------------------------------

const bad = (message) => ({ bad: message });
const unsure = (message) => ({ unsure: message });
const timeOf = (file) => statSync(file).mtimeMs;

function isPicture(file) {
  const start = Buffer.alloc(12);
  const handle = openSync(file, 'r');
  readSync(handle, start, 0, 12, 0);
  closeSync(handle);
  return PICTURE.test(start.toString('hex'));
}

/** The result of the run that wrote a file: in its folder or in one above, inside the project. */
function resultAbove(project, file) {
  let folder = dirname(file);
  while (folder !== project) {
    const path = join(folder, RESULT);
    if (existsSync(path)) return path;
    folder = dirname(folder);
  }
  return null;
}

function readResult(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) ?? {};
  } catch {
    return {};
  }
}

/** What is wrong with the run behind a proof, or null. */
function faultOfRun(path, file, game) {
  const result = readResult(path);
  if (!isFromGame(result) || !result.log || !existsSync(result.log)) {
    return `the ${RESULT} beside it does not come from a check of the running game`;
  }
  if (result.build !== game.build) {
    return `comes from build ${result.build ?? 'unknown'}, the game is now ${game.build}`;
  }
  if (result.verdict === 'FAIL') return 'the run that wrote it failed';
  if (timeOf(file) > timeOf(path) + ROOM) return 'was changed after the run that wrote it';
  return null;
}

/** What one named file is worth on its own: `bad`, `unsure`, or its text and where it came from. */
function judgeFile(name, { project, game, build }) {
  const file = resolve(project, name);
  const inside = relative(project, file).split(sep).join('/');
  if (inside.startsWith('..') || isAbsolute(inside)) return bad(`${name} lies outside the project`);
  if (!existsSync(file) || !statSync(file).isFile()) return bad(`${name} does not exist`);
  const kind = extname(file).toLowerCase();
  if (!TEXT.has(kind) && !PICTURES.has(kind)) {
    return bad(`${name} is written by hand, not by the game or a check`);
  }
  if (game.files.has(inside)) {
    return bad(`${name} lies among the game's own files: keep proofs in proof/`);
  }
  if (PICTURES.has(kind) && !isPicture(file)) return bad(`${name} is no picture`);
  if (timeOf(file) < game.last.time) return bad(`${name} is older than ${game.last.path}`);

  const path = resultAbove(project, file);
  const fault = path && faultOfRun(path, file, game);
  if (fault) return bad(`${name}: ${fault}`);
  if (!path && build !== game.build) {
    return bad(`${name}: ${build ? `noted for build ${build}` : 'no build noted'}, `
      + `the game is now ${game.build}`);
  }
  const isWhole = file === path && readResult(path).verdict === 'PASS';
  return { text: TEXT.has(kind) ? readFileSync(file, 'utf8') : null, isChecked: !!path, isWhole };
}

/** A quote must be the whole name of a passed test. Other log lines only a person can judge. */
function judgeQuotes(quotes, texts) {
  const found = texts.map(testNames);
  const has = (kind, name) => found.some((one) => one[kind].has(name));
  const isGameLog = found.every(({ passed, failed }) => passed.size + failed.size === 0);
  let doubt = null;
  for (const quote of quotes) {
    const name = testIn(quote)?.names[0] ?? quote.trim();
    if (has('failed', name)) return bad(`the test "${name}" says failed or skipped`);
    if (has('passed', name)) continue;
    if (!name || !isGameLog) return bad(`"${quote}" is not the whole name of a test in that file`);
    if (!texts.some((text) => text.includes(quote))) return bad(`"${quote}" is not in that file`);
    doubt = unsure(`"${quote}" is a line of a log, no test: look at it yourself`);
  }
  return doubt;
}

/** `bad` for a proof that does not hold, `unsure` for one only a person can confirm, or `{}`. */
export function judgeProof(cell, { project, game }) {
  const { files, quotes, build } = proofIn(cell);
  if (files.length === 0) return bad('no proof file, only words');
  const judged = files.map((name) => judgeFile(name, { project, game, build }));
  const wrong = judged.find((one) => one.bad);
  if (wrong) return wrong;
  const texts = judged.map(({ text }) => text).filter((text) => text !== null);
  const verdict = judgeQuotes(quotes, texts);
  if (verdict?.bad) return verdict;
  const isOnlyPicture = texts.length === 0;
  if (!isOnlyPicture && quotes.length === 0 && !judged.some(({ isWhole }) => isWhole)) {
    return bad('quote the name of the test that shows it, as "..."');
  }
  if (!judged.every(({ isChecked }) => isChecked)) {
    return unsure('no check result beside the proof, so look at it yourself');
  }
  return isOnlyPicture ? unsure('a picture alone: look at it yourself') : verdict ?? {};
}

// ---- The whole plan --------------------------------------------------------------------------

/**
 * Code that never ran hides its faults under whatever is built on top of it. So one such line
 * leaves the plan incomplete, and each further one is a failure.
 * @returns {{notRun: string[], failures: {file: string, line: number, message: string}[]}}
 */
function judgeUnrun(lines, name) {
  const [first, ...more] = lines.filter(({ state }) => state === NEVER_RUN);
  return {
    notRun: first ? [`no. ${first.number}: written, never run; run it before you go on`] : [],
    failures: more.map(({ number, line }) => ({
      file: name,
      line,
      message: `no. ${number}: written while no. ${first.number} had never run; run that one first`,
    })),
  };
}

/** Everything wrong with one line, apart from its proof. */
function formFault({ number, state, check }, seen) {
  if (seen.has(number)) return 'this number stands twice';
  seen.add(number);
  if (!STATES.has(state)) return `unknown state "${state}": ${[...STATES].join(', ')}`;
  return state === 'proven' && !check ? 'proven without a check' : null;
}

function judgePlan(project, name, isFinished) {
  const lines = requirementsIn(readFileSync(join(project, name), 'utf8'));
  const sum = { passed: 0, total: 0, lines: [], ...judgeUnrun(lines, name) };
  const files = gameFiles(project);
  const game = {
    files: new Set(files), build: buildOf(project, files), last: lastChange(project, files),
  };
  sum.lines.push(`build ${game.build}, last change ${game.last.path}`);
  const seen = new Set();
  for (const entry of lines) {
    const fault = formFault(entry, seen);
    const proof = !fault && entry.state === 'proven' ? judgeProof(entry.proof, { project, game })
      : {};
    const left = isFinished && !fault && entry.state !== 'proven' ? `still ${entry.state}` : null;
    const hint = proof.bad ? '; prove it again or set it back to built' : '';
    const message = fault ?? left ?? proof.bad;
    if (message) {
      sum.failures.push({
        file: name, line: entry.line, message: `no. ${entry.number}: ${message}${hint}`,
      });
    }
    if (proof.unsure) sum.notRun.push(`no. ${entry.number}: ${proof.unsure}`);
    if (entry.state === 'proven' && !proof.unsure) {
      sum.total += 1;
      sum.passed += message ? 0 : 1;
    }
    sum.lines.push(`${entry.number}  ${entry.state}  ${message ?? proof.unsure ?? 'holds'}`);
  }
  if (lines.length === 0) {
    sum.notRun.push('no table with the columns State and Proof, code and comments left out');
  } else if (!lines.some(({ state }) => state === 'proven')) sum.notRun.push('no line is proven yet');
  const count = (state) => lines.filter((entry) => entry.state === state).length;
  sum.what = `${name}: ${[...STATES].map((state) => `${count(state)} ${state}`).join(', ')}`;
  return { ...sum, build: game.build };
}

export function main(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      plan: { type: 'string', default: 'PLAN.md' }, finished: { type: 'boolean', default: false },
    },
  });
  const project = realpathSync(resolve(positionals[0] ?? '.'));
  if (!existsSync(join(project, values.plan))) throw new Error(`no ${values.plan} in ${project}`);
  const { lines, build, ...sum } = judgePlan(project, values.plan, values.finished);
  const out = join(project, '.check', 'plan');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const log = join(out, 'plan-check.log');
  writeFileSync(log, `${lines.join('\n')}\n`);
  return report({
    ...sum, tool: 'plan-check', engine: 'any', engineVersion: build, minimum: 0, project, log,
  }, out);
}

if (process.argv[1]
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  ${error.message}`);
    process.exitCode = 2;
  }
}
