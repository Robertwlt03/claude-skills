// Prints and saves a verdict in the same form for every check in this folder, and says whether a
// script was started by itself or only imported.
//
// Start:  not by itself: import { clear, report, isStarted } from "./result.mjs"
// Needs:  Node 22 or later.
// Writes: check-result.json and <tool>.log into the folder it is given; nothing without one.

import { existsSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const RESULT = "check-result.json";
const SHOWN = 18;

// A crash must not leave the pass of an earlier run behind.
export function clear(folder, tool) {
  for (const name of [RESULT, `${tool}.log`]) rmSync(join(folder, name), { force: true });
}

// Prints the verdict and the first lines, and saves all of them.
export function report(folder, tool, one) {
  const { verdict, passed, total, failures = [], warnings = [], notRun = [], notes = [] } = one;
  const lines = [
    ...failures.map(({ file, message }) => `${file} ${message}`),
    ...notRun.map((text) => `Not checked: ${text}`),
    ...warnings.map(({ file, message }) => `warning: ${file} ${message}`),
    ...notes.map((text) => `note: ${text}`),
  ];
  const head = `${verdict}  ${tool}  ${passed}/${total}`;
  const more = lines.length - SHOWN + 1;
  const rest = `and ${more} more, ${folder ? "see the log" : "all of them with --out <folder>"}`;
  const shown = more > 1 ? [...lines.slice(0, SHOWN - 1), rest] : lines;
  const log = folder ? join(folder, `${tool}.log`) : null;
  console.log([head, ...shown, ...(log ? [`log: ${log}`] : [])].join("\n"));
  if (!log) return;
  const result = { tool, engine: "none", engineVersion: "", verdict, passed, total, minimum: 1 };
  mkdirSync(folder, { recursive: true });
  writeFileSync(log, `${[head, ...lines].join("\n")}\n`);
  const saved = { ...result, failures, warnings, notRun, notes, log };
  writeFileSync(join(folder, RESULT), `${JSON.stringify(saved, null, 2)}\n`);
}

export const exitOf = (verdict) => ({ PASS: 0, FAIL: 1, "NOT RUN": 2 })[verdict];

// Real paths, because the folder of the skill may be reached through a link.
export function isStarted(url) {
  const started = process.argv[1];
  return Boolean(
    started && existsSync(started) && realpathSync(started) === realpathSync(fileURLToPath(url)),
  );
}
