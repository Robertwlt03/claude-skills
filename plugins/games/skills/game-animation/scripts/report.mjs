// What glb-check.mjs, sprite-check.mjs and fall-check.mjs share: counting checks, one shape of
// output, and the start check.
//
// Start:  imported by those three, not started itself
// Needs:  Node 22 or newer, no packages.
// Output: line 1 "PASS | FAIL | NOT RUN  <tool>  <passed>/<total>", at most 18 lines of findings,
//         notes, last line the log. Exit codes 0 pass, 1 fail, 2 not run or incomplete.

import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const LINES = 18;

export class Tally {
  constructor(tool) {
    Object.assign(this, { tool, passed: 0, total: 0, failures: [], notRun: [], notes: [] });
  }

  // `problems` is a list of sentences; an empty one is a pass.
  check(name, where, problems) {
    this.total += 1;
    if (problems.length === 0) this.passed += 1;
    for (const message of problems) this.failures.push({ where, check: name, message });
  }

  skip(reason) { this.notRun.push(reason); }

  note(text) { this.notes.push(text); }

  get verdict() {
    if (this.failures.length > 0) return "FAIL";
    return this.total === 0 || this.notRun.length > 0 ? "NOT RUN" : "PASS";
  }
}

// Findings of an accepted check become notes; the check counts as passed.
export function allowed(tally, names) {
  const accepted = tally.failures.filter(({ check }) => names.includes(check));
  tally.failures = tally.failures.filter(({ check }) => !names.includes(check));
  tally.passed += new Set(accepted.map(({ where, check }) => `${where}: ${check}`)).size;
  for (const { where, check, message } of accepted) {
    tally.note(`allowed: ${where}: ${check}: ${message}`);
  }
}

// An old report must not stand in for a run that broke. Only a report of the same tool is
// removed; any other file at that place needs --force.
export function clearReport(path, tool, force) {
  if (!path || !existsSync(path)) return;
  let own = false;
  try {
    own = JSON.parse(readFileSync(path, "utf8")).tool === tool;
  } catch { /* no report */ }
  if (!own && !force) throw new Error(`${path} exists and is no report of ${tool}; add --force`);
  rmSync(path);
}

export function finish(tally, jsonPath) {
  const { tool, verdict, passed, total, failures, notRun, notes } = tally;
  const lines = [`${verdict}  ${tool}  ${passed}/${total}`];
  const findings = [
    ...failures.map(({ where, check, message }) => `${where}: ${check}: ${message}`),
    ...notRun.map((reason) => `not run: ${reason}`)];
  const shown = findings.length > LINES ? LINES - 1 : LINES;
  lines.push(...findings.slice(0, shown));
  if (findings.length > shown) lines.push(`... and ${findings.length - shown} more, see --json`);
  lines.push(...notes);
  if (jsonPath) {
    const report = { tool, engine: null, engineVersion: null, verdict, passed, total, minimum: 1,
      failures, notRun, notes, log: null };
    writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }
  lines.push(`log: ${jsonPath ? resolve(jsonPath) : "none, --json <file> writes one"}`);
  console.log(lines.join("\n"));
  return { PASS: 0, FAIL: 1, "NOT RUN": 2 }[verdict];
}

// "Run=4.5" pairs and "a,b" lists from the command line.
export const list = (text) => (text ?? "").split(",").map((part) => part.trim()).filter(Boolean);

export function pairs(texts, read) {
  return new Map((texts ?? []).map((text) => {
    const at = text.lastIndexOf("=");
    if (at < 1) throw new Error(`"${text}" has the wrong shape, wanted <clip>=<value>`);
    return [text.slice(0, at), read(text.slice(at + 1), text)];
  }));
}

export function positive(text, from = text) {
  const value = Number(text);
  if (!(value > 0) || !Number.isFinite(value)) throw new Error(`"${from}" needs a number above 0`);
  return value;
}

// Also true when the script is called through a symlink.
export function isMain(url) {
  const called = process.argv[1];
  return Boolean(called) && existsSync(called)
    && realpathSync(called) === realpathSync(fileURLToPath(url));
}

export function start(tool, main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.log(`NOT RUN  ${tool}  0/0\n${error.message}\nlog: none`);
    process.exitCode = 2;
  }
}
