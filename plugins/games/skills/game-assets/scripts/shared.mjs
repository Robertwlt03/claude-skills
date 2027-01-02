// What the three checks of this skill share: the result format, file lists, patterns, arguments.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync }
  from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const EXIT = { PASS: 0, FAIL: 1, "NOT RUN": 2 };
const MAX_LINES = 18; // between the first line and the last one
const LITTER = new Set(["Thumbs.db", "desktop.ini", "node_modules"]);

export const readText = (file) => readFileSync(file, "utf8").replace(/^\uFEFF/, "");

/** A failure always wins; nothing checked, or a part that did not run, is never a pass. */
export function verdictOf({ passed, total, failures = [], notRun = [] }) {
  if (failures.length || passed < total) return "FAIL";
  return notRun.length || total < 1 ? "NOT RUN" : "PASS";
}

/** Removes the result of an earlier run, so that a crash never leaves an old pass behind. */
export function clearResult(folder) {
  for (const name of ["check-result.json", "check.log"]) {
    rmSync(join(folder, name), { force: true });
  }
  mkdirSync(folder, { recursive: true });
}

/** Prints at most 20 lines, saves check-result.json and check.log, returns the exit code. */
export function report({ what, tool, passed, total, failures, notRun = [], notes = [] }, folder) {
  const verdict = verdictOf({ passed, total, failures, notRun });
  const log = join(folder, "check.log");
  const all = [...failures.map(({ file, line, message }) =>
    `${[file, line].filter(Boolean).join(":")} ${message}`), ...notRun.map((n) => `not run: ${n}`),
  ...notes.map((n) => `note: ${n}`)];
  const shown = all.slice(0, MAX_LINES);
  if (all.length > MAX_LINES) {
    shown[MAX_LINES - 1] = `and ${all.length - MAX_LINES + 1} more, see the log`;
  }
  const head = `${verdict}  ${what}  ${passed}/${total}`;
  writeFileSync(log, `${[head, ...all].join("\n")}\n`);
  const saved = { tool, engine: "none", engineVersion: "", verdict, passed, total, minimum: 1,
    failures, notRun, notes, log };
  writeFileSync(join(folder, "check-result.json"), `${JSON.stringify(saved, null, 2)}\n`);
  console.log([head, ...shown, `log: ${log}`].join("\n"));
  return EXIT[verdict];
}

/** One spelling for umlauts: macOS and a CSV from Windows store them differently. */
export const sameName = (file) => file.normalize("NFC");

/** Every file below a folder, with forward slashes, hidden ones left out. Links count as files. */
export function filesBelow(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() || entry.isSymbolicLink())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(folder, "x").length - 1)
      .replaceAll("\\", "/"))
    .filter((file) => !file.split("/").some((part) => part.startsWith(".") || LITTER.has(part)))
    .sort();
}

/** `*` stays inside one folder, `**` crosses folders. */
export function matches(pattern, file) {
  const source = sameName(pattern).split(/(\*\*\/|\*\*|\*)/).map((part) => ({
    "**/": "(?:.*/)?", "**": ".*", "*": "[^/]*",
  })[part] ?? part.replace(/[\\^$.+?()[\]{}|]/g, "\\$&")).join("");
  return new RegExp(`^${source}$`).test(sameName(file));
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
      (flags[name] ??= []).push(args[i += 1]);
    } else throw new Error(`unknown flag or missing value: --${name}`);
  }
  return { values, flags };
}

export function writeNew(file, text, force) {
  if (existsSync(file) && !force) {
    throw new Error(`${file} exists already, use --force to replace it`);
  }
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, text);
}

/** Runs main when the file was started itself, also through a linked folder. */
export function startIf(url, name, main) {
  const started = process.argv[1];
  if (!started || realpathSync(started) !== realpathSync(fileURLToPath(url))) return;
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  ${name}  0/0\n${error.message}`);
    process.exitCode = 2;
  }
}
