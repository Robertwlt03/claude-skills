// Shared by the checks in this folder: reading files, counting checks, printing the verdict.
// Not started by itself.
import {
  existsSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const EXIT = { PASS: 0, FAIL: 1, 'NOT RUN': 2 };
const MAX_LINES = 18;
const MIN_QUOTE_LENGTH = 8;

/** Thrown when the input cannot be checked at all, which is not the same as a failed check. */
export class Unusable extends Error {}

export const plain = (text) => text.normalize('NFC').replace(/\s+/g, ' ').trim();
export const filled = (value) => typeof value === 'string' && value.trim() !== '';
export const persons = (count) => `${count} ${count === 1 ? 'person' : 'people'}`;
export const isObject = (value) => value !== null && typeof value === 'object'
  && !Array.isArray(value);

export function read(path) {
  let bytes;
  try {
    bytes = readFileSync(path);
  } catch (error) {
    throw new Unusable(`cannot read ${path} (${error.code})`);
  }
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8';
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new Unusable(`${path} is not UTF-8 text; save a copy as UTF-8`);
  }
}

export function readJson(path) {
  const text = read(path);
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new Unusable(`${path} is no valid JSON: ${error.message}`);
  }
  if (!isObject(value)) throw new Unusable(`${path} must hold one JSON object`);
  return value;
}

export function listOf(value, name) {
  if (!Array.isArray(value) || !value.every(isObject)) {
    throw new Unusable(`"${name}" must be a list of objects`);
  }
  return value;
}

/** Removes an earlier result of a check; a file that somebody else wrote stops the run. */
export function removeOwn(path, isOurs) {
  if (!existsSync(path)) return;
  if (!isOurs(read(path).split(/\r?\n/))) {
    throw new Unusable(`${path} was not written by this script; move it away first`);
  }
  rmSync(path);
}

/** Writes a result of a check; a file of the same name that somebody else wrote stays. */
export function writeOwn(path, lines, isOurs) {
  removeOwn(path, isOurs);
  writeFileSync(path, `${lines.join('\n')}\n`);
}

/** Turns "4-8, 21" into the set of its line numbers; null if it is not written that way. */
export function linesOf(text, lineCount) {
  if (typeof text !== 'string') return null;
  const lines = new Set();
  for (const part of text.split(',')) {
    const match = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
    if (!match) return null;
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || last < first || last > lineCount) return null;
    for (let line = first; line <= last; line += 1) lines.add(line);
  }
  return lines;
}

/** Checks that the quote stands word for word on that line and is long enough to prove it. */
export function checkWords(text, lineText, name, place, check) {
  const quote = filled(text) ? plain(text) : '';
  const line = plain(lineText ?? '');
  const longEnough = quote.length >= Math.min(MIN_QUOTE_LENGTH, Math.max(line.length, 1));
  check(longEnough, `${name}: the quote is too short to prove anything`, place);
  check(quote !== '' && line.includes(quote), `${name}: not in the notes: "${quote}"`, place);
}

/** Counts checks and keeps the failed ones. */
export function counter() {
  const failures = [];
  let total = 0;
  const check = (holds, message, place = {}) => {
    total += 1;
    if (!holds) failures.push({ ...place, message });
    return Boolean(holds);
  };
  return { check, failures, total: () => total };
}

function run(path, work) {
  try {
    const result = { notRun: [], ...work(path) };
    const open = result.notRun.length > 0 ? 'NOT RUN' : 'PASS';
    return { ...result, verdict: result.failures.length > 0 ? 'FAIL' : open };
  } catch (error) {
    if (!(error instanceof Unusable)) throw error;
    return { verdict: 'NOT RUN', failures: [], counts: [], total: 0, notRun: [error.message] };
  }
}

/**
 * Runs `work` on the file named on the command line, prints the verdict, writes the log and the
 * result beside that file, and returns the exit code.
 */
export function report(argument, { tool, title, usage, saved: savedName, work }) {
  if (!argument) {
    console.error(`usage: node ${tool}.mjs ${usage}`);
    return EXIT['NOT RUN'];
  }
  const path = resolve(argument);
  const log = join(dirname(path), `${tool}.log`);
  const saved = join(dirname(path), savedName);
  for (const old of [log, saved]) rmSync(old, { force: true });

  const { verdict, failures, counts, total, notRun } = run(path, work);
  const passed = total - failures.length;
  const lines = [
    ...failures.map(({ file, line, message }) => (file ? `${file}:${line} ${message}` : message)),
    ...notRun.map((reason) => `not run: ${reason}`),
    ...counts,
  ];
  const head = `${verdict}  ${title}  ${passed}/${total}`;
  const shown = lines.length > MAX_LINES
    ? [...lines.slice(0, MAX_LINES - 1), `and ${lines.length - MAX_LINES + 1} more, see the log`]
    : lines;
  console.log([head, ...shown, `log: ${log}`].join('\n'));
  const result = {
    tool, engine: null, engineVersion: null, verdict, passed, total, minimum: 1,
    failures, notRun, log,
  };
  try {
    writeFileSync(log, `${[head, ...lines].join('\n')}\n`);
    writeFileSync(saved, `${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    console.error(`could not write the log: ${error.message}`);
  }
  return EXIT[verdict];
}

/** True if the module with this URL is the program itself, also when started through a symlink. */
export function startedDirectly(url) {
  return Boolean(process.argv[1])
    && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));
}
