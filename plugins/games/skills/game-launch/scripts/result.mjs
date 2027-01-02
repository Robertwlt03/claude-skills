// What both checks of this skill share: reading the input, the verdict, the printed result.
import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const EXIT = { PASS: 0, FAIL: 1, 'NOT RUN': 2 };
const MAX_LINES = 18;

/** Real paths, because skills are often reached through a linked folder. */
export const startedDirectly = (url) => Boolean(process.argv[1])
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

export function readJson(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); // Windows editors add a mark
  const value = JSON.parse(text);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('the file must hold one JSON object');
  }
  return value;
}

/** Collects what a check finds. Hints never decide the verdict. */
export class Findings {
  failures = [];
  hints = [];
  notRun = [];
  total = 0;

  /** One check that can fail. `message` is used only if it does. */
  expect(holds, message) {
    this.total += 1;
    if (!holds) this.failures.push({ message });
    return Boolean(holds);
  }

  get verdict() {
    if (this.failures.length > 0) return 'FAIL';
    return this.notRun.length > 0 || this.total === 0 ? 'NOT RUN' : 'PASS';
  }
}

/** Removes the last result first, so a run that breaks off never leaves an old PASS behind. */
export const clearOld = (folder) => rmSync(path.join(folder, 'check-result.json'), { force: true });

/** Prints at most twenty lines, writes the log and check-result.json, returns the exit code. */
export function finish({ tool, what, found, details, folder }) {
  const { failures, hints, notRun, total, verdict } = found;
  const passed = total - failures.length;
  const head = `${verdict}  ${what}  ${passed}/${total}`;
  const lines = [
    ...failures.map(({ message }) => `FAIL  ${message}`),
    ...notRun.map((reason) => `not run: ${reason}`),
    ...hints.map((hint) => `hint  ${hint}`),
  ];
  mkdirSync(folder, { recursive: true });
  const log = path.join(folder, `${tool}.log`);
  writeFileSync(log, `${[head, ...lines, '', ...details].join('\n')}\n`);
  const saved = { tool, engine: 'none', engineVersion: '', verdict, passed, total, minimum: 1,
    failures, notRun, hints, log };
  writeFileSync(path.join(folder, 'check-result.json'), `${JSON.stringify(saved, null, 2)}\n`);
  const shown = lines.slice(0, MAX_LINES);
  if (lines.length > MAX_LINES) {
    shown[MAX_LINES - 1] = `and ${lines.length - MAX_LINES + 1} more, see the log`;
  }
  console.log([head, ...shown, `log: ${log}`].join('\n'));
  return EXIT[verdict];
}

/** Runs a check with the program's arguments. Input it cannot read ends as NOT RUN, unwritten. */
export function orRefuse(what, run) {
  try {
    return run(process.argv.slice(2));
  } catch (error) {
    console.log(`NOT RUN  ${what}  0/0\n${error.message}\nlog: none`);
    return EXIT['NOT RUN'];
  }
}
