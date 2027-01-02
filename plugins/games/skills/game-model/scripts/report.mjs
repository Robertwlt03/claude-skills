// What the two Node checks of this skill share: arguments, the verdict, the printed result.
import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const EXIT = { PASS: 0, FAIL: 1, "NOT RUN": 2 };
const MAX_LINES = 18; // between the first line and the last one
const FILES = ["check-result.json", "check.log"];

/** Collects what a check finds. Notes never decide the verdict. */
export class Findings {
  failures = [];
  notRun = [];
  notes = [];
  total = 0;

  /** One check by name; it passes when it returns no findings. */
  check(name, findings) {
    this.total += 1;
    if (findings.length) this.failures.push({ name, findings });
  }

  get passed() {
    return this.total - this.failures.length;
  }

  /** A failure always wins; nothing checked, or a part that did not run, is never a pass. */
  get verdict() {
    if (this.failures.length) return "FAIL";
    return this.notRun.length || !this.total ? "NOT RUN" : "PASS";
  }
}

/** Removes the result of an earlier run, so that a crash never leaves an old pass behind. */
export function clearResult(folder) {
  for (const name of FILES) rmSync(join(folder, name), { force: true });
  mkdirSync(folder, { recursive: true });
}

/** Prints at most 20 lines, saves check-result.json and check.log, returns the exit code. */
export function report({ what, tool, file, engine = "none", engineVersion = "", found }, folder) {
  const { verdict, passed, total, notRun, notes } = found;
  const failures = found.failures.flatMap(({ name, findings }) =>
    findings.map((finding) => ({ file, message: `${name}: ${finding}` })));
  const all = [...failures.map(({ message }) => `${file} ${message}`),
    ...notRun.map((text) => `not run: ${text}`), ...notes.map((text) => `note: ${text}`)];
  const shown = all.slice(0, MAX_LINES);
  if (all.length > MAX_LINES) {
    shown[MAX_LINES - 1] = `and ${all.length - MAX_LINES + 1} more, see the log`;
  }
  const log = join(folder, FILES[1]);
  const head = `${verdict}  ${what}  ${passed}/${total}`;
  writeFileSync(log, `${[head, ...all].join("\n")}\n`);
  const saved = { tool, engine, engineVersion, verdict, passed, total, minimum: 1, failures,
    notRun, notes, log };
  writeFileSync(join(folder, FILES[0]), `${JSON.stringify(saved, null, 2)}\n`);
  console.log([head, ...shown, `log: ${log}`].join("\n"));
  return EXIT[verdict];
}

export function readJson(file) {
  const value = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${file} must hold one JSON object`);
  }
  return value;
}

/** Splits arguments into values and flags; a flag nobody knows is an error, not ignored. */
export function parseArguments(args, { withValue = [], plain = [] }) {
  const values = [];
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const name = args[i].startsWith("--") ? args[i].slice(2) : "";
    if (!name) values.push(args[i]);
    else if (plain.includes(name)) flags[name] = true;
    else if (withValue.includes(name) && args[i + 1] && !args[i + 1].startsWith("--")) {
      flags[name] = args[i += 1];
    } else throw new Error(`unknown flag or missing value: --${name}`);
  }
  return { values, flags };
}

/** Runs main when the file was started itself, also through a linked folder. */
export function startIf(url, name, main) {
  const started = process.argv[1];
  if (!started || realpathSync(started) !== realpathSync(fileURLToPath(url))) return;
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.log(`NOT RUN  ${name}  0/0\n${error.message}\nlog: none`);
    process.exitCode = 2;
  }
}
