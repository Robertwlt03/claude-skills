// The result of a level check in one fixed form: a verdict line, at most 18 lines, the log's path.
// The flags of the two checking commands are read here too. reach.mjs and plan.mjs import it.
//
// Start:  not started alone; import { report, readFlags } from "./result.mjs".
// Writes: check-result.json and check.log, only into the folder named with --out.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const EXIT = { PASS: 0, FAIL: 1, "NOT RUN": 2 };
const MAX_LINES = 18;
const FILES = ["check-result.json", "check.log"];

/** The flags --built and --out with their values, or null when anything else is there. */
export function readFlags(rest) {
  const flags = {};
  for (let i = 0; i < rest.length; i += 2) {
    if (!["--built", "--out"].includes(rest[i]) || !rest[i + 1]) return null;
    flags[rest[i].slice(2)] = rest[i + 1];
  }
  return flags;
}

/** Removes an earlier result first, so that a crash never leaves an old pass behind. */
export function clearResult(folder) {
  mkdirSync(folder, { recursive: true });
  for (const name of FILES) rmSync(join(folder, name), { force: true });
}

/** `head` stands above the failures, `notes` below them. Returns the exit code. */
export function report(result, folder) {
  const { engine = "", passed = 0, total = 0, failures = [], notRun = [] } = result;
  const { head = [], notes = [] } = result;
  const checked = notRun.length || total < 1 ? "NOT RUN" : "PASS"; // nothing checked is no pass
  const verdict = failures.length || passed < total ? "FAIL" : checked;
  const first = `${verdict}  level plan  ${passed}/${total}`;
  const all = [...head, ...failures.map(({ file, message }) => `${file} ${message}`),
    ...notRun.map((reason) => `not run: ${reason}`), ...notes];
  const shown = all.slice(0, MAX_LINES);
  if (all.length > MAX_LINES) {
    const where = folder ? "see the log" : "add --out <folder> to read them";
    shown[MAX_LINES - 1] = `and ${all.length - MAX_LINES + 1} more lines, ${where}`;
  }
  const log = folder ? join(folder, FILES[1]) : "not saved";
  console.log([first, ...shown, `log: ${log}`].join("\n"));
  if (folder) {
    writeFileSync(log, `${[first, ...all].join("\n")}\n`);
    const saved = { tool: "reach.mjs", engine, engineVersion: "", verdict, passed, total,
      minimum: 1, failures, notRun, notes: [...head, ...notes], log };
    writeFileSync(join(folder, FILES[0]), `${JSON.stringify(saved, null, 2)}\n`);
  }
  return EXIT[verdict];
}
